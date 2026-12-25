<?php

use App\Services\AccountRegistration;
use App\Support\Area3MigrationTarget;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Area3MigrationTarget::assertAllowed();
        Schema::table('account_registrations', function (Blueprint $table) {
            $table->char('username_lookup', 64)->nullable();
            $table->index(['username_lookup', 'expires_at'], 'registration_username_expiry_idx');
        });

        $open = DB::table('account_registrations')->whereIn('status', ['pending', 'linking'])
            ->where('expires_at', '>', now())->whereNotNull('applicant');
        (clone $open)->select('id', 'applicant')->chunkById(100, function ($rows) use ($open) {
            $registration = app(AccountRegistration::class);
            foreach ($rows as $row) {
                try {
                    $applicant = $registration->applicant($row);
                } catch (DecryptException|JsonException) {
                    continue;
                }

                if (is_string($applicant['username'] ?? null)) {
                    (clone $open)->where('id', $row->id)->whereNull('username_lookup')
                        ->update(['username_lookup' => AccountRegistration::usernameLookup($applicant['username'])]);
                }
            }
        });
    }

    public function down(): void
    {
        Area3MigrationTarget::assertAllowed();
        Schema::table('account_registrations', function (Blueprint $table) {
            $table->dropIndex('registration_username_expiry_idx');
            $table->dropColumn('username_lookup');
        });
    }
};
