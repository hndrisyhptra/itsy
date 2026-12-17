<?php

namespace Tests\Feature;

use App\Models\PrototypeWorkspace;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\Concerns\AuthenticatesArea3;
use Tests\TestCase;

class BarmPersistenceTest extends TestCase
{
    use AuthenticatesArea3, RefreshDatabase;

    public function test_authenticated_barm_draft_round_trips_and_does_not_touch_ledger(): void
    {
        $this->withoutVite();
        $state = $this->seedWorkflow('E');
        $id = $state['terms'][0]['id'];
        $payload = ['command' => 'saveBarm', 'revision' => PrototypeWorkspace::firstOrFail()->revision,
            'request_id' => (string) Str::uuid(), 'args' => [$id, ['overrides' => ['location' => 'Kupang'],
                'noReturns' => true, 'returns' => []]]];
        $this->asRole('Finance');
        $this->postJson('/api/prototype/commands', $payload)->assertForbidden();
        $this->asRole('Admin Konstruksi');
        DB::enableQueryLog();
        DB::flushQueryLog();
        $this->postJson('/api/prototype/commands', $payload)->assertOk()->assertJsonPath('state.terms.0.barm.noReturns', true);
        $queries = DB::getQueryLog();
        DB::disableQueryLog();
        $this->assertLessThan(65, count($queries));
        foreach ($queries as $query) {
            $this->assertStringNotContainsString('volume_balances', $query['query']);
            $this->assertStringNotContainsString('volume_movements', $query['query']);
        }
        fwrite(STDERR, "\nBARM draft: ".count($queries)." HTTP queries, no volume balance or movement queries.\n");
        $this->postJson('/api/prototype/commands', $payload)->assertOk()->assertJsonPath('replayed', true);
        $this->getJson('/api/prototype/state')->assertOk()
            ->assertJsonPath('state.terms.0.barm.overrides.location', 'Kupang')
            ->assertJsonPath('state.terms.0.barm.returns', []);
        $this->get('/barm/'.$id)->assertOk();
        $payload['request_id'] = (string) Str::uuid();
        $payload['revision'] = PrototypeWorkspace::firstOrFail()->revision;
        $rowId = $state['deals'][0]['rows'][0]['rowId'];
        $payload['args'][1] = ['overrides' => [], 'noReturns' => false,
            'excludedRowIds' => [$rowId],
            'adjustments' => [['rowId' => $rowId, 'withdrawn' => 8, 'mandor' => 0, 'used' => 7.25, 'remarks' => 'Gudang Cabang']], 'returns' => [[
            'rowId' => $rowId, 'withdrawn' => 8,
            'used' => 7.5, 'remaining' => 0.5, 'rfc' => 'RFC-QA',
        ]]];
        $this->postJson('/api/prototype/commands', $payload)->assertOk()->assertJsonPath('state.terms.0.barm.returns.0.used', 7.5)
            ->assertJsonPath('state.terms.0.barm.adjustments.0.used', 7.25)
            ->assertJsonPath('state.terms.0.barm.adjustments.0.mandor', 0)
            ->assertJsonPath('state.terms.0.actuals', $state['terms'][0]['actuals']);
        $this->getJson('/api/prototype/state')->assertOk()->assertJsonPath('state.terms.0.barm.adjustments.0.withdrawn', 8)
            ->assertJsonPath('state.terms.0.barm.adjustments.0.remarks', 'Gudang Cabang')
            ->assertJsonPath('state.terms.0.barm.excludedRowIds.0', $rowId);
        $payload['request_id'] = (string) Str::uuid();
        $payload['revision'] = PrototypeWorkspace::firstOrFail()->revision;
        $payload['args'][1]['adjustments'][0]['rowId'] = 'outside-barp';
        $this->postJson('/api/prototype/commands', $payload)->assertUnprocessable();
        $payload['args'][1]['adjustments'] = [];
        $payload['request_id'] = (string) Str::uuid();
        $payload['revision'] = PrototypeWorkspace::firstOrFail()->revision;
        $payload['args'][1]['returns'][0]['remaining'] = -1;
        $this->postJson('/api/prototype/commands', $payload)->assertUnprocessable()->assertJsonValidationErrors('args.1.returns.0.remaining');
        $payload['args'][1]['returns'] = [];
        $this->postJson('/api/prototype/commands', $payload)->assertOk()->assertJsonMissingPath('state.terms.0.barm.adjustments');
        $payload['request_id'] = (string) Str::uuid();
        $payload['revision'] = PrototypeWorkspace::firstOrFail()->revision;
        $payload['args'][1]['excludedRowIds'] = ['outside-barp'];
        $this->postJson('/api/prototype/commands', $payload)->assertUnprocessable();
        $this->assertDatabaseCount('volume_movements', 0);
    }
    public function test_bappm_and_barm_keep_separate_signature_drafts(): void
    {
        $this->withoutVite();
        $state = $this->seedWorkflow('E');
        $id = $state['terms'][0]['id'];
        $this->asRole('Admin Konstruksi');
        $payload = ['command' => 'saveBarm', 'revision' => PrototypeWorkspace::firstOrFail()->revision,
            'request_id' => (string) Str::uuid(), 'args' => [$id, ['overrides' => [], 'noReturns' => true,
                'returns' => [], 'signatures' => ['waspang' => ['name' => 'Waspang BARM', 'title' => 'Waspang QA']]]]];
        $this->postJson('/api/prototype/commands', $payload)->assertOk()
            ->assertJsonPath('state.terms.0.barm.signatures.waspang.name', 'Waspang BARM');
        $payload['command'] = 'saveBappm';
        $payload['revision'] = PrototypeWorkspace::firstOrFail()->revision;
        $payload['request_id'] = (string) Str::uuid();
        $payload['args'][1]['signatures'] = [
            'inventory' => ['name' => ' Petugas Material ', 'title' => 'PIC Inventory'],
            'head' => ['name' => 'Head BAPPM', 'nik' => '00730202'],
        ];
        $this->asRole('Finance');
        $this->postJson('/api/prototype/commands', $payload)->assertForbidden();
        $this->asRole('Admin Konstruksi');
        DB::enableQueryLog();
        DB::flushQueryLog();
        $this->postJson('/api/prototype/commands', $payload)->assertOk()
            ->assertJsonPath('state.terms.0.bappm.signatures.inventory.name', 'Petugas Material')
            ->assertJsonPath('state.terms.0.bappm.signatures.head.nik', '00730202')
            ->assertJsonPath('state.terms.0.barm.signatures.waspang.name', 'Waspang BARM');
        $queries = DB::getQueryLog();
        DB::disableQueryLog();
        foreach ($queries as $query) {
            $this->assertStringNotContainsString('volume_balances', $query['query']);
            $this->assertStringNotContainsString('volume_movements', $query['query']);
        }
        fwrite(STDERR, "\nBAPPM draft: ".count($queries)." HTTP queries, no volume balance or movement queries.\n");
        $this->postJson('/api/prototype/commands', $payload)->assertOk()->assertJsonPath('replayed', true);
        $this->get('/bappm/'.$id)->assertOk();
        $this->getJson('/api/prototype/state')->assertOk()
            ->assertJsonPath('state.terms.0.bappm.signatures.inventory.title', 'PIC Inventory')
            ->assertJsonMissingPath('state.terms.0.barm.signatures.inventory');
        $this->assertDatabaseCount('volume_movements', 0);
    }

}
