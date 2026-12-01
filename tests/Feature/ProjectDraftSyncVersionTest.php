<?php

namespace Tests\Feature;

use App\Services\ProjectDraftSyncVersion;
use App\Services\PrototypeWorkspaceService;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ProjectDraftSyncVersionTest extends TestCase
{
    private function fixture(): array
    {
        $s = app(PrototypeWorkspaceService::class)->scenario('D');
        $s['role'] = 'Admin Konstruksi';
        $s['terms'] = $s['bapps'] = [];
        $s['projects'][0]['workflowVersion'] = 3;
        $s['projects'][0]['status'] = 'Draft';
        $s['projects'][0]['approvals'] = [];
        $s['projects'][0]['contractBundle'] = ['version' => 1, 'submissions' => []];
        $s['deals'][0]['status'] = 'Draft';
        $s['spks'][0]['status'] = 'Draft';

        return $s;
    }

    public function test_proof_is_read_only_actor_workspace_package_bound_and_list_order_sensitive(): void
    {
        $s = $this->fixture();
        $original = $s;
        DB::enableQueryLog();
        DB::flushQueryLog();
        $view = ProjectDraftSyncVersion::issue($s, 'workspace-one', 12, 'actor-one');
        $p = $view['projects'][0];
        $cmd = ['command' => 'saveProjectBundle', 'args' => [$p, false, true], 'revision' => 12];
        $this->assertTrue(ProjectDraftSyncVersion::matches($s, $cmd, 'workspace-one', 15, 'actor-one'));
        $this->assertFalse(ProjectDraftSyncVersion::matches($s, $cmd, 'workspace-two', 15, 'actor-one'));
        $this->assertFalse(ProjectDraftSyncVersion::matches($s, $cmd, 'workspace-one', 15, 'actor-two'));
        $this->assertFalse(ProjectDraftSyncVersion::matches($s, $cmd, 'workspace-one', 11, 'actor-one'));
        $moved = $s;
        $moved['projects'][0]['id'] = 'another-pp';
        $cmdOther = $cmd;
        $cmdOther['args'][0]['id'] = 'another-pp';
        $this->assertFalse(ProjectDraftSyncVersion::matches($moved, $cmdOther, 'workspace-one', 15, 'actor-one'));
        $changed = $s;
        $changed['spks'][0]['payeeVersion'] = 99;
        $this->assertFalse(ProjectDraftSyncVersion::matches($changed, $cmd, 'workspace-one', 15, 'actor-one'));
        $ordered = $s;
        $ordered['projects'][0] = array_reverse($ordered['projects'][0], true);
        $this->assertTrue(ProjectDraftSyncVersion::matches($ordered, $cmd, 'workspace-one', 15, 'actor-one'));
        $changed = $s;
        $changed['projects'][0]['boq'] = array_reverse($changed['projects'][0]['boq']);
        $this->assertFalse(ProjectDraftSyncVersion::matches($changed, $cmd, 'workspace-one', 15, 'actor-one'));
        $missing = $cmd;
        unset($missing['args'][0]['draftSyncBase']);
        $this->assertFalse(ProjectDraftSyncVersion::matches($s, $missing, 'workspace-one', 15, 'actor-one'));
        $this->assertSame($original, $s);
        $this->assertSame([], DB::getQueryLog());
        DB::disableQueryLog();
    }

    public function test_issue_does_not_grant_a_base_to_locked_ambiguous_downstream_or_non_admin_packages(): void
    {
        foreach (['head', 'sah', 'approval', 'duplicate', 'child', 'term', 'parent', 'role'] as $case) {
            $s = $this->fixture();
            $p = &$s['projects'][0];
            if ($case === 'head') {
                $p['headApprovalReopen'] = ['version' => 1];
            }
            if ($case === 'sah') {
                $p['status'] = 'Sah';
            }
            if ($case === 'approval') {
                $p['approvals'] = [['role' => 'PM Konstruksi']];
            }
            if ($case === 'duplicate') {
                $s['deals'][] = array_replace($s['deals'][0], ['id' => 'duplicate-deal']);
            }
            if ($case === 'child') {
                $s['projects'][] = array_replace($p, ['id' => 'child', 'parentId' => $p['id']]);
            }
            if ($case === 'parent') {
                $p['parentId'] = 'parent';
            }
            if ($case === 'term') {
                $s['terms'][] = ['spkId' => $s['spks'][0]['id']];
            }
            if ($case === 'role') {
                $s['role'] = 'Finance';
            }
            unset($p);
            $view = ProjectDraftSyncVersion::issue($s, 'w', 1, 'a');
            $this->assertArrayNotHasKey('draftSyncBase', $view['projects'][0], $case);
        }
    }

    public function test_many_visible_packages_are_signed_in_one_loaded_graph_pass_without_queries(): void
    {
        $seed = $this->fixture();
        $state = $seed;
        $state['projects'] = $state['deals'] = $state['spks'] = [];
        $rows = [];
        for ($j = 0; $j < 500; $j++) {
            $rows[] = array_replace($seed['projects'][0]['boq'][0], ['id' => 'row-'.$j]);
        }
        for ($i = 0; $i < 100; $i++) {
            $p = $seed['projects'][0];
            $p['id'] = $p['rootId'] = 'proof-pp-'.$i;
            $p['boq'] = $rows;
            $d = $seed['deals'][0];
            $d['id'] = 'proof-deal-'.$i;
            $d['projectId'] = $p['id'];
            $v = $seed['spks'][0];
            $v['id'] = 'proof-spk-'.$i;
            $v['dealId'] = $d['id'];
            $state['projects'][] = $p;
            $state['deals'][] = $d;
            $state['spks'][] = $v;
        }
        DB::enableQueryLog();
        DB::flushQueryLog();
        $start = hrtime(true);
        $view = ProjectDraftSyncVersion::issue($state, 'workspace', 100, 'actor');
        $ms = (hrtime(true) - $start) / 1e6;
        $this->assertCount(100, array_filter($view['projects'], fn ($p) => isset($p['draftSyncBase'])));
        $this->assertArrayNotHasKey('draftSyncBase', $state['projects'][0]);
        $this->assertSame([], DB::getQueryLog());
        DB::disableQueryLog();
        fwrite(STDERR, "\nSync baseline100PPx500BOQ: ".round($ms, 3)." ms; zero SQL.\n");
    }
}
