<?php

namespace Tests\Feature;

use App\Enums\ProjectPriority;
use App\Enums\ProjectStatus;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ProjectModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_project_codes_are_generated_and_not_reused_after_deletion(): void
    {
        $first = Project::factory()->create();
        $this->assertSame('PRJ-1001', $first->project_code);
        $this->assertNull($first->getAttribute('project_manager_id'));

        $first->delete();
        $this->assertSoftDeleted($first);

        $second = Project::factory()->create();
        $this->assertSame('PRJ-1002', $second->project_code);
        $second->forceDelete();

        $this->assertSame('PRJ-1003', Project::factory()->create()->project_code);
    }

    public function test_project_relationships_survive_client_archival_and_manager_deactivation(): void
    {
        $manager = User::factory()->create();
        $project = Project::factory()->for($manager, 'projectManager')->create()->refresh();
        $client = $project->client;
        $creator = $project->creator;

        $this->assertSame(ProjectStatus::Planned, $project->status);
        $this->assertSame(ProjectPriority::Medium, $project->priority);
        $this->assertTrue($project->projectManager->is($manager));
        $this->assertTrue($project->deadline->gt($project->start_date));
        $this->assertTrue($client->projects()->firstOrFail()->is($project));
        $this->assertTrue($manager->managedProjects()->firstOrFail()->is($project));
        $this->assertTrue($creator->createdProjects()->firstOrFail()->is($project));

        $client->forceFill(['archived_at' => now()])->save();
        $manager->update(['is_active' => false]);

        $project->refresh();
        $this->assertTrue($project->client->is($client));
        $this->assertTrue($project->projectManager->is($manager));
        $this->assertFalse($project->projectManager->is_active);
    }
}
