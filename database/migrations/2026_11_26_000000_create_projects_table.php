<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('project_code_counters', function (Blueprint $table) {
            $table->unsignedTinyInteger('id')->primary();
            $table->unsignedBigInteger('last_number');
        });

        DB::table('project_code_counters')->insert(['id' => 1, 'last_number' => 1000]);

        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->string('project_code', 24)->unique();
            $table->string('name');
            $table->foreignId('client_id')->index()->constrained()->restrictOnDelete();
            $table->foreignId('project_manager_id')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->enum('status', ['planned', 'in_progress', 'completed', 'on_hold'])->default('planned')->index();
            $table->enum('priority', ['low', 'medium', 'high'])->default('medium')->index();
            $table->date('start_date');
            $table->date('deadline')->index();
            $table->text('description')->nullable();
            $table->foreignId('created_by')->index()->constrained('users')->restrictOnDelete();
            $table->timestamps();
            $table->softDeletes();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('projects');
        Schema::dropIfExists('project_code_counters');
    }
};
