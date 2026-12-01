<?php

namespace App\Services;

use Illuminate\Validation\ValidationException;

/** Read-only phase-local index. Create a new instance after any workflow mutation. */
final class VolumeLedgerSnapshot
{
    private array $roots = [];

    private array $projects = [];

    private array $deals = [];

    private array $rows = [];

    private array $orders = [];

    private array $accepted = [];

    private array $released = [];

    private array $cache = [];

    private bool $orphanRelease = false;

    private ?string $cachedRoot = null;

    public function __construct(array $state)
    {
        foreach ($state['projects'] as $p) {
            $this->projects[$p['rootId']][] = $p;
            foreach ($p['boq'] ?? [] as $r) {
                $this->roots[$p['id']][$r['id']] ??= $r;
            }
        }
        foreach ($state['deals'] as $d) {
            $this->deals[$d['projectId']][] = $d['id'];
            foreach ($d['rows'] ?? [] as $r) {
                $this->rows[$d['id']][$r['rowId']] ??= $r;
            }
        }
        foreach ($state['spks'] as $v) {
            if ($v['status'] === 'Sah') {
                $this->orders[$v['dealId']] ??= $v['id'];
            }
        }
        $terms = [];
        foreach ($state['terms'] as $t) {
            $terms[$t['id']] ??= $t;
            if ($t['status'] !== 'Disetujui') {
                continue;
            }
            foreach ($t['actuals'] ?? [] as $id => $q) {
                foreach (['m', 's'] as $c) {
                    $this->accepted[$t['spkId']][$id][$c] = ($this->accepted[$t['spkId']][$id][$c] ?? 0) + ($q[$c] ?? 0);
                }
            }
        }
        foreach ($state['bapps'] as $b) {
            $t = $terms[$b['termId']] ?? null;
            if (! $t) {
                $this->orphanRelease = true;

                continue;
            }
            foreach ($b['released'] ?? [] as $id => $q) {
                foreach (['m', 's'] as $c) {
                    $this->released[$t['spkId']][$id][$c] = ($this->released[$t['spkId']][$id][$c] ?? 0) + ($q[$c] ?? 0);
                }
            }
        }
    }

    public function ledger(string $root, string $id, string $c, ?string $exclude = null): array
    {
        $row = $this->roots[$root][$id] ?? null;
        if (! $row) {
            throw ValidationException::withMessages(['prototype' => ['Baris BOQ tidak ditemukan.']]);
        }
        $key = $exclude ?? '';
        // Call sites walk one root at a time; keep computed balances for that root only.
        if ($this->cachedRoot !== $root) {
            $this->cache = [];
            $this->cachedRoot = $root;
        }
        if (! isset($this->cache[$root][$key])) {
            $this->build($root, $key, $exclude);
        }
        [$reserved, $committed, $accepted] = $this->cache[$root][$key][$id][$c] ?? [0, 0, 0];
        $total = $row[$c] !== null ? $row['qty'] : 0;

        return ['total' => $total, 'available' => round($total - $reserved - $committed - $accepted, 3), 'reserved' => round($reserved, 3), 'committed' => round($committed, 3), 'accepted' => round($accepted, 3)];
    }

    private function build(string $root, string $key, ?string $exclude): void
    {
        $out = [];
        foreach ($this->projects[$root] ?? [] as $p) {
            $assigned = [];
            foreach ($this->deals[$p['id']] ?? [] as $deal) {
                if ($deal === $exclude) {
                    continue;
                }
                $spk = $this->orders[$deal] ?? null;
                foreach ($this->rows[$deal] ?? [] as $id => $r) {
                    if (! isset($this->roots[$root][$id])) {
                        continue;
                    }
                    foreach (['m', 's'] as $c) {
                        $q = $r[$c] ? $r[$c === 'm' ? 'qm' : 'qs'] : 0;
                        $assigned[$id][$c] = ($assigned[$id][$c] ?? 0) + $q;
                        $out[$id][$c] ??= [0, 0, 0];
                        if (! $spk) {
                            $out[$id][$c][0] += $q;

                            continue;
                        }
                        if ($this->orphanRelease) {
                            throw ValidationException::withMessages(['prototype' => ['Rekaman tidak ditemukan dalam workspace demo ini.']]);
                        }
                        $a = round($this->accepted[$spk][$id][$c] ?? 0, 3);
                        $out[$id][$c][2] += $a;
                        $out[$id][$c][1] += $q - $a - round($this->released[$spk][$id][$c] ?? 0, 3);
                    }
                }
            }
            if (empty($p['parentId'])) {
                continue;
            }
            foreach ($p['allocations'] ?? [] as $id => $q) {
                foreach (['m', 's'] as $c) {
                    $out[$id][$c] ??= [0, 0, 0];
                    $out[$id][$c][0] += max(0, ($q[$c] ?? 0) - ($assigned[$id][$c] ?? 0));
                }
            }
        }
        $this->cache[$root][$key] = $out;
    }

    public function capacity(array $p, string $id, string $c, ?string $exclude): float
    {
        if (empty($p['parentId'])) {
            return $this->ledger($p['rootId'], $id, $c, $exclude)['available'];
        }
        $used = 0;
        foreach ($this->deals[$p['id']] ?? [] as $deal) {
            if ($deal === $exclude) {
                continue;
            }
            $r = $this->rows[$deal][$id] ?? null;
            if ($r && $r[$c]) {
                $used += $r[$c === 'm' ? 'qm' : 'qs'];
            }
        }

        return round(($p['allocations'][$id][$c] ?? 0) - $used, 3);
    }
}
