<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProjectResource extends JsonResource
{
    public static $wrap = 'project';

    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'project_code' => $this->project_code,
            'name' => $this->name,
            'client_id' => $this->client_id,
            'client' => $this->whenLoaded('client', fn () => $this->client->only(['id', 'name'])),
            'project_manager_id' => $this->project_manager_id,
            'project_manager' => ProjectManagerResource::make($this->whenLoaded('projectManager')),
            'status' => $this->status->value,
            'priority' => $this->priority->value,
            'start_date' => $this->start_date->toDateString(),
            'deadline' => $this->deadline->toDateString(),
            'description' => $this->description,
            'created_by' => $this->created_by,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
