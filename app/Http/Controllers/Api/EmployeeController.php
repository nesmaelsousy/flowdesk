<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveEmployeeRequest;
use App\Models\User;
use App\Services\EmployeeInvitations;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class EmployeeController extends Controller
{
    private const DETAIL_RELATIONS = [
        'employeeProfile.department:id,name',
        'employeeInvitation:user_id,expires_at,sent_at,failed_at',
    ];

    public function index(): JsonResponse
    {
        $employees = User::query()
            ->where('role', 'employee')
            ->whereNull('archived_at')
            ->with([
                'employeeProfile:user_id,department_id,job_title,phone,photo_path',
                ...self::DETAIL_RELATIONS,
            ])
            ->orderBy('name')
            ->orderBy('id')
            ->get(['id', 'name', 'email', 'is_active', 'created_at'])
            ->map(function (User $employee) {
                $profile = $employee->employeeProfile;

                return [
                    ...$this->summary($employee),
                    'phone' => $profile?->phone,
                    'job_title' => $profile?->job_title,
                    'department' => $profile?->department,
                    'photo_url' => $this->photoUrl($employee),
                ];
            });

        return response()->json(['employees' => $employees]);
    }

    public function store(SaveEmployeeRequest $request, EmployeeInvitations $invitations): JsonResponse
    {
        try {
            [$employee, $token] = DB::transaction(function () use ($request, $invitations) {
                $employee = User::create([
                    ...$request->safe()->only(['name', 'email']),
                    'password' => Str::random(64),
                    'role' => 'employee',
                    'is_active' => false,
                ]);
                $this->saveProfile($employee, $request->profileAttributes());

                $token = $invitations->issue($employee);
                $employee->load(self::DETAIL_RELATIONS);

                return [$employee, $token];
            }, 3);
        } catch (UniqueConstraintViolationException $exception) {
            $this->handleDuplicateEmail($request, $exception);
        }

        $invitations->deliver($employee, $token);

        return $this->detailResponse($employee, 201);
    }

    public function show(User $employee): JsonResponse
    {
        abort_unless($employee->isEmployee() && $employee->archived_at === null, 404);

        return $this->detailResponse($employee);
    }

    public function update(SaveEmployeeRequest $request, User $employee, EmployeeInvitations $invitations): JsonResponse
    {
        try {
            [$employee, $token] = DB::transaction(function () use ($request, $employee, $invitations) {
                $employee = User::whereKey($employee->id)->where('role', 'employee')->whereNull('archived_at')->lockForUpdate()->firstOrFail();
                $employee->fill($request->safe()->only(['name', 'email']));
                $emailChanged = $employee->isDirty('email');
                if ($emailChanged) {
                    $employee->email_verified_at = null;
                }
                $employee->save();

                $profile = $request->profileAttributes();
                if ($profile !== []) {
                    $this->saveProfile($employee, $profile);
                }

                $token = $emailChanged && $employee->employeeInvitation()->exists()
                    ? $invitations->issue($employee)
                    : null;

                return [$employee, $token];
            }, 3);
        } catch (UniqueConstraintViolationException $exception) {
            $this->handleDuplicateEmail($request, $exception, $employee);
        }

        if ($token !== null) {
            $invitations->deliver($employee, $token);
        }

        return $this->detailResponse($employee);
    }

    public function resendInvitation(User $employee, EmployeeInvitations $invitations): JsonResponse
    {
        [$employee, $token] = DB::transaction(function () use ($employee, $invitations) {
            $employee = User::whereKey($employee->id)->where('role', 'employee')->whereNull('archived_at')->lockForUpdate()->firstOrFail();

            abort_if($employee->is_active || ! $employee->employeeInvitation()->exists(), 409, 'This account has no pending invitation.');

            return [$employee, $invitations->issue($employee)];
        }, 3);

        $invitations->deliver($employee, $token);

        return $this->detailResponse($employee);
    }

    public function archive(User $employee): Response
    {
        DB::transaction(function () use ($employee) {
            $employee = User::whereKey($employee->id)->where('role', 'employee')->lockForUpdate()->firstOrFail();
            if ($employee->archived_at !== null) {
                return;
            }

            $employee->forceFill(['archived_at' => now(), 'is_active' => false])->save();
            $employee->employeeInvitation()->delete();
        }, 3);

        return response()->noContent();
    }

    private function saveProfile(User $employee, array $attributes): void
    {
        $profile = $employee->employeeProfile()->first();
        if ($profile) {
            $profile->update($attributes);

            return;
        }

        // A database-assigned user ID remains unique even when employees are created concurrently.
        $employee->employeeProfile()->create([
            ...$attributes,
            'employee_code' => sprintf('EMP-%04d', $employee->id),
        ]);
    }

    private function detailResponse(User $employee, int $status = 200): JsonResponse
    {
        $employee->loadMissing(self::DETAIL_RELATIONS);
        $profile = $employee->employeeProfile;

        return response()->json(['employee' => [
            ...$this->summary($employee),
            'role' => $employee->role,
            'profile' => $profile ? [
                ...$profile->only(['employee_code', ...SaveEmployeeRequest::PROFILE_FIELDS, 'department']),
                'hire_date' => $profile->hire_date->format('Y-m-d'),
            ] : null,
            'photo_url' => $this->photoUrl($employee),
        ]], $status, ['Cache-Control' => 'private, no-store']);
    }

    private function photoUrl(User $employee): ?string
    {
        return $employee->employeeProfile?->photo_path
            ? route('employees.photo.show', $employee, false)
            : null;
    }

    private function summary(User $employee): array
    {
        $invitation = $employee->employeeInvitation;
        $status = match (true) {
            ! $invitation => $employee->is_active ? 'active' : 'inactive',
            $invitation->expires_at->lessThanOrEqualTo(now()) => 'expired',
            $invitation->sent_at !== null => 'invited',
            $invitation->failed_at !== null => 'delivery_failed',
            default => 'delivery_pending',
        };

        return [
            ...$employee->only(['id', 'name', 'email', 'is_active', 'created_at']),
            'invitation_status' => $status,
        ];
    }

    private function handleDuplicateEmail(SaveEmployeeRequest $request, UniqueConstraintViolationException $exception, ?User $employee = null): never
    {
        $email = $request->validated('email');
        if ($email && User::where('email', $email)->whereKeyNot($employee?->id ?? 0)->exists()) {
            throw ValidationException::withMessages(['email' => 'The email has already been taken.']);
        }

        throw $exception;
    }
}
