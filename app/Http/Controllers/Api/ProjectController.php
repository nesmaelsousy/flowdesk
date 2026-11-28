<?php

namespace App\Http\Controllers\Api;

use App\Enums\ProjectStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\ProjectIndexRequest;
use App\Http\Requests\SaveProjectRequest;
use App\Http\Requests\UpdateProjectStatusRequest;
use App\Http\Resources\ProjectCollection;
use App\Http\Resources\ProjectManagerResource;
use App\Http\Resources\ProjectResource;
use App\Models\Client;
use App\Models\Project;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProjectController extends Controller
{
    private const MANAGER_PROFILE = 'employeeProfile:user_id,job_title,photo_path';

    private const RELATIONS = [
        'client:id,name',
        'projectManager:id,name,archived_at',
        'projectManager.'.self::MANAGER_PROFILE,
    ];

    public function index(ProjectIndexRequest $request): ProjectCollection
    {
        return new ProjectCollection($this->filteredProjects($request->validated())
            ->with(self::RELATIONS)
            ->paginate($request->validated('per_page', 15))
            ->appends($request->safe()->except('page')));
    }

    public function store(SaveProjectRequest $request): JsonResponse
    {
        $request->validateDates();
        $project = Project::create([...$request->validated(), 'created_by' => $request->user()->id]);

        return (new ProjectResource($project->refresh()->load(self::RELATIONS)))
            ->response()->setStatusCode(201);
    }

    public function show(Project $project): ProjectResource
    {
        return new ProjectResource($project->load(self::RELATIONS));
    }

    public function update(SaveProjectRequest $request, Project $project): ProjectResource
    {
        $project = DB::transaction(function () use ($request, $project) {
            $locked = Project::whereKey($project->id)->lockForUpdate()->firstOrFail();
            $request->validateDates($locked);
            $locked->update($request->validated());

            return $locked;
        }, 3);

        return $this->show($project);
    }

    public function updateStatus(UpdateProjectStatusRequest $request, Project $project): ProjectResource
    {
        $project = DB::transaction(function () use ($request, $project) {
            $locked = Project::whereKey($project->id)->lockForUpdate()->firstOrFail();
            $locked->update($request->validated());

            return $locked;
        }, 3);

        return $this->show($project);
    }

    public function destroy(Project $project): Response
    {
        Project::whereKey($project->id)->delete();

        return response()->noContent();
    }

    public function statistics(): JsonResponse
    {
        $counts = Project::query()->toBase()->selectRaw(
            'COUNT(*) AS total, COUNT(CASE WHEN status = ? THEN 1 END) AS in_progress,
            COUNT(CASE WHEN status = ? THEN 1 END) AS completed,
            COUNT(CASE WHEN status = ? THEN 1 END) AS on_hold,
            COUNT(DISTINCT client_id) AS distinct_clients',
            [ProjectStatus::InProgress->value, ProjectStatus::Completed->value, ProjectStatus::OnHold->value],
        )->first();

        return response()->json(['statistics' => array_map(intval(...), (array) $counts)]);
    }

    public function options(): JsonResponse
    {
        $clients = Client::query()->whereNull('archived_at')->orderBy('name')->orderBy('id')->get(['id', 'name']);
        $managers = User::eligibleProjectManagers()->with(self::MANAGER_PROFILE)
            ->orderBy('name')->orderBy('id')->get(['id', 'name', 'archived_at']);

        return response()->json([
            'clients' => $clients,
            'project_managers' => ProjectManagerResource::collection($managers),
        ]);
    }

    public function export(ProjectIndexRequest $request): StreamedResponse
    {
        $query = $this->filteredProjects($request->validated())
            ->with(['client:id,name', 'projectManager:id,name']);

        return response()->streamDownload(function () use ($query) {
            $output = fopen('php://output', 'wb');

            try {
                fwrite($output, "\xEF\xBB\xBF");
                fputcsv($output, ['Project Code', 'Name', 'Client', 'Project Manager', 'Status', 'Priority', 'Start Date', 'Deadline', 'Description'], escape: '');

                foreach ($query->lazy() as $project) {
                    $values = [
                        $project->project_code, $project->name, $project->client->name, $project->projectManager?->name,
                        $project->status->value, $project->priority->value, $project->start_date->toDateString(),
                        $project->deadline->toDateString(), $project->description,
                    ];
                    fputcsv($output, array_map($this->safeCsvCell(...), $values), escape: '');
                }
            } finally {
                fclose($output);
            }
        }, 'projects.csv', ['Content-Type' => 'text/csv; charset=UTF-8', 'Cache-Control' => 'private, no-store']);
    }

    private function filteredProjects(array $filters): Builder
    {
        $query = Project::query();

        if (($filters['search'] ?? '') !== '') {
            $pattern = '%'.strtr(mb_strtolower($filters['search']), ['!' => '!!', '%' => '!%', '_' => '!_']).'%';
            $query->where(function (Builder $query) use ($pattern) {
                $query->whereRaw("LOWER(name) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereRaw("LOWER(project_code) LIKE ? ESCAPE '!'", [$pattern])
                    ->orWhereHas('client', fn (Builder $client) => $client->whereRaw("LOWER(name) LIKE ? ESCAPE '!'", [$pattern]));
            });
        }

        foreach (['status', 'priority', 'client_id'] as $column) {
            if (isset($filters[$column])) {
                $query->where($column, $filters[$column]);
            }
        }

        $direction = $filters['direction'] ?? 'desc';

        return $query->orderBy($filters['sort'] ?? 'created_at', $direction)->orderBy('id', $direction);
    }

    private function safeCsvCell(?string $value): string
    {
        $value ??= '';

        return preg_match('/^[\s\p{Z}\p{Cf}]*[=+@\-＝＋＠－]|^[\t\r\n]/u', $value) === 1 ? "'".$value : $value;
    }
}
