<?php

namespace App\Services;

use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Explicit draft-only synchronization; no queries, private reads or historical repair. */
class ProjectDraftSync
{
    public const REQUIRED = 'Draf BA KH/SPK belum mengikuti PP terbaru. Buka Edit PP lalu pilih Sync Draf BA KH.';

    public static function alignVolumes(array $p, ?array $old, array $rows): array
    {
        if (! $old || ! empty($old['parentId']) || ! isset($p['planBudget'], $old['planBudget'])) {
            return $p;
        }
        $owners = array_column($rows, null, 'id');
        $prior = array_column($old['boq'], null, 'id');
        $plans = array_column($old['planBudget']['mandor'], null, 'rowId');
        foreach ($p['planBudget']['mandor'] as &$r) {
            $source = $owners[$r['rowId']] ?? null;
            $before = $prior[$r['rowId']] ?? null;
            $plan = $plans[$r['rowId']] ?? null;
            if (! $source || ! $before || ! $plan) {
                continue;
            }
            foreach (['m' => 'qtyM', 's' => 'qtyS'] as $c => $field) {
                if ($before[$c] !== null && $source[$c] !== null && isset($plan[$field],$r[$field]) && $r[$field] == $plan[$field] && $plan[$field] == $before['qty']) {
                    $r[$field] = $source['qty'];
                }
            }
        }
        unset($r);

        return $p;
    }

    public static function source(array $state, array $p): array
    {
        $root = empty($p['parentId']) ? $p : collect($state['projects'])->firstWhere('id', $p['rootId']);
        $boq = [];
        foreach ($root['boq'] ?? [] as $r) {
            if (! empty($p['parentId']) && ! isset($p['allocations'][$r['id']])) {
                continue;
            }
            $boq[] = ['id' => $r['id'], 'khsId' => $r['khsId'], 'qty' => empty($p['parentId']) ? $r['qty'] : max($p['allocations'][$r['id']]['m'] ?? 0, $p['allocations'][$r['id']]['s'] ?? 0), 'm' => $r['m'], 's' => $r['s']];
        }
        $value = BakhSchedule::period($p);
        $period = $value ? ['start' => $value['start'], 'end' => $value['end']] : null;
        $mandor = array_map(fn ($r) => ['rowId' => $r['rowId'], 'qtyM' => $r['qtyM'], 'qtyS' => $r['qtyS'], 'priceM' => $r['priceM'], 'priceS' => $r['priceS']], $p['planBudget']['mandor'] ?? []);

        return ['boq' => $boq, 'mandor' => $mandor, 'period' => $period, 'name' => $p['name'], 'branch' => $p['branch'], 'unit' => $p['unit'], 'date' => $p['date'], 'head' => $p['approverUserIds'][$p['unit'] === 'Operation' ? 'General Manager Operation' : 'Head of PMO'] ?? ''];
    }

    public static function guard(array $state, array $p): array
    {
        if (! PrototypeDomain::usesContractBundle($p) || ! in_array($p['status'], ['Draft', 'Dikembalikan', 'Ditolak'], true) || ! empty($p['approvals']) || ! empty($p['headApprovalReopen'])) {
            self::fail('Paket PP harus berupa draf/revisi yang boleh diedit tanpa approval aktif atau koreksi khusus.');
        }
        $deals = array_values(array_filter($state['deals'], fn ($d) => $d['projectId'] === $p['id']));
        $ids = array_fill_keys(array_column($deals, 'id'), true);
        $spks = array_values(array_filter($state['spks'], fn ($v) => isset($ids[$v['dealId']])));
        if (count($deals) !== 1 || count($spks) > 1) {
            self::fail('Sinkronisasi memerlukan satu draf BA KH dan maksimal satu draf SPK pada PP yang tepat. Periksa daftar dokumen terkait.');
        }
        foreach ([...$deals, ...$spks] as $d) {
            if ($d['status'] !== 'Draft') {
                self::fail('BA KH dan SPK Terbit/Sah tetap terkunci; sinkronisasi hanya untuk dokumen Draft.');
            }
        }
        $orders = array_fill_keys(array_column($spks, 'id'), true);
        foreach ($state['terms'] as $t) {
            if (isset($orders[$t['spkId']]) && $t['status'] !== 'Cancel') {
                self::fail('Paket sudah mempunyai BA RP/pembayaran; sinkronisasi draf ditahan.');
            }
        }
        foreach ($state['projects'] as $v) {
            if (($v['parentId'] ?? null) === $p['id']) {
                self::fail('Paket sudah mempunyai PP lanjutan; sinkronisasi draf ditahan.');
            }
        }

        return [$deals[0], $spks];
    }

    public static function remember(array $state, ?array $old, array $p): array
    {
        if (! $old || ! isset($p['contractBundle']) || self::source($state, $old) == self::source($state, $p)) {
            return $p;
        }
        foreach ($state['deals'] as $d) {
            if ($d['projectId'] === $p['id'] && $d['status'] === 'Draft' && ! isset($p['contractBundle']['draftSources'][$d['id']])) {
                $p['contractBundle']['draftSources'][$d['id']] = self::source($state, $old);
            }
        }

        return $p;
    }

