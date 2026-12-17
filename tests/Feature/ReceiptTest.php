<?php

namespace Tests\Feature;

use App\Models\PrototypeWorkspace;
use App\Services\UploadQueue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\Concerns\AuthenticatesArea3;
use Tests\TestCase;

class ReceiptTest extends TestCase
{
    use AuthenticatesArea3, RefreshDatabase;

    public function test_saved_receipt_resolves_only_matching_mandor_evidence_and_accepts_master_uploads(): void
    {
        $this->withoutVite();
        Storage::fake('local');
        $state = $this->seedWorkflow('E');
        $term = $state['terms'][0];
        $url = '/api/prototype/payments/'.$term['id'].'/receipt-evidence';
        $this->asRole('Admin Konstruksi');
        $this->getJson($url)->assertUnprocessable();
        $save = fn (array $form, string $command = 'saveReceipt') => $this->postJson('/api/prototype/commands', [
            'command' => $command, 'args' => [$term['id'], $form],
            'request_id' => (string) Str::uuid(), 'revision' => PrototypeWorkspace::first()->revision,
        ]);
        $form = ['number' => '', 'payer' => 'PT Telkom Akses', 'amount' => 12650.25, 'words' => '', 'purpose' => 'Pembayaran Swakelola Proyek Uji',
            'place' => 'Kupang', 'date' => '2026-10-19', 'mandor' => 'Mandor QA', 'approver' => '', 'approverTitle' => 'HEAD OF PMO AREA JAWA BALI'];
        $save(array_replace($form, ['amount' => 12650.125]))->assertUnprocessable();
        $save($form)->assertOk()->assertJsonPath('state.terms.0.receipt.amount', 12650.25)
            ->assertJsonPath('state.terms.0.receipt.number', '')->assertJsonPath('state.terms.0.status', $term['status']);
        $this->getJson($url)->assertExactJson(['matches' => []]);
        $register = fn (string $name, string $nik) => $this->postJson('/api/mandors', [
            'id' => (string) Str::uuid(), 'request_id' => (string) Str::uuid(), 'version' => 0,
            'data' => ['name' => $name, 'address' => 'Alamat Uji', 'nik' => $nik],
        ])->assertOk()->json('id');
        $register('Mandor QA Lain', '0000000000000001');
        $id = $register('MANDOR QA', '0000000000000002');
        $this->getJson($url)->assertJsonCount(1, 'matches')->assertJsonPath('matches.0.id', $id)
            ->assertJsonPath('matches.0.bankFileId', null)->assertJsonMissingPath('matches.0.profile');
        $selection = ['mandorId' => $id];
        foreach (['master-bank' => 'bankFileId', 'master-ktp' => 'ktpFileId'] as $kind => $key) {
            $file = $this->post('/api/mandors/'.$id.'/uploads/'.$kind, [
                'request_id' => (string) Str::uuid(), 'file' => UploadedFile::fake()->image('synthetic.png', 4, 4),
            ], ['Accept' => 'application/json'])->assertAccepted()->json('task.id');
            app(UploadQueue::class)->process($file);
            $this->getJson($url)->assertJsonPath('matches.0.'.$key, $file);
            $this->get('/api/mandors/files/'.$file)->assertOk()->assertHeader('Content-Type', 'image/png');
            $selection[$key] = $file;
        }
        $this->getJson('/api/prototype/state')->assertJsonMissingPath('state.terms.0.receiptEvidence');
        $save(array_replace($selection, ['bankFileId' => $selection['ktpFileId']]), 'saveReceiptEvidence')->assertUnprocessable();
        $save($selection, 'saveReceiptEvidence')->assertOk()->assertJsonPath('state.terms.0.receiptEvidence.bankFileId', $selection['bankFileId']);
        $this->get('/eviden-mandor/'.$term['id'])->assertOk();
        $this->asRole('Finance');
        $this->getJson($url)->assertForbidden();
        $this->getJson('/api/prototype/state')->assertJsonMissingPath('state.terms.0.receiptEvidence');
        $save($selection, 'saveReceiptEvidence')->assertForbidden();
        $save($form)->assertForbidden();
        $this->asRole('Admin Konstruksi');
        $save(array_replace($form, ['mandor' => 'Mandor QA Lain']))->assertOk()->assertJsonMissingPath('state.terms.0.receiptEvidence');
    }
}
