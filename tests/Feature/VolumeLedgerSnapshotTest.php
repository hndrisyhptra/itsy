<?php

namespace Tests\Feature;

use App\Services\PrototypeDomain;
use App\Services\PrototypeWorkspaceService;
use App\Services\VolumeLedgerSnapshot;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class VolumeLedgerSnapshotTest extends TestCase
{
    public function test_phase_local_index_matches_existing_ledger_including_continuations_release_and_historical_precision(): void
    {
        foreach (PrototypeWorkspaceService::SCENARIOS as $scenario) {
            $state = app(PrototypeWorkspaceService::class)->scenario($scenario);
            $p = $state['projects'][0];
            $row = $p['boq'][0] ?? null;
            if ($row) {
                $child = $p;
                $child['id'] = 'child-volume';
                $child['parentId'] = $p['id'];
                $child['boq'] = [];
                $child['allocations'] = [$row['id'] => ['m' => 3.125, 's' => 4.625]];
                $state['projects'][] = $child;
                $template = $state['deals'][0] ?? app(PrototypeWorkspaceService::class)->scenario('C')['deals'][0];
                $template['id'] = 'child-deal';
                $template['projectId'] = $child['id'];
                $template['rows'] = [['rowId' => $row['id'], 'm' => true, 's' => true, 'qm' => 1.125, 'qs' => 2.625]];
                $state['deals'][] = $template;
            }
            $domain = (new PrototypeDomain)->load($state);
            $indexed = new VolumeLedgerSnapshot($state);
            $before = json_encode($state);
            $queries = 0;
            DB::listen(function () use (&$queries) {
                $queries++;
            });
            $capacity = new \ReflectionMethod(PrototypeDomain::class, 'capacity');
            foreach ($state['projects'] as $root) {
                if (! empty($root['parentId'])) {
                    continue;
                }
                foreach ($root['boq'] as $r) {
                    foreach (['m', 's'] as $c) {
                        foreach ([null, ...array_column($state['deals'], 'id')] as $exclude) {
                            $this->assertSame($domain->ledger($root['id'], $r['id'], $c, $exclude), $indexed->ledger($root['id'], $r['id'], $c, $exclude), $scenario.' '.$r['id'].' '.$c);
                        }
                    }
                }
            }
            if ($row) {
                foreach (['m', 's'] as $c) {
                    foreach ([null, 'child-deal'] as $exclude) {
                        $this->assertSame($capacity->invoke($domain, $child, $row['id'], $c, $exclude), $indexed->capacity($child, $row['id'], $c, $exclude));
                    }
                }
            }
            $this->assertSame($before, json_encode($state));
            $this->assertSame(0, $queries);
        }
    }

    public function test_snapshot_is_not_reused_after_a_mutation_and_accepted_release_rounding_is_per_spk(): void
    {
        $state = app(PrototypeWorkspaceService::class)->scenario('D');
        $p = $state['projects'][0];
        $r = $p['boq'][0];
        $v = $state['spks'][0];
        $state['spks'][0]['status'] = 'Sah';
        $term = app(PrototypeWorkspaceService::class)->scenario('E')['terms'][0];
        $term['spkId'] = $v['id'];
        $term['status'] = 'Disetujui';
        $term['actuals'] = [$r['id'] => ['m' => .11145, 's' => .22245]];
        $state['terms'] = [$term, array_replace($term, ['id' => 'second-term'])];
        $state['bapps'] = [['id' => 'release-1', 'termId' => $term['id'], 'released' => [$r['id'] => ['m' => .11145, 's' => .22245]]], ['id' => 'release-2', 'termId' => $term['id'], 'released' => [$r['id'] => ['m' => .11145, 's' => .22245]]]];
        $old = new VolumeLedgerSnapshot($state);
        $expected = (new PrototypeDomain)->load($state)->ledger($p['id'], $r['id'], 's');
        $this->assertSame($expected, $old->ledger($p['id'], $r['id'], 's'));
        $state['projects'][0]['boq'][0]['qty'] += 10;
        $this->assertSame($expected, $old->ledger($p['id'], $r['id'], 's'));
        $this->assertSame((new PrototypeDomain)->load($state)->ledger($p['id'], $r['id'], 's'), (new VolumeLedgerSnapshot($state))->ledger($p['id'], $r['id'], 's'));
    }

    public function test_large_fixture_reports_equivalent_calculation_cost_without_sql(): void
    {
        $seed = app(PrototypeWorkspaceService::class)->scenario('D');
        $state = $seed;
        $state['projects'] = $state['deals'] = $state['spks'] = $state['terms'] = $state['bapps'] = [];
        for ($i = 0; $i < 20; $i++) {
            $p = $seed['projects'][0];
            $p['id'] = $p['rootId'] = 'root-'.$i;
            $p['boq'] = [];
            $d = $seed['deals'][0];
            $d['id'] = 'deal-'.$i;
            $d['projectId'] = $p['id'];
            $d['rows'] = [];
            for ($j = 0; $j < 200; $j++) {
                $r = $seed['projects'][0]['boq'][0];
                $r['id'] = 'row-'.$j;
                $r['qty'] = 10;
                $r['m'] = $r['s'] = 100;
                $p['boq'][] = $r;
                $d['rows'][] = ['rowId' => $r['id'], 'm' => true, 's' => true, 'qm' => 5, 'qs' => 5];
            }
            $state['projects'][] = $p;
            $state['deals'][] = $d;
        }
        $domain = (new PrototypeDomain)->load($state);
        $start = hrtime(true);
        $expected = [];
        foreach ($state['projects'] as $p) {
            foreach ($p['boq'] as $r) {
                foreach (['m', 's'] as $c) {
                    $expected[] = $domain->ledger($p['id'], $r['id'], $c);
                }
            }
        }
        $oldMs = (hrtime(true) - $start) / 1e6;
        $start = hrtime(true);
        $index = new VolumeLedgerSnapshot($state);
        $actual = [];
        foreach ($state['projects'] as $p) {
            foreach ($p['boq'] as $r) {
                foreach (['m', 's'] as $c) {
                    $actual[] = $index->ledger($p['id'], $r['id'], $c);
                }
            }
        }
        $newMs = (hrtime(true) - $start) / 1e6;
        $this->assertSame($expected, $actual);
        foreach ([$state['projects'][0], $state['projects'][19], $state['projects'][0]] as $p) {
            $this->assertSame($domain->ledger($p['id'], 'row-0', 'm'), $index->ledger($p['id'], 'row-0', 'm'));
        }
        fwrite(STDERR, "\nVolume index20rootsx200rows/8000balances: ".round($oldMs, 3).' -> '.round($newMs, 3)." ms; identical.\n");
    }
}