    public static function apply(array $state, array $old, array $p): array
    {
        [$d, $spks] = self::guard($state, $old);
        $source = self::source($state, $p);
        $baseline = $old['contractBundle']['draftSources'][$d['id']] ?? self::source($state, $old);
        $prior = array_column($baseline['boq'], null, 'id');
        $plan = array_column($source['mandor'], null, 'rowId');
        $oldPlan = array_column($baseline['mandor'], null, 'rowId');
        $previous = array_column($d['rows'], null, 'rowId');
        $catalog = array_column($state['khs'], null, 'id');
        $rows = $review = [];
        foreach ($source['boq'] as $row) {
            $oldRow = $previous[$row['id']] ?? null;
            $r = $oldRow ?? ['rowId' => $row['id'], 'm' => false, 's' => false, 'qm' => 0, 'qs' => 0, 'pm' => 0, 'ps' => 0, 'sphM' => 0, 'sphS' => 0, 'offerM' => 0, 'offerS' => 0, 'capM' => $row['m'], 'capS' => $row['s']];
            $r['capM'] = $row['m'];
            $r['capS'] = $row['s'];
            $code = $catalog[$row['khsId']]['code'] ?? $row['khsId'];
            foreach (['m', 's'] as $c) {
                [$q, $price, $sph, $offer, $quantity, $planPrice] = $c === 'm' ? ['qm', 'pm', 'sphM', 'offerM', 'qtyM', 'priceM'] : ['qs', 'ps', 'sphS', 'offerS', 'qtyS', 'priceS'];
                $limit = max(0, min($row['qty'], $plan[$row['id']][$quantity] ?? $row['qty']));
                $oldLimit = $oldPlan[$row['id']][$quantity] ?? $prior[$row['id']]['qty'] ?? $limit;
                $ceiling = max(0, min($row[$c] ?? 0, $plan[$row['id']][$planPrice] ?? $row[$c] ?? 0));
                if (! $oldRow && ! isset($prior[$row['id']]) && isset($plan[$row['id']]) && $plan[$row['id']][$quantity] > 0 && $row[$c] !== null) {
                    $r[$c] = true;
                    $r[$q] = $limit;
                    $r[$price] = $r[$sph] = $r[$offer] = $ceiling;
                }
                if ($row[$c] === null || $limit == 0) {
                    $r[$c] = false;
                    $r[$q] = 0;
                } elseif ($r[$c]) {
                    $oldQty = $r[$q];
                    $r[$q] = $oldQty == $oldLimit ? $limit : min($oldQty, $limit);
                    if ($oldQty > $limit && $oldQty != $oldLimit) {
                        $review[] = $code.' · volume '.($c === 'm' ? 'Material' : 'Jasa').' dibatasi '.$limit.'; periksa kembali.';
                    }
                }
                foreach ([$price, $sph] as $field) {
                    if ($r[$c] && $r[$field] > $ceiling) {
                        $r[$field] = $ceiling;
                        $review[] = $code.' · '.$field.' disesuaikan ke batas baru; periksa kembali.';
                    }
                }
            }
            $rows[] = $r;
        }
        if (! $source['period']) {
            self::fail('Lengkapi jadwal pekerjaan PP sebelum sinkronisasi draf.');
        }
        $oldDeal = $d;
        $d['rows'] = $rows;
        $d['start'] = $source['period']['start'];
        $d['end'] = $source['period']['end'];
        foreach ($state['projects'] as &$record) {
            if ($record['id'] === $p['id']) {
                $record = $p;
            }
        }
        unset($record);
        $d = BakhSigner::sync($state, $d);
        foreach ($state['deals'] as &$record) {
            if ($record['id'] === $d['id']) {
                $record = $d;
            }
        }
        unset($record);
        $orderIds = array_fill_keys(array_column($spks, 'id'), true);
        foreach ($state['spks'] as &$v) {
            if (! isset($orderIds[$v['id']])) {
                continue;
            }
            $v['start'] = $v['start'] === $oldDeal['start'] || $v['start'] < $d['start'] ? $d['start'] : $v['start'];
            $v['end'] = $v['end'] === $oldDeal['end'] || $v['end'] > $d['end'] ? $d['end'] : $v['end'];
            if ($v['start'] > $v['end']) {
                self::fail('Periode SPK tidak sesuai jadwal baru. Periksa tanggal pada SPK.');
            }
            $v = SpkSigner::sync($state, $v);
        }
        unset($v);
        $p['contractBundle'] = $old['contractBundle'];
        $p['contractBundle']['draftSources'][$d['id']] = $source;
        $p['contractBundle']['draftReview'][$d['id']] = $review;
        $beforeRows = array_column($oldDeal['rows'], null, 'rowId');
        $afterRows = array_column($d['rows'], null, 'rowId');
        $changes = [];
        foreach (array_unique([...array_keys($beforeRows), ...array_keys($afterRows)]) as $id) {
            if (($beforeRows[$id] ?? null) != ($afterRows[$id] ?? null)) {
                $changes[] = ['rowId' => $id, 'before' => $beforeRows[$id] ?? null, 'after' => $afterRows[$id] ?? null];
            }
        }
        $p['contractBundle']['draftSync'] = ['id' => (string) Str::uuid(), 'at' => now()->toISOString(), 'actorUserId' => $state['actorUserId'], 'dealId' => $d['id'], 'changes' => $changes, 'period' => ['before' => ['start' => $oldDeal['start'], 'end' => $oldDeal['end']], 'after' => ['start' => $d['start'], 'end' => $d['end']]]];
        foreach ($state['projects'] as &$record) {
            if ($record['id'] === $p['id']) {
                $record = $p;
            }
        }

        return [$state, $p];
    }

    public static function pending(array $state, array $p): bool
    {
        if (empty($p['contractBundle']['draftSources'])) {
            return false;
        }
        $source = self::source($state, $p);
        foreach ($state['deals'] as $d) {
            $saved = $p['contractBundle']['draftSources'][$d['id']] ?? null;
            if ($d['projectId'] === $p['id'] && $saved && $saved != $source) {
                return true;
            }
        }

        return false;
    }

    private static function fail(string $message): never
    {
        throw ValidationException::withMessages(['boq' => $message]);
    }
}
