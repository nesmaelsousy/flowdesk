<?php

namespace App\Services;

use App\Mail\EmployeeInvitationMail;
use App\Models\EmployeeInvitation;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class EmployeeInvitations
{
    // Call while holding the employee row lock, or while creating the user in a transaction.
    public function issue(User $employee): string
    {
        $token = Str::random(64);

        $employee->employeeInvitation()->updateOrCreate([], [
            'token_hash' => hash('sha256', $token),
            'expires_at' => now()->addHours(24),
            'sent_at' => null,
            'failed_at' => null,
        ]);

        return $token;
    }

    public function deliver(User $employee, string $token): void
    {
        $mailer = config('mail.employee_invitation_mailer') ?? config('mail.default');

        try {
            // The configured failover also falls back to the log mailer.
            if (in_array(config("mail.mailers.{$mailer}.transport"), ['log', 'failover'], true)) {
                throw new RuntimeException('A delivery mailer is required for employee invitations.');
            }

            $setupUrl = rtrim(config('app.url'), '/').'/employee/setup#'.http_build_query([
                'token' => $token,
            ]);
            Mail::mailer($mailer)->to($employee->email)->send(new EmployeeInvitationMail($setupUrl));
            $result = 'sent_at';
        } catch (Throwable $exception) {
            $this->logDeliveryFailure('Employee invitation delivery failed.', $employee, $exception);
            $result = 'failed_at';
        }

        try {
            $attemptedAt = now();
            $updated = $employee->employeeInvitation()
                ->where('token_hash', hash('sha256', $token))
                ->update([$result => $attemptedAt]);

            if ($updated && $employee->relationLoaded('employeeInvitation')) {
                $employee->employeeInvitation->{$result} = $attemptedAt;
            }
        } catch (Throwable $exception) {
            $this->logDeliveryFailure('Employee invitation delivery status could not be recorded.', $employee, $exception);
        }
    }

    private function logDeliveryFailure(string $message, User $employee, Throwable $exception): void
    {
        $context = [
            'employee_id' => $employee->id,
            'exception_type' => $exception::class,
        ];

        try {
            Log::warning($message, $context);
        } catch (Throwable) {
            error_log($message.' '.json_encode($context));
        }
    }

    public function complete(string $token, string $password): void
    {
        $hash = hash('sha256', $token);
        $userId = EmployeeInvitation::where('token_hash', $hash)->value('user_id');

        DB::transaction(function () use ($userId, $hash, $password) {
            $employee = User::whereKey($userId)->where('role', 'employee')->whereNull('archived_at')->lockForUpdate()->first();
            $invitation = $employee?->employeeInvitation()
                ->where('token_hash', $hash)
                ->where('expires_at', '>', now())
                ->first();

            if (! $invitation || $employee->is_active) {
                throw ValidationException::withMessages([
                    'token' => 'This invitation is invalid or expired. Contact your administrator for a new invitation.',
                ]);
            }

            $invitation->delete();
            $employee->forceFill([
                'password' => Hash::make($password),
                'is_active' => true,
                'email_verified_at' => now(),
            ])->save();
        }, 3);
    }
}
