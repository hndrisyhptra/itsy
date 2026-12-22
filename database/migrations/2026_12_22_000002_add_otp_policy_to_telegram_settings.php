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
        Schema::table('telegram_settings', function (Blueprint $table) {
            $table->text('otp_policy')->nullable();
        });
    }

    public function down(): void
    {
        Area3MigrationTarget::assertAllowed();
        if (DB::table('telegram_settings')->whereNotNull('otp_policy')->exists()) {
            throw new RuntimeException('Pengaturan OTP tersimpan. Pindahkan kebijakan OTP ke konfigurasi server sebelum rollback.');
        }
        Schema::table('telegram_settings', function (Blueprint $table) {
            $table->dropColumn('otp_policy');
        });
    }
};
