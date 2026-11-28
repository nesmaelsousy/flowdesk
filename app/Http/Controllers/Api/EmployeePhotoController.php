<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class EmployeePhotoController extends Controller
{
    public function show(User $employee): StreamedResponse
    {
        abort_unless($employee->isEmployee() && $employee->archived_at === null, 404);
        $path = $employee->employeeProfile?->photo_path;
        $disk = Storage::disk('local');
        abort_unless($path && $disk->exists($path), 404);

        return $disk->response($path, 'employee-photo', [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function store(Request $request, User $employee): Response
    {
        abort_unless($employee->isEmployee() && $employee->archived_at === null, 404);
        $request->validate([
            'photo' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120', 'dimensions:max_width=6000,max_height=6000'],
        ]);

        $newPath = $request->file('photo')->store('employee-photos', 'local');
        if (! $newPath) {
            rescue(fn () => Log::warning('Unable to write an employee photo to private storage.', [
                'employee_id' => $employee->id,
            ]), report: false);

            abort(503, 'Profile photo storage is temporarily unavailable.');
        }

        try {
            $this->replace($employee, $newPath);
        } catch (Throwable $exception) {
            $this->discard($newPath);
            throw $exception;
        }

        return response()->noContent();
    }

    public function destroy(User $employee): Response
    {
        $this->replace($employee, null);

        return response()->noContent();
    }

    private function replace(User $employee, ?string $newPath): void
    {
        $oldPath = DB::transaction(function () use ($employee, $newPath) {
            $employee = User::whereKey($employee->id)->where('role', 'employee')->lockForUpdate()->firstOrFail();
            abort_unless($employee->archived_at === null, 404);
            $profile = $employee->employeeProfile()->firstOrFail();
            $oldPath = $profile->photo_path;
            $profile->forceFill(['photo_path' => $newPath])->save();

            return $oldPath;
        }, 3);

        if ($oldPath) {
            $this->discard($oldPath);
        }
    }

    private function discard(string $path): void
    {
        if (dirname($path) !== 'employee-photos' || in_array(basename($path), ['.', '..'], true) || str_contains($path, '\\')) {
            return;
        }

        try {
            if (Storage::disk('local')->delete($path)) {
                return;
            }
        } catch (Throwable) {
            // The saved reference remains valid even if cleanup fails.
        }

        rescue(fn () => Log::warning('Unable to remove a private employee photo.', ['path' => $path]), report: false);
    }
}
