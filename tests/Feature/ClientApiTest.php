<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ClientApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_active_admin_can_create_view_list_update_and_archive_clients(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $id = $this->postJson('/api/clients', ['name' => 'Operations'])
            ->assertCreated()
            ->assertJsonPath('client.email', null)
            ->assertJsonPath('client.phone', null)
            ->json('client.id');
        $url = "/api/clients/{$id}";

        $this->patchJson($url, ['email' => 'office@example.test', 'phone' => '0501234567'])
            ->assertOk()
            ->assertJsonPath('client.name', 'Operations');
        $this->getJson($url)->assertOk()->assertJsonPath('client.phone', '0501234567');
        $this->getJson('/api/clients')
            ->assertOk()
            ->assertJsonPath('clients.0.email', 'office@example.test')
            ->assertJsonMissingPath('clients.0.project_num');
        $this->patchJson($url, ['email' => null])->assertOk()->assertJsonPath('client.email', null);

        $this->postJson("{$url}/archive")->assertNoContent();
        $archivedAt = Client::findOrFail($id)->archived_at;
        $this->assertNotNull($archivedAt);
        $this->travel(1)->minute();
        $this->postJson("{$url}/archive")->assertNoContent();
        $this->assertDatabaseHas('clients', ['id' => $id, 'archived_at' => $archivedAt, 'name' => 'Operations']);
        $this->getJson('/api/clients')->assertExactJson(['clients' => []]);
        $this->getJson($url)->assertNotFound();
        $this->patchJson($url, ['name' => 'Changed'])->assertNotFound();
    }

    public function test_client_fields_are_validated(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $this->postJson('/api/clients', ['email' => 'invalid', 'phone' => 123])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['name', 'email', 'phone']);
        $client = Client::factory()->create();
        $this->patchJson("/api/clients/{$client->id}", ['name' => ''])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('name');
    }

    public function test_client_endpoints_require_an_active_admin(): void
    {
        $client = Client::factory()->create();
        $url = "/api/clients/{$client->id}";
        $employee = User::factory()->create();
        $inactiveAdmin = User::factory()->admin()->inactive()->create();

        foreach ([
            ['GET', '/api/clients'],
            ['POST', '/api/clients'],
            ['GET', $url],
            ['PATCH', $url],
            ['POST', "{$url}/archive"],
        ] as [$method, $endpoint]) {
            $this->app['auth']->forgetGuards();
            $this->json($method, $endpoint)->assertUnauthorized();
            $this->actingAs($employee, 'web')->json($method, $endpoint)->assertForbidden();
            $this->actingAs($inactiveAdmin, 'web')->json($method, $endpoint)->assertForbidden();
        }

        $this->assertDatabaseHas('clients', ['id' => $client->id, 'archived_at' => null]);
    }
}
