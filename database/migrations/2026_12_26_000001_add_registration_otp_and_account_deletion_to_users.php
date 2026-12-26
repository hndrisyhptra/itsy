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
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('registration_otp_required')->default(false);
            $table->dateTime('account_deleted_at')->nullable();
        });
    }

    public function down(): void
    {
        Area3MigrationTarget::assertAllowed();
        if (DB::table('users')->where('registration_otp_required', true)->orWhereNotNull('account_deleted_at')->exists()) {
            throw new RuntimeException('Rollback akan menghapus kewajiban OTP akun registrasi atau penanda akun yang dihapus.');
        }
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['registration_otp_required', 'account_deleted_at']);
        });
    }
};
