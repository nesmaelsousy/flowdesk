<?php

namespace App\Models;

use App\Enums\ProjectPriority;
use App\Enums\ProjectStatus;
use Database\Factories\ProjectFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;
use LogicException;

#[Fillable([
    'name', 'client_id', 'project_manager_id', 'status', 'priority',
    'start_date', 'deadline', 'description', 'created_by',
])]
class Project extends Model
{
    /** @use HasFactory<ProjectFactory> */
    use HasFactory, SoftDeletes;

    protected $attributes = [
        'status' => ProjectStatus::Planned->value,
        'priority' => ProjectPriority::Medium->value,
    ];

    protected static function booted(): void
    {
        static::creating(function (Project $project): void {
            $connection = $project->getConnection();
            $number = $connection->transaction(function () use ($connection) {
                // The update locks the counter until this transaction finishes.
                $counter = $connection->table('project_code_counters')->where('id', 1);
                if ($counter->increment('last_number') !== 1) {
                    throw new LogicException('The project code counter is missing.');
                }

                return $counter->value('last_number');
            }, 3);

            $project->project_code = 'PRJ-'.$number;
        });
    }

    protected function casts(): array
    {
        return [
            'status' => ProjectStatus::class,
            'priority' => ProjectPriority::class,
            'start_date' => 'date:Y-m-d',
            'deadline' => 'date:Y-m-d',
        ];
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function projectManager(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
