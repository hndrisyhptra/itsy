<?php

use App\Support\Area3MigrationTarget;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Area3MigrationTarget::assertAllowed();
        Schema::create('account_registrations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('status', 12);
            $table->text('applicant')->nullable();
            $table->char('link_hash', 64)->nullable()->unique();
            $table->char('chat_hash', 64)->nullable();
            $table->text('chat_cipher')->nullable();
            $table->string('telegram_name', 140)->nullable();
            $table->string('telegram_username', 90)->nullable();
            $table->char('code_hash', 64)->nullable();
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->dateTime('expires_at');
            $table->dateTime('created_at');
            $table->unsignedBigInteger('decided_by')->nullable();
            $table->unsignedBigInteger('approved_user_id')->nullable();
            $table->string('decision_channel', 12)->nullable();
            $table->dateTime('decided_at')->nullable();
            $table->char('approval_hash', 64)->nullable()->unique();
            $table->text('approval_request')->nullable();
            $table->dateTime('approval_expires_at')->nullable();
            $table->index(['status', 'created_at']);
            $table->index(['status', 'expires_at']);
        });
    }

    public function down(): void
    {
        Area3MigrationTarget::assertAllowed();
        if (DB::table('account_registrations')->exists()) {
            throw new RuntimeException('Pengajuan registrasi masih tersimpan.');
        }
        Schema::dropIfExists('account_registrations');
    }
};
