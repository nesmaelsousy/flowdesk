<?php

namespace Tests\Feature;

use App\Models\Client;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ClientModelTest extends TestCase
{
    use RefreshDatabase;

    public function test_client_can_be_saved_with_only_a_name(): void
    {
        $client = Client::create(['name' => 'Example Client'])->refresh();

        $this->assertSame('Example Client', $client->name);
        $this->assertNull($client->email);
        $this->assertNull($client->phone);
    }

    public function test_client_factory_persists_contact_details(): void
    {
        $client = Client::factory()->create([
            'email' => 'contact@example.test',
            'phone' => '+972 50 123 4567',
        ]);

        $this->assertDatabaseHas('clients', [
            'id' => $client->id,
            'email' => 'contact@example.test',
            'phone' => '+972 50 123 4567',
        ]);
    }
}
