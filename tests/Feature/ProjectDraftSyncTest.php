<?php

namespace Tests\Feature;

use App\Models\PrototypeWorkspace;
use App\Services\ProjectDraftSync;
use App\Services\PrototypeWorkspaceService;
use App\Services\RelationalWorkflowStore;
use App\Services\UploadQueue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\Concerns\AuthenticatesArea3;
use Tests\TestCase;

class ProjectDraftSyncTest extends TestCase
{
    use AuthenticatesArea3, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        Storage::fake('local');
        $this->asRole('Admin Konstruksi');
        $this->getJson('/api/prototype/state')->assertOk();
    }

    private function api(string $command, array $args, ?string $uuid = null)
    {
        return $this->postJson('/api/prototype/commands', ['command' => $command, 'args' => $args, 'revision' => PrototypeWorkspace::first()->revision, 'request_id' => $uuid ?? (string) Str::uuid()]);
    }

    private function upload(string $id): array
    {
        $task = $this->post('/api/uploads/boq', ['file' => UploadedFile::fake()->createWithContent('synthetic.xlsx', file_get_contents(base_path('tests/Fixtures/boq/osp-fo-paket10.xlsx'))), 'document_id' => $id, 'request_id' => (string) Str::uuid()], ['Accept' => 'application/json'])->assertAccepted()->json('task.id');
        app(UploadQueue::class)->process($task);

        return $this->getJson('/api/uploads/'.$task.'?result=1')->assertOk()->assertJsonPath('task.status', 'completed')->json('result');
    }

    private function package(bool $operation = false): array
    {
        $headRole = $operation ? 'General Manager Operation' : 'Head of PMO';
        $head = $this->asRole($headRole);
        if ($operation) {
            DB::table('users')->where('id_user', $head->id_user)->update(['access_scope' => 'REGION', 'id_regions' => DB::table('branches')->where('name', 'DENPASAR')->value('region_id')]);
        }
        $this->asRole($operation ? 'Admin Operation' : 'Admin Konstruksi');
        $p = app(PrototypeWorkspaceService::class)->scenario('B')['projects'][0];
        $p['id'] = $p['rootId'] = 'pp-ref-'.Str::uuid();
        $p['projectCode'] = 'PID-'.$p['id'];
        $p['branch'] = 'DENPASAR';
        $p['unit'] = $operation ? 'Operation' : 'Konstruksi';
        $p['date'] = '2026-11-01';
        $p['workStartDate'] = '2026-11-02';
        unset($p['boqUpload'], $p['approverUserIds'], $p['pmUserId'], $p['managerUserId']);
        $p['approverUserIds'] = [$headRole => 'db-user-'.$head->id_user];
        $source = $this->upload($p['id']);
        $p['boq'] = $source['rows'];
        $p['boqUpload'] = $source['source'];
        $p = collect($this->api('saveProjectBundle', [$p, false])->assertOk()->json('state.projects'))->firstWhere('id', $p['id']);
        $row = $p['boq'][0];
        $d = app(PrototypeWorkspaceService::class)->scenario('C')['deals'][0];
        $d['id'] = 'bakh-ref-'.Str::uuid();
        $d['projectId'] = $p['id'];
        $d['date'] = '2026-11-01';
        $d['start'] = $p['schedule'][0]['start'];
        $d['end'] = $p['schedule'][4]['end'];
        $d['rows'] = [['rowId' => $row['id'], 'm' => $row['m'] !== null, 's' => $row['s'] !== null, 'qm' => $row['m'] !== null ? 1 : 0, 'qs' => $row['s'] !== null ? 1 : 0, 'pm' => 0, 'ps' => 0, 'sphM' => 0, 'sphS' => 0, 'offerM' => 0, 'offerS' => 0, 'capM' => $row['m'], 'capS' => $row['s']]];
        $d = collect($this->api('saveDeal', [$d, 'save'])->assertOk()->json('state.deals'))->firstWhere('id', $d['id']);
        $v = app(PrototypeWorkspaceService::class)->scenario('D')['spks'][0];
        $v['id'] = 'spk-ref-'.Str::uuid();
        $v['dealId'] = $d['id'];
        $v['date'] = $d['date'];
        $v['start'] = $d['start'];
        $v['end'] = $d['end'];
        $this->api('saveSpkFinance', [$v, 'save'])->assertOk();

        return [$p, $d, $v];
    }

    public function test_sync_reuses_bakh_spk_and_component_ids_changes_full_volumes_and_replays_atomically_in_both_units(): void
    {
        foreach ([false, true] as $operation) {
            [$p,$d,$v] = $this->package($operation);
            $d['rows'] = array_map(fn ($r) => ['rowId' => $r['id'], 'm' => $r['m'] !== null, 's' => $r['s'] !== null, 'qm' => $r['m'] !== null ? $r['qty'] : 0, 'qs' => $r['s'] !== null ? $r['qty'] : 0, 'pm' => 0, 'ps' => 0, 'sphM' => 0, 'sphS' => 0, 'offerM' => 0, 'offerS' => 0, 'capM' => $r['m'], 'capS' => $r['s']], $p['boq']);
            $this->api('saveDeal', [$d, 'save'])->assertOk();
            $before = DB::table('contract_components')->orderBy('id_contract_component')->pluck('id_contract_component')->all();
            $p['boq'][0]['qty'] += 2;
            $uuid = (string) Str::uuid();
            DB::enableQueryLog();
            DB::flushQueryLog();
            $result = $this->api('saveProjectBundle', [$p, false, true], $uuid)->assertOk();
            $queries = DB::getQueryLog();
            DB::disableQueryLog();
            $saved = collect($result->json('state.projects'))->firstWhere('id', $p['id']);
            $deal = collect($result->json('state.deals'))->firstWhere('id', $d['id']);
            $this->assertSame($p['boq'][0]['qty'], $deal['rows'][0][$p['boq'][0]['m'] !== null ? 'qm' : 'qs']);
            $this->assertSame($d['no'], $deal['no']);
            $this->assertSame($before, DB::table('contract_components')->orderBy('id_contract_component')->pluck('id_contract_component')->all());
            $this->assertFalse(ProjectDraftSync::pending($result->json('state'), $saved));
            $this->assertSame('Draft', $deal['status']);
            $this->assertSame($v['id'], collect($result->json('state.spks'))->firstWhere('dealId', $d['id'])['id']);
            $this->assertDatabaseCount('contracts', $operation ? 2 : 1);
            $this->assertLessThan(95, count($queries));
            $inserts = array_filter($queries, fn ($q) => str_contains($q['query'], 'insert into "contract_components"'));
            $this->assertLessThanOrEqual(1, count($inserts));
            fwrite(STDERR, "\nDraft sync26rows ".($operation ? 'Operation' : 'Construction').': '.count($queries).' HTTP queries; '.count($inserts)." component batches.\n");
            $snapshot = DB::table('contracts')->orderBy('id_contract')->get()->toJson();
            $this->getJson('/api/prototype/state?'.http_build_query(['request_id' => $uuid, 'project_id' => $p['id']]))->assertOk()
                ->assertJsonPath('confirmation.requestId', $uuid)->assertJsonPath('confirmation.command', 'saveProjectBundle')->assertJsonPath('confirmation.projectId', $p['id']);
            $this->api('saveProjectBundle', [$p, false, true], $uuid)->assertOk()->assertJsonPath('replayed', true);
            $this->api('saveProjectBundle', [$p, false], $uuid)->assertConflict();
            $this->assertSame($snapshot, DB::table('contracts')->orderBy('id_contract')->get()->toJson());
            $changed = $p;
            $changed['name'] .= ' changed';
            $this->api('saveProjectBundle', [$changed, false, true], $uuid)->assertConflict();
            $this->api('saveDeal', [$deal, 'save'])->assertOk();
        }
    }

    public function test_saved_source_change_requires_explicit_sync_and_returned_approval_history_stays_intact(): void
    {
        [$p,$d] = $this->package();
        $p['name'] .= ' updated';
        $r = $this->api('saveProjectBundle', [$p, false])->assertOk();
        $saved = collect($r->json('state.projects'))->firstWhere('id', $p['id']);
        $this->assertTrue(ProjectDraftSync::pending($r->json('state'), $saved));
        $this->api('submitProjectBundle', [$p['id']])->assertUnprocessable()->assertSee('Sync Draf BA KH');
        $r = $this->api('saveProjectBundle', [$saved, false, true])->assertOk();
        $saved = collect($r->json('state.projects'))->firstWhere('id', $p['id']);
        $this->assertFalse(ProjectDraftSync::pending($r->json('state'), $saved));
        $bad = $d;
        $bad['id'] = 'bakh-duplicate-'.Str::uuid();
        $this->api('saveDeal', [$bad, 'save'])->assertUnprocessable();
        $this->assertDatabaseCount('contracts', 1);
    }

    public function test_locked_children_and_hidden_history_refuse_sync_without_partial_changes(): void
    {
        [$p,$d] = $this->package();
        $w = PrototypeWorkspace::first();
        $store = app(RelationalWorkflowStore::class);
        $state = $store->read($w);
        $state['deals'][0]['status'] = 'Sah';
        DB::transaction(fn () => $store->write($w, $state));
        $before = DB::table('contracts')->get()->toJson();
        $revision = $w->fresh()->revision;
        $p['name'] .= ' forbidden';
        $this->api('saveProjectBundle', [$p, false, true])->assertUnprocessable();
        $this->assertSame($before, DB::table('contracts')->get()->toJson());
        $this->assertSame($revision, $w->fresh()->revision);
    }

    public function test_persisted_volume_history_refuses_removed_item_and_whole_sync_rolls_back(): void
    {
        [$p,$d] = $this->package();
        $r = $p['boq'][1];
        $d['rows'][] = ['rowId' => $r['id'], 'm' => $r['m'] !== null, 's' => $r['s'] !== null, 'qm' => $r['m'] !== null ? 1 : 0, 'qs' => $r['s'] !== null ? 1 : 0, 'pm' => 0, 'ps' => 0, 'sphM' => 0, 'sphS' => 0, 'offerM' => 0, 'offerS' => 0, 'capM' => $r['m'], 'capS' => $r['s']];
        $this->api('saveDeal', [$d, 'save'])->assertOk();
        $snapshot = fn () => array_map(fn ($t) => DB::table($t)->orderByRaw('1')->get()->toJson(), ['project_plans', 'contracts', 'contract_components', 'boq_lines', 'boq_components', 'work_orders', 'volume_movements', 'command_receipts']);
        $before = $snapshot();
        array_shift($p['boq']);
        array_shift($p['planBudget']['mandor']);
        $this->api('saveProjectBundle', [$p, false, true])->assertUnprocessable();
        $this->assertSame($before, $snapshot());
        $this->assertSame(1, (int) DB::selectOne('PRAGMA foreign_keys')->foreign_keys);
    }

    public function test_stale_scope_role_and_late_database_failure_never_partially_sync(): void
    {
        [$p] = $this->package();
        $p['name'] .= ' sync';
        $w = PrototypeWorkspace::first();
        $snapshot = fn () => array_map(fn ($t) => DB::table($t)->orderByRaw('1')->get()->toJson(), ['project_plans', 'contracts', 'contract_components', 'work_orders', 'workflow_events', 'command_receipts']);
        $before = $snapshot();
        $this->postJson('/api/prototype/commands', ['command' => 'saveProjectBundle', 'args' => [$p, false, true], 'revision' => $w->revision - 1, 'request_id' => (string) Str::uuid()])->assertConflict();
        $bad = $p;
        $bad['branch'] = 'KUPANG';
        $this->api('saveProjectBundle', [$bad, false, true])->assertUnprocessable();
        $this->asRole('Finance');
        $this->api('saveProjectBundle', [$p, false, true])->assertForbidden();
        $this->asRole('Admin Konstruksi');
        $this->assertSame($before, $snapshot());
        DB::unprepared("CREATE TRIGGER sync_test_fail BEFORE INSERT ON workflow_events BEGIN SELECT RAISE(ABORT, 'synthetic sync late failure'); END");
        try {
            $this->api('saveProjectBundle', [$p, false, true])->assertServerError();
        } finally {
            DB::unprepared('DROP TRIGGER sync_test_fail');
        }
        $this->assertSame($before, $snapshot());
        $this->assertSame($w->revision, $w->fresh()->revision);
    }

    private function syncAtRevision(array $p, int $revision, ?string $uuid = null)
    {
        return $this->postJson('/api/prototype/commands', ['command' => 'saveProjectBundle', 'args' => [$p, false, true], 'revision' => $revision, 'request_id' => $uuid ?? (string) Str::uuid()]);
    }

    public function test_signed_package_baseline_allows_sync_after_unrelated_workspace_changes_in_both_units(): void
    {
        foreach ([false, true] as $operation) {
            [$p,$d,$v] = $this->package($operation);
            $snapshot = $this->getJson('/api/prototype/state')->assertOk()->json();
            $input = collect($snapshot['state']['projects'])->firstWhere('id', $p['id']);
            $this->assertSame(1, $input['draftSyncBase']['version']);
            $this->assertSame($snapshot['revision'], $input['draftSyncBase']['revision']);
            $input['boq'][0]['qty'] += 1;
            $this->asRole('Superadmin');
            $this->api('setNumberFormat', ['{SEQ}/LG.000/TA-03{BRANCH}/{MM}-{YYYY}'])->assertOk();
            $this->asRole($operation ? 'Admin Operation' : 'Admin Konstruksi');
            $uuid = (string) Str::uuid();
            DB::enableQueryLog();
            DB::flushQueryLog();
            $result = $this->syncAtRevision($input, $snapshot['revision'], $uuid)->assertOk();
            $queries = count(DB::getQueryLog());
            DB::disableQueryLog();
            fwrite(STDERR, "\nScoped Sync ".($operation ? 'Operation' : 'Construction').": {$queries} HTTP queries.\n");
            $this->assertLessThanOrEqual(75, $queries);
            $saved = collect($result->json('state.projects'))->firstWhere('id', $p['id']);
            $this->assertFalse(ProjectDraftSync::pending($result->json('state'), $saved));
            $this->assertSame($snapshot['revision'] + 2, $result->json('revision'));
            $this->assertSame($d['id'], collect($result->json('state.deals'))->firstWhere('projectId', $p['id'])['id']);
            $this->assertSame($v['id'], collect($result->json('state.spks'))->firstWhere('dealId', $d['id'])['id']);
            $sql = json_decode(DB::table('project_plans')->where('source_id', $p['id'])->value('document_data'), true);
            $this->assertArrayNotHasKey('draftSyncBase', $sql);
            $this->assertSame($snapshot['revision'], $sql['draftSaveReceipt']['expectedRevision']);
            $this->syncAtRevision($input, $snapshot['revision'], $uuid)->assertOk()->assertJsonPath('replayed', true);
            $changed = $input;
            $changed['name'] .= 'other';
            $this->syncAtRevision($changed, $snapshot['revision'], $uuid)->assertConflict();
            $this->getJson('/api/prototype/state?'.http_build_query(['request_id' => $uuid, 'project_id' => $p['id']]))->assertOk()->assertJsonPath('confirmation.expectedRevision', $snapshot['revision']);
            $first = $this->getJson('/api/prototype/state')->assertOk()->json('state');
            $second = $this->getJson('/api/prototype/state')->assertOk()->json('state');
            $this->assertSame(collect($first['projects'])->firstWhere('id', $p['id'])['draftSyncBase'], collect($second['projects'])->firstWhere('id', $p['id'])['draftSyncBase']);
        }
    }

    public function test_same_package_change_refuses_old_baseline_even_if_browser_global_revision_was_refreshed(): void
    {
        foreach (['project', 'bakh', 'spk'] as $kind) {
            [$p,$d,$v] = $this->package();
            $snapshot = $this->getJson('/api/prototype/state')->assertOk()->json();
            $old = collect($snapshot['state']['projects'])->firstWhere('id', $p['id']);
            if ($kind === 'project') {
                $p['name'] .= ' saved by another tab';
                $this->api('saveProjectBundle', [$p, false])->assertOk();
            } elseif ($kind === 'bakh') {
                $d['fo'] = 'Changed FO';
                $this->api('saveDeal', [$d, 'save'])->assertOk();
            } else {
                $v['phone'] = '08000000001';
                $this->api('saveSpkFinance', [$v, 'save'])->assertOk();
            }
            $revision = PrototypeWorkspace::first()->revision;
            $before = DB::table('project_plans')->orderBy('id_pp')->get()->toJson();
            $this->syncAtRevision($old, $snapshot['revision'])->assertConflict()->assertSee('Muat ulang isian PP');
            $this->syncAtRevision($old, $revision)->assertConflict();
            $this->assertSame($revision, PrototypeWorkspace::first()->revision);
            $this->assertSame($before, DB::table('project_plans')->orderBy('id_pp')->get()->toJson());
            $fresh = $this->getJson('/api/prototype/state')->assertOk()->json('state.projects');
            $this->syncAtRevision(collect($fresh)->firstWhere('id', $p['id']), $revision)->assertOk();
        }
    }

    public function test_baseline_is_actor_and_package_bound_and_does_not_relax_other_commands(): void
    {
        [$p,$d,$v] = $this->package();
        $snapshot = $this->getJson('/api/prototype/state')->assertOk()->json();
        $input = collect($snapshot['state']['projects'])->firstWhere('id', $p['id']);
        $this->asRole('Superadmin');
        $this->api('setNumberFormat', ['{SEQ}/LG.000/TA-03{BRANCH}/{MM}-{YYYY}'])->assertOk();
        $this->asRole('Admin Konstruksi');
        $this->postJson('/api/prototype/commands', ['command' => 'saveProjectBundle', 'args' => [$input, false], 'revision' => $snapshot['revision'], 'request_id' => (string) Str::uuid()])->assertConflict();
        $missing = $input;
        unset($missing['draftSyncBase']);
        $this->syncAtRevision($missing, $snapshot['revision'])->assertConflict();
        $tampered = $input;
        $tampered['draftSyncBase']['signature'] = str_repeat('0', 64);
        $this->syncAtRevision($tampered, PrototypeWorkspace::first()->revision)->assertConflict();
        $future = $input;
        $future['draftSyncBase']['revision'] = PrototypeWorkspace::first()->revision + 1;
        $this->syncAtRevision($future, PrototypeWorkspace::first()->revision)->assertConflict();
        foreach (['version', 'signature'] as $field) {
            $malformed = $input;
            unset($malformed['draftSyncBase'][$field]);
            $this->syncAtRevision($malformed, PrototypeWorkspace::first()->revision)->assertUnprocessable();
        }
        $this->asRole('Superadmin');
        $this->syncAtRevision($input, PrototypeWorkspace::first()->revision)->assertConflict();
        $view = $this->getJson('/api/prototype/state')->assertOk()->json('state');
        $own = collect($view['projects'])->firstWhere('id', $p['id']);
        $this->syncAtRevision($own, PrototypeWorkspace::first()->revision)->assertOk();
        $this->asRole('PM Konstruksi');
        $response = $this->getJson('/api/prototype/state')->assertOk();
        $this->assertArrayNotHasKey('draftSyncBase', collect($response->json('state.projects'))->firstWhere('id', $p['id']));
        $this->syncAtRevision($own, PrototypeWorkspace::first()->revision)->assertForbidden();
    }

    public function test_lower_mandor_price_is_reviewed_before_submission_and_requires_real_bakh_save(): void
    {
        [$p,$d] = $this->package();
        $index = null;
        foreach ($p['boq'] as $i => $row) {
            if (($row['s'] ?? 0) >= 5) {
                $index = $i;
                break;
            }
        }$this->assertNotNull($index);
        $p['planBudget']['mandor'][$index]['priceS'] = 5;
        $r = $this->api('saveProjectBundle', [$p, false, true])->assertOk();
        $p = collect($r->json('state.projects'))->firstWhere('id', $p['id']);
        $d = collect($r->json('state.deals'))->firstWhere('id', $d['id']);
        $d['rows'][$index]['s'] = true;
        $d['rows'][$index]['qs'] = 1;
        $d['rows'][$index]['ps'] = $d['rows'][$index]['sphS'] = 5;
        $this->api('saveDeal', [$d, 'save'])->assertOk();
        $p = collect($this->getJson('/api/prototype/state')->assertOk()->json('state.projects'))->firstWhere('id', $p['id']);
        $p['planBudget']['mandor'][$index]['priceS'] = 2;
        $r = $this->api('saveProjectBundle', [$p, false, true])->assertOk();
        $p = collect($r->json('state.projects'))->firstWhere('id', $p['id']);
        $d = collect($r->json('state.deals'))->firstWhere('id', $d['id']);
        $this->assertEquals(2, $d['rows'][$index]['ps']);
        $this->assertNotEmpty($p['contractBundle']['draftReview'][$d['id']]);
        $this->api('submitProjectBundle', [$p['id']])->assertUnprocessable()->assertSee('Periksa penyesuaian');
        $r = $this->api('saveDeal', [$d, 'save'])->assertOk();
        $p = collect($r->json('state.projects'))->firstWhere('id', $p['id']);
        $this->assertSame([], $p['contractBundle']['draftReview'][$d['id']]);
        $this->assertNotEmpty($p['contractBundle']['draftSync']['changes']);
    }
}
