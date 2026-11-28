<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProjectManagerResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $profile = $this->employeeProfile;

        return [
            'id' => $this->id,
            'name' => $this->name,
            'job_title' => $profile?->job_title,
            'photo_url' => $profile?->photo_path && $this->archived_at === null
                ? route('employees.photo.show', $this->id, false)
                : null,
        ];
    }
}
