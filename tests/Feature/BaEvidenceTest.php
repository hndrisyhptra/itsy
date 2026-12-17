<?php

namespace Tests\Feature;

use App\Models\PrototypeWorkspace;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\Concerns\AuthenticatesArea3;
use Tests\TestCase;

class BaEvidenceTest extends TestCase
{
    use AuthenticatesArea3, RefreshDatabase;

    public function test_ba_evidence_requires_a_complete_document_and_keeps_ordered_private_images_separate(): void
    {
        $this->withoutVite();
        Storage::fake('local');
        $s = $this->seedWorkflow('E');
        $id = $s['terms'][0]['id'];
        $url = '/api/prototype/payments/'.$id.'/ba-evidence';
        $this->asRole('Admin Konstruksi');
        $command = fn ($name, $args) => $this->postJson('/api/prototype/commands', [
            'command' => $name, 'args' => $args, 'request_id' => (string) Str::uuid(), 'revision' => PrototypeWorkspace::first()->revision,
        ]);
        $upload = fn ($name) => $this->post($url, [
            'file' => UploadedFile::fake()->createWithContent($name, base64_decode('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA')),
            'request_id' => (string) Str::uuid(), 'revision' => PrototypeWorkspace::first()->revision,
        ], ['Accept' => 'application/json']);
        $upload('belum-simpan.webp')->assertUnprocessable();
        $form = ['project' => 'Proyek Uji', 'place' => 'Kupang', 'date' => '2026-10-19', 'decision' => 'DITOLAK', 'signatures' => [
            'waspang' => ['name' => 'Waspang QA', 'title' => 'WASPANG PROJECT'],
            'mandor' => ['name' => 'Mandor QA', 'title' => 'KETUA MANDOR'],
            'deployment' => ['name' => 'SO QA', 'title' => 'SO PROJECT DEPLOYMENT AREA JAWA BALI'],
        ]];
        $command('saveBaEvidence', [$id, array_replace($form, ['decision' => ''])])->assertUnprocessable();
        $command('saveBaEvidence', [$id, $form])->assertOk()->assertJsonPath('state.terms.0.baEvidence.decision', 'DITOLAK');
        DB::enableQueryLog();
        DB::flushQueryLog();
        $first = $upload('pertama.webp')->assertOk()->json('state.terms.0.baEvidenceFiles.0.id');
        $queries = DB::getQueryLog();
        DB::disableQueryLog();
        foreach ($queries as $query) {
            $this->assertStringNotContainsString('volume_balances', $query['query']);
            $this->assertStringNotContainsString('volume_movements', $query['query']);
        }
        fwrite(STDERR, "\nBA Eviden image upload: ".count($queries)." HTTP queries.\n");
        $upload('kedua.webp')->assertOk()->assertJsonPath('state.terms.0.baEvidenceFiles.0.name', 'pertama.webp')
            ->assertJsonPath('state.terms.0.baEvidenceFiles.1.name', 'kedua.webp');
        $this->get($url.'/'.$first)->assertOk()->assertHeader('Content-Type', 'image/webp');
        $this->get('/api/prototype/payments/'.$id.'/work-evidence/'.$first)->assertNotFound();
        $this->asRole('Finance');
        $upload('finance.webp')->assertForbidden();
        $this->asRole('Admin Konstruksi');
        $this->get('/ba-eviden/'.$id.'/lampiran')->assertOk();
        $command('removeBaEvidenceFile', [$id, $first])->assertOk();
        $this->get($url.'/'.$first)->assertNotFound();
        $this->assertDatabaseCount('volume_movements', 0);
    }
}
