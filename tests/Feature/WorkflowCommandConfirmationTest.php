<?php

namespace Tests\Feature;

use App\Models\PrototypeWorkspace;
use App\Services\AccountAccess;
use App\Services\PrototypeWorkspaceService;
use App\Services\RelationalWorkflowStore;
use App\Services\WorkflowCommandReceipt;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Tests\Concerns\AuthenticatesArea3;
use Tests\TestCase;

class WorkflowCommandConfirmationTest extends TestCase
{
    use AuthenticatesArea3, RefreshDatabase;

    private function decision(): array
    {
        $this->withoutVite();
        $s = $this->seedWorkflow('B');
        $w = PrototypeWorkspace::first();
        $store = app(RelationalWorkflowStore::class);
        $before = $store->read($w);
        $s = $before;
        $s['projects'][0]['status'] = 'Diajukan';
        $s['projects'][0]['workflowVersion'] = 2;
        $s['projects'][0]['approvals'] = [];
        $s['projects'][0]['approvalHistory'] = [];
        DB::transaction(fn () => $store->write($w, $s, $before));
        $this->asRole('PM Konstruksi');
        $request = ['command' => 'decideProject', 'args' => [$s['projects'][0]['id'], 'Setujui', 'Kembalikan'], 'revision' => 0, 'request_id' => (string) Str::uuid()];
        $this->postJson('/api/prototype/commands', $request)->assertOk()->assertHeader('Server-Timing');

        return $request;
    }

    private function url(array $r, array $changes = []): string
    {
        return '/api/prototype/state?'.http_build_query(array_replace(['request_id' => $r['request_id'], 'command' => $r['command'], 'document_id' => $r['args'][0], 'expected_revision' => $r['revision']], $changes));
    }

    public function test_exact_committed_decision_is_confirmed_once_without_writes_and_other_actor_or_target_cannot_confirm(): void
    {
        $r = $this->decision();
        $w = PrototypeWorkspace::first();
        $counts = fn () => [DB::table('approval_decisions')->count(), DB::table('command_receipts')->count(), DB::table('workflow_events')->count(), $w->fresh()->revision];
        $before = $counts();
        $this->getJson('/api/prototype/state')->assertOk()->assertJsonMissingPath('state.'.WorkflowCommandReceipt::KEY)->assertJsonMissingPath('confirmation');
        DB::enableQueryLog();
        DB::flushQueryLog();
        $this->getJson($this->url($r))->assertOk()->assertJsonPath('confirmation.documentId', $r['args'][0])->assertJsonPath('confirmation.command', 'decideProject')->assertJsonPath('confirmation.resultingRevision', 1)->assertJsonPath('confirmation.expectedRevision', 0)->assertJsonMissingPath('state.'.WorkflowCommandReceipt::KEY)->assertHeader('Cache-Control', 'max-age=0, no-store, private');
        $queries = DB::getQueryLog();
        DB::disableQueryLog();
        $this->assertCount(1, array_filter($queries, fn ($q) => str_contains($q['query'], 'from "command_receipts"')));
        $this->assertCount(0, array_filter($queries, fn ($q) => ! str_starts_with($q['query'], 'select')));
        $this->assertSame($before, $counts());
        foreach ([['document_id' => 'different-visible-or-hidden'], ['command' => 'submitProjectBundle'], ['expected_revision' => 1], ['request_id' => (string) Str::uuid()]] as $change) {
            $this->getJson($this->url($r, $change))->assertOk()->assertJsonPath('confirmation', null);
        }
        $this->asRole('Superadmin');
        $this->getJson($this->url($r))->assertOk()->assertJsonPath('confirmation', null);
        $this->asRole('PM Konstruksi');
        $this->postJson('/api/prototype/commands', $r)->assertOk()->assertJsonPath('replayed', true);
        $this->assertSame($before, $counts());
        $r['args'] = [$r['args'][0], 'Kembalikan', 'Setujui']; // Same string multiset must not be an idempotent replay.
        $this->postJson('/api/prototype/commands', $r)->assertConflict();
        $this->assertSame($before, $counts());
    }

