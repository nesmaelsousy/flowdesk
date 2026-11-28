<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Department;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class DepartmentController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(['departments' => Department::orderBy('name')->get(['id', 'name'])]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['name' => ['required', 'string', 'max:120', 'unique:departments,name']]);

        try {
            $department = Department::create($data);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['name' => 'This department already exists.']);
        }

        return response()->json(['department' => $department->only(['id', 'name'])], 201);
    }
}
