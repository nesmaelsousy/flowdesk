<?php

namespace Tests\Feature;

use App\Enums\ProjectPriority;
use App\Enums\ProjectStatus;
use App\Models\Client;
use App\Models\Department;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class ProjectApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_active_admin_can_manage_projects(): void
    {
        $admin = User::factory()->admin()->create();
        $manager = User::factory()->create();
        $client = Client::factory()->create();
        $this->actingAs($admin);

        $project = $this->postJson('/api/projects', [
            ...$this->payload($client), 'project_manager_id' => $manager->id,
        ])->assertCreated()
            ->assertJsonPath('project.project_code', 'PRJ-1001')
            ->assertJsonPath('project.created_by', $admin->id)
            ->assertJsonPath('project.client.name', $client->name)
            ->assertJsonPath('project.project_manager.name', $manager->name)
            ->assertJsonPath('project.status', 'planned')
            ->assertJsonPath('project.priority', 'medium')
            ->json('project');

        $url = "/api/projects/{$project['id']}";
        $this->getJson($url)->assertOk()->assertJsonPath('project.start_date', '2026-11-26');
        $this->patchJson($url, ['name' => 'Updated', 'project_manager_id' => null])->assertOk()
            ->assertJsonPath('project.name', 'Updated')->assertJsonPath('project.project_manager', null);
        $this->patchJson("$url/status", ['status' => 'completed', 'name' => 'Ignored'])->assertOk()
            ->assertJsonPath('project.status', 'completed')->assertJsonPath('project.name', 'Updated');
        $this->deleteJson($url)->assertNoContent();
        $this->assertSoftDeleted('projects', ['id' => $project['id']]);
        $this->getJson($url)->assertNotFound();
        $this->getJson('/api/projects')->assertOk()->assertJsonCount(0, 'projects');
    }

    public function test_validation_blocks_invalid_assignments_dates_and_protected_fields(): void
    {
        $admin = User::factory()->admin()->create();
        $inactive = User::factory()->inactive()->create();
        $archivedManager = User::factory()->create(['archived_at' => now()]);
        $client = Client::factory()->create();
        $this->actingAs($admin);

        $this->postJson('/api/projects', [
            ...$this->payload(Client::factory()->create(['archived_at' => now()])),
            'project_manager_id' => $inactive->id,
            'status' => 'invalid',
            'priority' => 'urgent',
            'project_code' => null,
            'created_by' => $admin->id,
        ])->assertUnprocessable()
            ->assertJsonValidationErrors(['client_id', 'project_manager_id', 'status', 'priority', 'project_code', 'created_by']);
        foreach ([$admin, $archivedManager] as $ineligible) {
            $this->postJson('/api/projects', [...$this->payload($client), 'project_manager_id' => $ineligible->id])
                ->assertUnprocessable()->assertJsonValidationErrors('project_manager_id');
        }
        $this->postJson('/api/projects', [...$this->payload($client), 'deadline' => '2026-11-25'])
            ->assertUnprocessable()->assertJsonValidationErrors('deadline');

        $project = Project::factory()->create($this->payload($client));
        $url = "/api/projects/{$project->id}";
        $this->patchJson($url, ['start_date' => '2026-12-11'])->assertUnprocessable()->assertJsonValidationErrors('deadline');
        $this->patchJson($url, ['deadline' => '2026-11-25'])->assertUnprocessable()->assertJsonValidationErrors('deadline');
        $this->patchJson($url, ['project_code' => 'PRJ-9999'])->assertUnprocessable()->assertJsonValidationErrors('project_code');
        $this->patchJson("$url/status", ['status' => 'planned', 'created_by' => null])
            ->assertUnprocessable()->assertJsonValidationErrors('created_by');
        $this->getJson('/api/projects?per_page=101&sort=unknown')->assertUnprocessable()->assertJsonValidationErrors(['per_page', 'sort']);
    }

    public function test_project_endpoints_require_an_active_admin(): void
    {
        $employee = User::factory()->create();
        $inactiveAdmin = User::factory()->admin()->inactive()->create();
        $project = Project::factory()->create();
        $url = "/api/projects/{$project->id}";

        foreach ([
            ['GET', '/api/projects'], ['POST', '/api/projects'], ['GET', '/api/projects/statistics'],
            ['GET', '/api/projects/options'], ['GET', '/api/projects/export'],
            ['GET', $url], ['PATCH', $url], ['PATCH', "$url/status"], ['DELETE', $url],
        ] as [$method, $endpoint]) {
            $this->app['auth']->forgetGuards();
            $this->json($method, $endpoint)->assertUnauthorized();
            $this->actingAs($employee, 'web')->json($method, $endpoint)->assertForbidden();
            $this->actingAs($inactiveAdmin, 'web')->json($method, $endpoint)->assertForbidden();
        }
    }

    public function test_search_filters_sorting_pagination_and_statistics_exclude_archived_projects(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $client = Client::factory()->create(['name' => 'Northwind']);
        $shared = ['client_id' => $client->id, 'status' => ProjectStatus::InProgress, 'priority' => ProjectPriority::High];
        $alpha = Project::factory()->create([...$shared, 'name' => 'Alpha']);
        $bravo = Project::factory()->create([...$shared, 'name' => 'Bravo']);
        Project::factory()->create([...$shared, 'name' => 'Archived'])->delete();
        Project::factory()->create(['status' => ProjectStatus::Completed]);
        Project::factory()->create(['client_id' => $client->id, 'status' => ProjectStatus::OnHold]);

        $query = http_build_query([
            'search' => 'northWIND', 'status' => 'in_progress', 'priority' => 'high', 'client_id' => $client->id,
            'sort' => 'name', 'direction' => 'asc', 'per_page' => 1, 'page' => 2,
        ]);
        $this->getJson("/api/projects?$query")->assertOk()
            ->assertJsonPath('meta.total', 2)->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('projects.0.id', $bravo->id)->assertJsonCount(1, 'projects');

        foreach (['alpha', Str::lower($alpha->project_code)] as $search) {
            $this->getJson("/api/projects?search=$search")->assertOk()
                ->assertJsonCount(1, 'projects')->assertJsonPath('projects.0.id', $alpha->id);
        }

        $this->getJson('/api/projects/statistics')->assertOk()->assertExactJson(['statistics' => [
            'total' => 4, 'in_progress' => 2, 'completed' => 1, 'on_hold' => 1, 'distinct_clients' => 2,
        ]]);
    }

    public function test_options_return_only_available_clients_and_eligible_managers_with_profile_details(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $client = Client::factory()->create();
        Client::factory()->create(['archived_at' => now()]);
        $manager = User::factory()->create();
        User::factory()->inactive()->create();
        $department = Department::create(['name' => 'Engineering']);
        $manager->employeeProfile()->forceCreate([
            'employee_code' => 'EMP-TEST', 'department_id' => $department->id,
            'job_title' => 'Engineer', 'hire_date' => '2026-11-01', 'employment_type' => 'full_time',
            'photo_path' => 'employee-photos/example.png',
        ]);

        $this->getJson('/api/projects/options')->assertOk()
            ->assertJsonCount(1, 'clients')->assertJsonPath('clients.0.id', $client->id)
            ->assertJsonCount(1, 'project_managers')->assertJsonPath('project_managers.0.id', $manager->id)
            ->assertJsonPath('project_managers.0.name', $manager->name)
            ->assertJsonPath('project_managers.0.job_title', 'Engineer')
            ->assertJsonPath('project_managers.0.photo_url', "/api/employees/{$manager->id}/photo")
            ->assertJsonMissingPath('project_managers.0.photo_path');
    }

    public function test_csv_exports_all_matching_records_and_neutralizes_formulas(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $client = Client::factory()->create(['name' => 'Northwind']);
        $shared = ['client_id' => $client->id, 'status' => ProjectStatus::InProgress, 'priority' => ProjectPriority::High];
        Project::factory()->create([...$shared, 'name' => '=2+3', 'description' => '   @SUM(1)']);
        Project::factory()->create([...$shared, 'name' => 'مشروع']);
        Project::factory()->create([...$shared, 'name' => 'Archived'])->delete();
        Project::factory()->create([...$shared, 'status' => ProjectStatus::OnHold, 'name' => 'Unmatched']);

        $response = $this->get('/api/projects/export?search=Northwind&status=in_progress&priority=high&client_id='.$client->id.'&per_page=1&page=2')
            ->assertOk()->assertDownload('projects.csv')->assertHeader('Content-Type', 'text/csv; charset=UTF-8');
        $content = $response->streamedContent();
        $this->assertStringStartsWith("\xEF\xBB\xBF", $content);
        $this->assertStringContainsString("'=2+3", $content);
        $this->assertStringContainsString("'   @SUM(1)", $content);
        $this->assertStringContainsString('مشروع', $content);
        $this->assertStringNotContainsString('Archived', $content);
        $this->assertStringNotContainsString('Unmatched', $content);
    }

    private function payload(Client $client): array
    {
        return ['name' => 'Delivery', 'client_id' => $client->id, 'start_date' => '2026-11-26', 'deadline' => '2026-12-10'];
    }
}
