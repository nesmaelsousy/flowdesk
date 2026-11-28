<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('departments', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120)->unique();
            $table->timestamps();
        });

        Schema::create('employee_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('employee_code', 24)->unique();
            $table->foreignId('department_id')->index()->constrained()->restrictOnDelete();
            $table->string('job_title', 120);
            $table->date('hire_date');
            $table->string('employment_type', 32);
            $table->string('phone', 32)->nullable();
            $table->string('photo_path')->nullable();
            $table->string('work_location', 150)->nullable();
            $table->text('address')->nullable();
            $table->string('emergency_contact_name', 150)->nullable();
            $table->string('emergency_contact_phone', 32)->nullable();
            $table->timestamps();
        });

        Schema::create('employee_invitations', function (Blueprint $table) {
            $table->foreignId('user_id')->primary()->constrained()->cascadeOnDelete();
            $table->char('token_hash', 64)->unique();
            $table->timestamp('expires_at');
            $table->timestamp('sent_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('employee_invitations');
        Schema::dropIfExists('employee_profiles');
        Schema::dropIfExists('departments');
    }
};
