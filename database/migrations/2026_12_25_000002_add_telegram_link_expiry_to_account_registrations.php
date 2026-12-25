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
        Schema::table('account_registrations', function (Blueprint $table) {
            $table->dateTime('telegram_link_expires_at')->nullable();
        });
    }

    public function down(): void
    {
        Area3MigrationTarget::assertAllowed();
        Schema::table('account_registrations', function (Blueprint $table) {
            $table->dropColumn('telegram_link_expires_at');
        });
    }
};