    public function test_missing_proof_foreign_receipt_scope_change_and_late_rollback_are_never_confirmed(): void
    {
        $r = $this->decision();
        $w = PrototypeWorkspace::first();
        DB::table('command_receipts')->where('request_uuid', $r['request_id'])->update(['aggregate_id' => (string) Str::uuid()]);
        $this->getJson($this->url($r))->assertOk()->assertJsonPath('confirmation', null);
        DB::table('command_receipts')->where('request_uuid', $r['request_id'])->update(['aggregate_id' => $w->id]);
        $branch = DB::table('branches')->where('name', '!=', DB::table('branches')->where('id_branch', DB::table('project_plans')->where('source_id', $r['args'][0])->value('branch_id'))->value('name'))->value('id_branch');
        app(AccountAccess::class)->assign($this->accounts['PM Konstruksi'], 'PM_KONSTRUKSI', [$branch]);
        $this->getJson($this->url($r))->assertOk()->assertJsonPath('confirmation', null);
        $metadata = json_decode(DB::table('workflow_metadata')->value('metadata'), true);
        unset($metadata[WorkflowCommandReceipt::KEY]);
        DB::table('workflow_metadata')->update(['metadata' => json_encode($metadata)]);
        $this->asRole('Superadmin');
        $this->getJson($this->url($r))->assertOk()->assertJsonPath('confirmation', null);
        $this->asRole('Manager Konstruksi');
        $next = ['command' => 'decideProject', 'args' => [$r['args'][0], 'Setujui', ''], 'revision' => 1, 'request_id' => (string) Str::uuid()];
        DB::statement("CREATE TRIGGER no_receipt BEFORE INSERT ON command_receipts BEGIN SELECT RAISE(ABORT, 'synthetic receipt rollback'); END");
        $before = DB::table('workflow_metadata')->value('metadata');
        $this->postJson('/api/prototype/commands', $next)->assertServerError();
        $this->assertSame($before, DB::table('workflow_metadata')->value('metadata'));
        $this->assertSame(1, $w->fresh()->revision);
        $this->getJson($this->url($next))->assertOk()->assertJsonPath('confirmation', null);
    }

    public function test_response_failure_after_transaction_is_recovered_only_by_its_actual_receipt(): void
    {
        $r = $this->decision();
        $this->asRole('Manager Konstruksi');
        $service = new class extends PrototypeWorkspaceService
        {
            private bool $failNext = true;

            public function payload(PrototypeWorkspace $w, ?array $state = null, ?array $confirmation = null): array
            {
                if ($this->failNext) {
                    $this->failNext = false;
                    throw new \RuntimeException('Synthetic lost response after transaction');
                }

                return parent::payload($w, $state, $confirmation);
            }
        };
        $this->instance(PrototypeWorkspaceService::class, $service);
        $next = ['command' => 'decideProject', 'args' => [$r['args'][0], 'Setujui', ''], 'revision' => 1, 'request_id' => (string) Str::uuid()];
        $this->postJson('/api/prototype/commands', $next)->assertServerError();
        $this->assertSame(2, PrototypeWorkspace::first()->revision);
        $this->assertDatabaseCount('approval_decisions', 2);
        $this->getJson($this->url($next))->assertOk()->assertJsonPath('confirmation.requestId', $next['request_id'])->assertJsonPath('confirmation.resultingRevision', 2);
        $this->assertDatabaseCount('approval_decisions', 2);
        $this->assertDatabaseCount('command_receipts', 2);
    }

    public function test_response_projection_runs_after_owned_transaction_and_keeps_archive_unchanged(): void
    {
        $this->withoutVite();
        $s = $this->seedWorkflow('B');
        $w = PrototypeWorkspace::first();
        $store = app(RelationalWorkflowStore::class);
        $before = $store->read($w);
        $s = $before;
        $s['projects'][0]['status'] = 'Diajukan';
        $s['projects'][0]['workflowVersion'] = 2;
        $s['projects'][0]['approvals'] = [];
        $s['projects'][0]['approvalHistory'] = [];
        DB::transaction(fn () => $store->write($w, $s, $before));
        $this->asRole('PM Konstruksi');
        $base = DB::transactionLevel();
        $service = new class extends PrototypeWorkspaceService
        {
            public array $levels = [];

            public function payload(PrototypeWorkspace $w, ?array $state = null, ?array $confirmation = null): array
            {
                $this->levels[] = DB::transactionLevel();

                return parent::payload($w, $state, $confirmation);
            }
        };
        $w = PrototypeWorkspace::first();
        $archive = $w->getRawOriginal('state');
        $request = ['command' => 'decideProject', 'args' => [$s['projects'][0]['id'], 'Setujui', ''], 'revision' => 0, 'request_id' => (string) Str::uuid()];
        $result = $service->command($w, $request);
        $this->assertSame([$base], $service->levels);
        $this->assertSame(1, $result['revision']);
        $this->assertSame($archive, $w->fresh()->getRawOriginal('state'));
        $this->assertStringContainsString('commit;dur=', $service->timingHeader());
        $this->assertStringContainsString('response;dur=', $service->timingHeader());
    }
}
