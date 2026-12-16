<?php

use App\Support\Area3MigrationTarget;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        Area3MigrationTarget::assertAllowed();
        $activeSlot = "active_term_no TINYINT GENERATED ALWAYS AS (CASE WHEN status <> 'CANCELLED' THEN term_no END)";
        if (DB::getDriverName() === 'sqlite') {
            DB::statement('ALTER TABLE payment_terms ADD COLUMN '.$activeSlot.' VIRTUAL');
            DB::statement('CREATE UNIQUE INDEX a3_uq_active_term ON payment_terms (contract_id, active_term_no)');
            DB::statement('DROP INDEX a3_uq_020');

            return;
        }
        $drop = $this->dropCheck();
        DB::statement("ALTER TABLE payment_terms {$drop} term_status,
            ADD CONSTRAINT term_status CHECK (status IN ('DRAFT','SUBMITTED','RETURNED','REJECTED','APPROVED','CANCELLED')),
            ADD COLUMN {$activeSlot} STORED, ADD UNIQUE INDEX a3_uq_active_term (contract_id, active_term_no), DROP INDEX a3_uq_020");
    }

    public function down(): void
    {
        Area3MigrationTarget::assertAllowed();
        if (DB::table('payment_terms')->where('status', 'CANCELLED')->exists()) {
            throw new RuntimeException('Pembayaran Cancel sudah tersimpan. Rollback ditolak untuk menjaga riwayat.');
        }
        if (DB::getDriverName() === 'sqlite') {
            DB::statement('CREATE UNIQUE INDEX a3_uq_020 ON payment_terms (contract_id, term_no)');
            DB::statement('DROP INDEX a3_uq_active_term');
            DB::statement('ALTER TABLE payment_terms DROP COLUMN active_term_no');

            return;
        }
        $drop = $this->dropCheck();
        DB::statement("ALTER TABLE payment_terms {$drop} term_status,
            ADD CONSTRAINT term_status CHECK (status IN ('DRAFT','SUBMITTED','RETURNED','REJECTED','APPROVED')),
            ADD UNIQUE INDEX a3_uq_020 (contract_id, term_no), DROP INDEX a3_uq_active_term, DROP COLUMN active_term_no");
    }

    private function dropCheck(): string
    {
        return str_contains(strtolower(DB::selectOne('SELECT VERSION() AS version')->version), 'mariadb') ? 'DROP CONSTRAINT' : 'DROP CHECK';
    }
};
