<?php

namespace App\Http\Requests;

use App\Enums\ProjectPriority;
use App\Enums\ProjectStatus;
use App\Models\Project;
use App\Models\User;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class SaveProjectRequest extends FormRequest
{
    public function rules(): array
    {
        $presence = $this->isMethod('PATCH') ? 'sometimes' : 'required';

        return [
            'name' => [$presence, 'required', 'string', 'max:255'],
            'client_id' => [$presence, 'required', 'integer', Rule::exists('clients', 'id')->whereNull('archived_at')],
            'project_manager_id' => [
                'bail', 'nullable', 'integer',
                function (string $attribute, mixed $value, Closure $fail): void {
                    if (! User::eligibleProjectManagers()->whereKey($value)->exists()) {
                        $fail('Select an active employee as the project manager.');
                    }
                },
            ],
            'status' => ['sometimes', 'required', Rule::enum(ProjectStatus::class)],
            'priority' => ['sometimes', 'required', Rule::enum(ProjectPriority::class)],
            'start_date' => [$presence, 'required', 'date_format:Y-m-d'],
            'deadline' => [$presence, 'required', 'date_format:Y-m-d'],
            'description' => ['nullable', 'string'],
            'project_code' => ['missing'],
            'created_by' => ['missing'],
        ];
    }

    public function validateDates(?Project $project = null): void
    {
        $data = $this->validated();
        $start = $data['start_date'] ?? $project?->start_date->toDateString();
        $deadline = $data['deadline'] ?? $project?->deadline->toDateString();

        if ($deadline < $start) {
            throw ValidationException::withMessages(['deadline' => 'The deadline must be on or after the start date.']);
        }
    }
}
