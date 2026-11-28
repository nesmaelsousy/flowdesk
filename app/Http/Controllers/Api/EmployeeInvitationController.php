<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\EmployeeInvitations;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class EmployeeInvitationController extends Controller
{
    public function store(Request $request, EmployeeInvitations $invitations): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string', 'size:64'],
            'password' => ['required', 'string', 'min:8', 'max:72', 'confirmed'],
        ]);

        if (strlen($data['password']) > 72 || str_contains($data['password'], "\0")) {
            throw ValidationException::withMessages([
                'password' => 'The password must be at most 72 bytes and contain no null characters.',
            ]);
        }

        $invitations->complete($data['token'], $data['password']);

        return response()->json(['message' => 'Password set. You can now sign in.']);
    }
}
