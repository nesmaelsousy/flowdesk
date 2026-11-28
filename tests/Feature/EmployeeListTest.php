<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EmployeeListTest extends TestCase
{
    use RefreshDatabase;

    public function test_active_admin_can_list_only_employee_accounts(): void
    {
        $admin = User::factory()->admin()->create();
        $activeEmployee = User::factory()->create(['name' => 'Alice']);
        $inactiveEmployee = User::factory()->inactive()->create(['name' => 'Bob']);

        $this->actingAs($admin)
            ->getJson('/api/employees')
            ->assertOk()
            ->assertExactJson([
                'employees' => [
                    [
                        'id' => $activeEmployee->id,
                        'name' => $activeEmployee->name,
                        'email' => $activeEmployee->email,
                        'is_active' => true,
                        'invitation_status' => 'active',
                        'created_at' => $activeEmployee->created_at->toJSON(),
                        'phone' => null,
                        'job_title' => null,
                        'department' => null,
                        'photo_url' => null,
                    ],
                    [
                        'id' => $inactiveEmployee->id,
                        'name' => $inactiveEmployee->name,
                        'email' => $inactiveEmployee->email,
                        'is_active' => false,
                        'invitation_status' => 'inactive',
                        'created_at' => $inactiveEmployee->created_at->toJSON(),
                        'phone' => null,
                        'job_title' => null,
                        'department' => null,
                        'photo_url' => null,
                    ],
                ],
            ]);
    }

    public function test_admin_receives_an_empty_list_when_there_are_no_employees(): void
    {
        $this->actingAs(User::factory()->admin()->create())
            ->getJson('/api/employees')
            ->assertOk()
            ->assertExactJson(['employees' => []]);
    }

    public function test_employee_cannot_list_employee_accounts(): void
    {
        $this->actingAs(User::factory()->create())
            ->getJson('/api/employees')
            ->assertForbidden();
    }

    public function test_inactive_admin_cannot_list_employee_accounts(): void
    {
        $this->actingAs(User::factory()->admin()->inactive()->create())
            ->getJson('/api/employees')
            ->assertForbidden();
    }

    public function test_guest_cannot_list_employee_accounts(): void
    {
        $this->getJson('/api/employees')->assertUnauthorized();
    }
}
