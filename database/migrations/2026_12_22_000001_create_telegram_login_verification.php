<?php

use App\Support\Area3MigrationTarget;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Area3MigrationTarget::assertAllowed();
        Schema::create('telegram_login_challenges', function (Blueprint $table) {
            $table->unsignedBigInteger('user_id')->primary();
            $table->uuid('challenge_id');
            $table->char('session_nonce', 64);
            $table->uuid('binding_version');
            $table->char('code_mac', 64)->nullable();
            // The application supplies these values. DATETIME avoids legacy implicit TIMESTAMP defaults.
            $table->dateTime('expires_at');
            $table->dateTime('used_at')->nullable();
            $table->dateTime('window_started_at');
            $table->dateTime('send_after');
            $table->unsignedTinyInteger('sends');
            $table->unsignedTinyInteger('attempts');
            $table->foreign('user_id')->references('id_user')->on('users')->cascadeOnDelete();
        });
        Schema::create('telegram_login_enrollments', function (Blueprint $table) {
            $table->unsignedBigInteger('user_id')->primary();
            $table->char('claim_hash', 64);
            $table->dateTime('expires_at');
            $table->foreign('user_id')->references('id_user')->on('users')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Area3MigrationTarget::assertAllowed();
        Schema::dropIfExists('telegram_login_enrollments');
        Schema::dropIfExists('telegram_login_challenges');
    }
};
