<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ClientController;
use App\Http\Controllers\Api\DepartmentController;
use App\Http\Controllers\Api\EmployeeController;
use App\Http\Controllers\Api\EmployeeInvitationController;
use App\Http\Controllers\Api\EmployeePhotoController;
use App\Http\Controllers\Api\ProjectController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');

Route::post('/employee-invitations/complete', [EmployeeInvitationController::class, 'store'])->middleware('throttle:10,1,employee-setup:');

Route::middleware(['auth:sanctum', 'active'])->group(function () {
    Route::get('/user', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::middleware('role:admin')->group(function () {
        Route::get('/projects', [ProjectController::class, 'index']);
        Route::post('/projects', [ProjectController::class, 'store']);
        Route::get('/projects/statistics', [ProjectController::class, 'statistics']);
        Route::get('/projects/options', [ProjectController::class, 'options']);
        Route::get('/projects/export', [ProjectController::class, 'export']);
        Route::get('/projects/{project}', [ProjectController::class, 'show']);
        Route::patch('/projects/{project}', [ProjectController::class, 'update']);
        Route::patch('/projects/{project}/status', [ProjectController::class, 'updateStatus']);
        Route::delete('/projects/{project}', [ProjectController::class, 'destroy']);

        Route::get('/clients', [ClientController::class, 'index']);
        Route::post('/clients', [ClientController::class, 'store']);
        Route::get('/clients/{client}', [ClientController::class, 'show']);
        Route::patch('/clients/{client}', [ClientController::class, 'update']);
        Route::post('/clients/{client}/archive', [ClientController::class, 'archive']);

        Route::get('/employees', [EmployeeController::class, 'index']);
        Route::post('/employees', [EmployeeController::class, 'store']);
        Route::get('/employees/{employee}', [EmployeeController::class, 'show']);
        Route::patch('/employees/{employee}', [EmployeeController::class, 'update']);
        Route::post('/employees/{employee}/archive', [EmployeeController::class, 'archive']);
        Route::post('/employees/{employee}/resend-invitation', [EmployeeController::class, 'resendInvitation'])
            ->middleware('throttle:5,1,employee-invitation-resend:');
        Route::get('/employees/{employee}/photo', [EmployeePhotoController::class, 'show'])->name('employees.photo.show');
        Route::put('/employees/{employee}/photo', [EmployeePhotoController::class, 'store']);
        Route::delete('/employees/{employee}/photo', [EmployeePhotoController::class, 'destroy']);
        Route::get('/departments', [DepartmentController::class, 'index']);
        Route::post('/departments', [DepartmentController::class, 'store']);
    });
});
