<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_active_user_can_login_and_get_current_user(): void
    {
        $user = User::factory()->create([
            'email' => 'employee@example.com',
            'password' => 'password123',
        ]);

        $this->postJson('/api/login', [
            'email' => 'employee@example.com',
            'password' => 'password123',
        ])
            ->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonPath('user.role', 'employee');

        $this->getJson('/api/user')
            ->assertOk()
            ->assertJsonPath('user.email', 'employee@example.com');
    }

    public function test_inactive_user_cannot_login(): void
    {
        User::factory()->inactive()->create([
            'email' => 'inactive@example.com',
            'password' => 'password123',
        ]);

        $this->postJson('/api/login', [
            'email' => 'inactive@example.com',
            'password' => 'password123',
        ])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');
    }

    public function test_inactive_authenticated_user_is_denied(): void
    {
        $user = User::factory()->inactive()->create();

        $this->actingAs($user)
            ->getJson('/api/user')
            ->assertForbidden();
    }

    public function test_user_can_logout_and_session_is_cleared(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)
            ->postJson('/api/logout')
            ->assertOk();

        $this->assertGuest('web');
    }

    public function test_current_user_endpoint_requires_authentication(): void
    {
        $this->getJson('/api/user')->assertUnauthorized();
    }

    public function test_employee_cannot_create_employee_account(): void
    {
        $employee = User::factory()->create();

        $this->actingAs($employee)
            ->postJson('/api/employees', [
                'name' => 'موظف آخر',
                'email' => 'another@example.com',
            ])
            ->assertForbidden();

        $this->assertDatabaseMissing('users', ['email' => 'another@example.com']);
    }

    public function test_guest_cannot_create_employee_account(): void
    {
        $this->postJson('/api/employees', [
            'name' => 'Guest Employee',
            'email' => 'guest@example.com',
        ])
            ->assertUnauthorized();
    }
}
