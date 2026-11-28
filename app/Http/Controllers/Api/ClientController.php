<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveClientRequest;
use App\Models\Client;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class ClientController extends Controller
{
    private const FIELDS = ['id', 'name', 'email', 'phone', 'created_at', 'updated_at'];

    public function index(): JsonResponse
    {
        $clients = Client::query()
            ->whereNull('archived_at')
            ->orderBy('name')
            ->orderBy('id')
            ->get(self::FIELDS);

        return response()->json(['clients' => $clients]);
    }

    public function store(SaveClientRequest $request): JsonResponse
    {
        $client = Client::create($request->validated())->refresh();

        return $this->clientResponse($client, 201);
    }

    public function show(Client $client): JsonResponse
    {
        abort_if($client->archived_at !== null, 404);

        return $this->clientResponse($client);
    }

    public function update(SaveClientRequest $request, Client $client): JsonResponse
    {
        $client = DB::transaction(function () use ($request, $client) {
            $client = Client::whereKey($client->id)->whereNull('archived_at')->lockForUpdate()->firstOrFail();
            $client->update($request->validated());

            return $client;
        }, 3);

        return $this->clientResponse($client);
    }

    public function archive(Client $client): Response
    {
        Client::whereKey($client->id)->whereNull('archived_at')->update(['archived_at' => now()]);

        return response()->noContent();
    }

    private function clientResponse(Client $client, int $status = 200): JsonResponse
    {
        return response()->json(['client' => $client->only(self::FIELDS)], $status);
    }
}
