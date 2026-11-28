<?php

namespace Tests\Feature;

use App\Mail\EmployeeInvitationMail;
use App\Models\Department;
use App\Models\EmployeeInvitation;
use App\Models\EmployeeProfile;
use App\Models\User;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use RuntimeException;
use Tests\TestCase;

class EmployeeManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['mail.default' => 'array', 'mail.employee_invitation_mailer' => null]);
    }

    public function test_admin_creates_distinct_profiles_and_sends_invitations(): void
    {
        Mail::fake();
        $admin = User::factory()->admin()->create();
        $first = $this->invite($admin, 'first@example.test')
            ->assertCreated()->assertJsonPath('employee.role', 'employee')
            ->assertJsonPath('employee.is_active', false)
            ->assertJsonPath('employee.invitation_status', 'invited')
            ->assertJsonPath('employee.profile.hire_date', '2026-11-19')
            ->assertJsonPath('employee.profile.department.name', 'Engineering');
        $second = $this->invite($admin, 'second@example.test')->assertCreated();
        $employee = User::findOrFail($first->json('employee.id'));
        $profile = $employee->employeeProfile;
        $this->assertTrue($profile->user->is($employee));
        $this->assertTrue($profile->department->employeeProfiles()->first()->is($profile));
        $this->assertSame(sprintf('EMP-%04d', $employee->id), $profile->employee_code);
        $this->assertNotSame($profile->employee_code, $second->json('employee.profile.employee_code'));
        $this->assertNull($profile->phone);
        Mail::assertSentCount(2);
        Mail::assertSent(EmployeeInvitationMail::class, fn ($mail) => $mail->hasTo('first@example.test'));
        Mail::sent(EmployeeInvitationMail::class)->first()->assertSeeInHtml('Set up your password');
        $this->assertSame(hash('sha256', $this->token(0)), $employee->employeeInvitation->token_hash);
        $this->assertDatabaseCount('employee_profiles', 2);
    }

    public function test_employee_validation_covers_required_fields_duplicates_invalid_departments_and_admin_passwords(): void
    {
        Mail::fake();
        $admin = User::factory()->admin()->create();
        $this->actingAs($admin)->postJson('/api/employees')
            ->assertUnprocessable()->assertJsonValidationErrors([
                'name', 'email', 'job_title', 'department_id', 'hire_date', 'employment_type',
            ]);
        $this->postJson('/api/employees', array_replace($this->payload($admin->email), [
            'department_id' => 99999,
            'employment_type' => 'unsupported',
            'password' => 'admin-entered-password',
            'employee_code' => 'MANUAL',
        ]))->assertUnprocessable()->assertJsonValidationErrors([
            'email', 'department_id', 'employment_type', 'password', 'employee_code',
        ]);
        $this->assertDatabaseCount('users', 1);
        Mail::assertNothingSent();
    }

    public function test_departments_can_be_created_and_listed_by_admin(): void
    {
        $this->actingAs(User::factory()->admin()->create())
            ->postJson('/api/departments', ['name' => 'Operations'])
            ->assertCreated()->assertJsonPath('department.name', 'Operations');
        $this->getJson('/api/departments')->assertOk()->assertJsonPath('departments.0.name', 'Operations');
        $this->postJson('/api/departments', ['name' => 'Operations'])
            ->assertUnprocessable()->assertJsonValidationErrors('name');
    }

    public function test_inactive_admin_and_employees_cannot_use_management_endpoints(): void
    {
        $employee = User::factory()->create();
        $inactiveAdmin = User::factory()->admin()->inactive()->create();
        $this->actingAs($inactiveAdmin)->postJson('/api/employees')->assertForbidden();
        $this->actingAs($employee);
        foreach ([
            ['GET', "/api/employees/{$employee->id}"],
            ['PATCH', "/api/employees/{$employee->id}"],
            ['POST', "/api/employees/{$employee->id}/resend-invitation"],
            ['GET', "/api/employees/{$employee->id}/photo"],
            ['PUT', "/api/employees/{$employee->id}/photo"],
            ['DELETE', "/api/employees/{$employee->id}/photo"],
            ['GET', '/api/departments'],
            ['POST', '/api/departments'],
        ] as [$method, $url]) {
            $this->json($method, $url)->assertForbidden();
        }
    }

    public function test_existing_employee_can_complete_profile_without_an_invitation_or_auth_changes(): void
    {
        Mail::fake();
        $employee = User::factory()->create();
        $admin = User::factory()->admin()->create();
        $url = "/api/employees/{$employee->id}";

        $this->actingAs($admin)->getJson($url)->assertOk()->assertJsonPath('employee.profile', null);
        $this->patchJson($url, ['job_title' => 'Engineer'])->assertUnprocessable()
            ->assertJsonValidationErrors(['department_id', 'hire_date', 'employment_type']);
        $this->patchJson($url, $this->payload($employee->email) + ['address' => 'Private address'])
            ->assertOk()->assertJsonPath('employee.profile.address', 'Private address')
            ->assertJsonPath('employee.is_active', true);
        $this->patchJson($url, ['phone' => '+0123456'])->assertOk()
            ->assertJsonPath('employee.profile.phone', '+0123456');
        $this->postJson("$url/resend-invitation")->assertConflict();
        $this->getJson("/api/employees/{$admin->id}")->assertNotFound();
        $this->getJson('/api/employees')->assertOk()
            ->assertJsonMissingPath('employees.0.profile')->assertDontSee('Private address');
        $this->actingAs($employee)->getJson('/api/user')->assertOk()
            ->assertJsonMissingPath('user.profile')->assertDontSee('Private address')->assertDontSee('+0123456');
        $this->assertDatabaseCount('employee_invitations', 0);
        Mail::assertNothingSent();
    }

    public function test_invitation_expiry_resend_setup_and_login(): void
    {
        Mail::fake();
        $admin = User::factory()->admin()->create();
        $email = 'invite@example.test';
        $employeeId = $this->invite($admin, $email)->assertCreated()->json('employee.id');
        $original = $this->token();
        $this->postJson('/api/login', ['email' => $email, 'password' => 'new-password'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->travel(24)->hours();
        $this->completeInvitation($original)->assertUnprocessable()->assertJsonValidationErrors('token');
        $endpoint = "/api/employees/$employeeId";
        $this->actingAs($admin)->getJson($endpoint)->assertJsonPath('employee.invitation_status', 'expired');
        $this->postJson("$endpoint/resend-invitation")->assertOk()->assertJsonPath('employee.invitation_status', 'invited');
        $old = $this->token(1);
        $this->postJson("$endpoint/resend-invitation")->assertOk();
        $new = $this->token(2);
        $this->completeInvitation($old)->assertUnprocessable()->assertJsonValidationErrors('token');
        $this->completeInvitation($new)->assertOk();
        $this->completeInvitation($new)->assertUnprocessable()->assertJsonValidationErrors('token');
        $this->assertDatabaseMissing('employee_invitations', ['user_id' => $employeeId]);
        $this->postJson('/api/login', ['email' => $email, 'password' => 'new-password'])
            ->assertOk()->assertJsonPath('user.id', $employeeId);
    }

    public function test_pending_email_change_invalidates_the_previous_setup_link(): void
    {
        Mail::fake();
        $admin = User::factory()->admin()->create();
        $employeeId = $this->invite($admin)->assertCreated()->json('employee.id');
        $original = $this->token();
        $this->patchJson("/api/employees/$employeeId", ['email' => 'corrected@example.test'])
            ->assertOk()->assertJsonPath('employee.invitation_status', 'invited');
        Mail::assertSent(EmployeeInvitationMail::class, fn ($mail) => $mail->hasTo('corrected@example.test'));
        $this->completeInvitation($original)->assertUnprocessable()->assertJsonValidationErrors('token');
        $this->completeInvitation($this->token(1))->assertOk();
    }

    public function test_resend_renders_the_real_invitation_and_sets_up_the_existing_account(): void
    {
        $admin = User::factory()->admin()->create();
        $id = $this->invite($admin)->assertCreated()->json('employee.id');
        $firstHash = EmployeeInvitation::findOrFail($id)->token_hash;
        $transport = Mail::mailer('array')->getSymfonyTransport();

        $this->postJson("/api/employees/$id/resend-invitation")->assertOk()
            ->assertJsonPath('employee.invitation_status', 'invited');

        $this->assertCount(2, $transport->messages());
        $email = $transport->messages()->last()->getOriginalMessage();
        $this->assertSame('invited@example.test', $email->getTo()[0]->getAddress());
        $this->assertSame(1, preg_match('~/employee/setup#token=([a-zA-Z0-9]{64})~', $email->getHtmlBody(), $link));
        $invitation = EmployeeInvitation::findOrFail($id);
        $this->assertNotSame($firstHash, $invitation->token_hash);
        $this->assertTrue(hash_equals($invitation->token_hash, hash('sha256', $link[1])));
        $this->assertNotNull($invitation->sent_at);
        $this->assertTrue($invitation->expires_at->isFuture());
        $this->completeInvitation($link[1])->assertOk();
        $this->assertTrue(User::findOrFail($id)->is_active);
        $this->assertDatabaseCount('users', 2);
    }

    public function test_failed_mail_preserves_account_and_allows_resending(): void
    {
        Mail::shouldReceive('getDefaultDriver')->andReturn('array');
        config(['mail.employee_invitation_mailer' => 'mailpit']);
        Mail::shouldReceive('mailer')->with('mailpit')->once()->andThrow(new RuntimeException('Transport unavailable'));
        $admin = User::factory()->admin()->create();
        $id = $this->invite($admin)->assertCreated()
            ->assertJsonPath('employee.invitation_status', 'delivery_failed')->json('employee.id');
        $this->assertDatabaseHas('employee_profiles', ['user_id' => $id]);
        $this->assertDatabaseHas('employee_invitations', ['user_id' => $id, 'sent_at' => null]);
        $this->assertNotNull(EmployeeInvitation::findOrFail($id)->failed_at);

        Mail::fake();
        $this->postJson("/api/employees/$id/resend-invitation")->assertOk()
            ->assertJsonPath('employee.invitation_status', 'invited');
        Mail::assertSentCount(1);
        $this->assertDatabaseCount('users', 2);
    }

    public function test_invitation_delivery_tracking_failure_does_not_fail_employee_creation(): void
    {
        Mail::fake();
        $admin = User::factory()->admin()->create();
        DB::unprepared(<<<'SQL'
            CREATE TEMP TRIGGER fail_invitation_delivery_tracking
            BEFORE UPDATE OF sent_at ON employee_invitations
            WHEN NEW.sent_at IS NOT NULL
            BEGIN
                SELECT RAISE(FAIL, 'Simulated delivery tracking failure');
            END
            SQL);

        try {
            $id = $this->invite($admin)->assertCreated()
                ->assertJsonPath('employee.invitation_status', 'delivery_pending')
                ->json('employee.id');
            Mail::assertSent(EmployeeInvitationMail::class);
            $this->getJson("/api/employees/$id")->assertOk()
                ->assertJsonPath('employee.invitation_status', 'delivery_pending');
            $this->assertDatabaseHas('employee_profiles', ['user_id' => $id]);
            $this->assertDatabaseHas('employee_invitations', ['user_id' => $id, 'sent_at' => null]);
            $this->invite($admin)->assertUnprocessable()->assertJsonValidationErrors('email');
            $this->assertDatabaseCount('users', 2);
        } finally {
            DB::unprepared('DROP TRIGGER fail_invitation_delivery_tracking');
        }

        $this->postJson("/api/employees/$id/resend-invitation")->assertOk()
            ->assertJsonPath('employee.invitation_status', 'invited');
    }

    public function test_invitation_does_not_send_setup_links_through_the_log_mailer(): void
    {
        config(['mail.employee_invitation_mailer' => 'log']);
        Mail::fake();

        $this->invite(User::factory()->admin()->create())->assertCreated()
            ->assertJsonPath('employee.invitation_status', 'delivery_failed');
        Mail::assertNothingSent();
    }

    public function test_invitation_record_failure_rolls_back_user_and_profile(): void
    {
        Mail::fake();
        $admin = User::factory()->admin()->create();
        EmployeeInvitation::creating(fn () => throw new RuntimeException('Simulated write failure'));
        $this->invite($admin)->assertInternalServerError();
        $this->assertDatabaseCount('users', 1);
        $this->assertDatabaseCount('employee_profiles', 0);
        $this->assertDatabaseCount('employee_invitations', 0);
        Mail::assertNothingSent();
    }

    public function test_rejected_photo_after_creation_keeps_the_employee_available(): void
    {
        Mail::fake();
        $admin = User::factory()->admin()->create();
        $id = $this->invite($admin)->assertCreated()->json('employee.id');

        $this->putJson("/api/employees/$id/photo", [
            'photo' => UploadedFile::fake()->create('fake.png', 1, 'image/png'),
        ])->assertUnprocessable()->assertJsonValidationErrors('photo');

        $this->getJson('/api/employees')->assertOk()->assertJsonPath('employees.0.id', $id);
        $this->getJson("/api/employees/$id")->assertOk()->assertJsonPath('employee.photo_url', null);
        $this->assertDatabaseCount('users', 2);
    }

    public function test_photos_are_validated_private_replaced_and_removed(): void
    {
        Mail::fake();
        $disk = Storage::fake('local');
        $admin = User::factory()->admin()->create();
        $id = $this->invite($admin)->assertCreated()->json('employee.id');
        $url = "/api/employees/$id";
        $this->patchJson($url, ['phone' => '+1 555 0100'])->assertOk();
        $this->putJson("$url/photo", ['photo' => UploadedFile::fake()->create('fake.png', 1, 'image/png')])
            ->assertUnprocessable()->assertJsonValidationErrors('photo');
        $this->assertSame([], $disk->allFiles());

        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPZkAAAAASUVORK5CYII=');
        $upload = fn () => UploadedFile::fake()->createWithContent('photo.png', $png);
        $this->putJson("$url/photo", ['photo' => $upload()->size(5121)])
            ->assertUnprocessable()->assertJsonValidationErrors('photo');
        $this->post("$url/photo", ['_method' => 'PUT', 'photo' => $upload()], ['Accept' => 'application/json'])
            ->assertNoContent();
        $first = EmployeeProfile::where('user_id', $id)->value('photo_path');
        $disk->assertExists($first);
        $this->getJson($url)->assertJsonPath('employee.photo_url', "$url/photo")
            ->assertJsonMissingPath('employee.profile.photo_path')->assertDontSee($first);
        $list = $this->getJson('/api/employees')->assertOk()
            ->assertJsonPath('employees.0.phone', '+1 555 0100')
            ->assertJsonPath('employees.0.job_title', 'Engineer')
            ->assertJsonPath('employees.0.department.name', 'Engineering')
            ->assertJsonPath('employees.0.photo_url', "$url/photo")
            ->assertDontSee($first);
        $photo = $this->get($list->json('employees.0.photo_url'))->assertOk()
            ->assertHeader('Content-Type', 'image/png')
            ->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->assertSame($png, $photo->streamedContent());
        $this->putJson("$url/photo", ['photo' => $upload()])->assertNoContent();
        $second = EmployeeProfile::where('user_id', $id)->value('photo_path');
        $disk->assertMissing($first);
        $disk->assertExists($second);
        $this->deleteJson("$url/photo")->assertNoContent();
        $disk->assertMissing($second);
        $this->getJson('/api/employees')->assertJsonPath('employees.0.photo_url', null);
        $this->getJson("$url/photo")->assertNotFound();
    }

    public function test_photo_deletion_clears_an_existing_reference_before_the_archive_migration(): void
    {
        Mail::fake();
        $disk = Storage::fake('local');
        $id = $this->invite(User::factory()->admin()->create())->assertCreated()->json('employee.id');
        $profile = EmployeeProfile::where('user_id', $id)->firstOrFail();
        $path = 'employee-photos/existing.png';
        $profile->forceFill(['photo_path' => $path])->save();
        $disk->put($path, 'test photo');
        Schema::table('users', function ($table) {
            $table->dropIndex(['role', 'archived_at']);
            $table->dropColumn('archived_at');
        });

        $this->deleteJson("/api/employees/$id/photo")->assertNoContent();

        $this->assertNull($profile->fresh()->photo_path);
        $disk->assertMissing($path);
    }

    public function test_photo_deletion_clears_a_missing_reference_and_leaves_other_files_untouched(): void
    {
        Mail::fake();
        $disk = Storage::fake('local');
        $id = $this->invite(User::factory()->admin()->create())->assertCreated()->json('employee.id');
        $profile = EmployeeProfile::where('user_id', $id)->firstOrFail();
        $profile->forceFill(['photo_path' => 'employee-photos/missing.png'])->save();
        $disk->put('employee-photos/another.png', 'other photo');

        $this->deleteJson("/api/employees/$id/photo")->assertNoContent();
        $this->deleteJson("/api/employees/$id/photo")->assertNoContent();
        $this->assertNull($profile->fresh()->photo_path);
        $disk->assertExists('employee-photos/another.png');
    }

    public function test_guest_and_employee_cannot_delete_a_profile_photo(): void
    {
        Mail::fake();
        $disk = Storage::fake('local');
        $id = $this->invite(User::factory()->admin()->create())->assertCreated()->json('employee.id');
        $path = 'employee-photos/existing.png';
        $profile = EmployeeProfile::where('user_id', $id)->firstOrFail();
        $profile->forceFill(['photo_path' => $path])->save();
        $disk->put($path, 'test photo');

        auth()->forgetGuards();
        $this->deleteJson("/api/employees/$id/photo")->assertUnauthorized();
        $this->actingAs(User::factory()->create())->deleteJson("/api/employees/$id/photo")->assertForbidden();
        $this->assertSame($path, $profile->fresh()->photo_path);
        $disk->assertExists($path);
    }

    public function test_failed_private_storage_write_keeps_the_existing_profile_photo(): void
    {
        Mail::fake();
        $admin = User::factory()->admin()->create();
        $id = $this->invite($admin)->assertCreated()->json('employee.id');
        $profile = EmployeeProfile::where('user_id', $id)->firstOrFail();
        $profile->forceFill(['photo_path' => 'employee-photos/existing.png'])->save();
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jPZkAAAAASUVORK5CYII=');

        Storage::shouldReceive('disk')->once()->with('local')->andReturn(
            \Mockery::mock(FilesystemAdapter::class, [
                'putFileAs' => false,
            ]),
        );

        // The upload came after creation. A failed disk write must leave both the account and prior photo intact.
        $this->post("/api/employees/$id/photo", [
            '_method' => 'PUT',
            'photo' => UploadedFile::fake()->createWithContent('photo.png', $png),
        ], ['Accept' => 'application/json'])->assertServiceUnavailable();
        $this->getJson("/api/employees/$id")->assertOk();
        $this->assertSame('employee-photos/existing.png', $profile->fresh()->photo_path);
    }

    public function test_archive_preserves_the_profile_and_revokes_the_invitation(): void
    {
        Mail::fake();
        $admin = User::factory()->admin()->create();
        $id = $this->invite($admin)->assertCreated()->json('employee.id');
        $token = $this->token();
        $url = "/api/employees/$id";
        $this->postJson("$url/archive")->assertNoContent();
        $this->postJson("$url/archive")->assertNoContent();

        $employee = User::findOrFail($id);
        $this->assertFalse($employee->is_active);
        $this->assertNotNull($employee->archived_at);
        $this->assertDatabaseHas('employee_profiles', ['user_id' => $id]);
        $this->assertDatabaseMissing('employee_invitations', ['user_id' => $id]);
        $this->getJson('/api/employees')->assertExactJson(['employees' => []]);
        $this->getJson($url)->assertNotFound();
        $this->patchJson($url, ['name' => 'Changed'])->assertNotFound();
        $this->postJson("$url/resend-invitation")->assertNotFound();
        $this->completeInvitation($token)->assertUnprocessable()->assertJsonValidationErrors('token');
    }

    public function test_only_active_admins_can_archive_employees_and_archiving_blocks_sign_in(): void
    {
        $employee = User::factory()->create(['password' => 'employee-password']);
        $admin = User::factory()->admin()->create();
        $endpoint = "/api/employees/{$employee->id}/archive";

        $this->postJson($endpoint)->assertUnauthorized();
        $this->actingAs($employee)->postJson($endpoint)->assertForbidden();
        $this->actingAs(User::factory()->admin()->inactive()->create())
            ->postJson($endpoint)->assertForbidden();
        $this->actingAs($admin)->postJson("/api/employees/{$admin->id}/archive")->assertNotFound();
        $this->postJson($endpoint)->assertNoContent();
        $this->postJson('/api/login', ['email' => $employee->email, 'password' => 'employee-password'])
            ->assertUnprocessable()->assertJsonValidationErrors('email');
        $this->actingAs($employee->fresh())->getJson('/api/user')->assertForbidden();
    }

    private function invite(User $admin, string $email = 'invited@example.test'): TestResponse
    {
        return $this->actingAs($admin)->postJson('/api/employees', $this->payload($email));
    }

    private function payload(string $email): array
    {
        return [
            'name' => 'New Employee',
            'email' => $email,
            'department_id' => Department::firstOrCreate(['name' => 'Engineering'])->id,
            'job_title' => 'Engineer',
            'hire_date' => '2026-11-19',
            'employment_type' => 'full_time',
        ];
    }

    private function token(int $index = 0): string
    {
        $url = Mail::sent(EmployeeInvitationMail::class)[$index]->setupUrl;
        parse_str(parse_url($url, PHP_URL_FRAGMENT), $params);

        return $params['token'];
    }

    private function completeInvitation(string $token): TestResponse
    {
        return $this->postJson('/api/employee-invitations/complete', [
            'token' => $token,
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ]);
    }
}
