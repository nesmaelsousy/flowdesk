<?php

namespace Database\Factories;

use App\Models\Client;
use App\Models\Project;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Project>
 */
class ProjectFactory extends Factory
{
    public function definition(): array
    {
        $startDate = today();

        return [
            'name' => fake()->words(3, true),
            'client_id' => Client::factory(),
            'start_date' => $startDate->toDateString(),
            'deadline' => $startDate->addWeeks(2)->toDateString(),
            'created_by' => User::factory()->admin(),
        ];
    }
}
