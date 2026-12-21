<?php

namespace App\Services;

use App\Support\WholeRupiah;
use App\Support\WholeVolume;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Server authority for the demo workflow. The React calculations are UX previews. */
class PrototypeDomain
{
    use ApprovalResetWorkflow;
    use BappWorkflow;
    use FinancePaymentWorkflow;
    use PartialPaymentWorkflow;
    use ProjectContractBundle;
    use PrototypeTermWorkEvidence;
    use PrototypeWorkflowV2;
    use SettlementApprovalWorkflow;

    public const ROLES = ['Admin Konstruksi', 'PM Konstruksi', 'Manager Konstruksi', 'Admin Area', 'Mgr Deployment', 'Mgr Bussiness Support', 'Mgr Project Support', 'Head of PMO', 'Mgr Finance & Settlement', 'Finance', 'Superadmin', 'Admin Operation', 'Admin Operation Area', 'Officer 1 Operation', 'Officer 2 Operation', 'Officer 3 Operation', 'Manager Branch Operation', 'General Manager Operation', 'Officer 1 SS', 'Manager SS'];

    private array $state;

    public function execute(array $state, string $command, array $args, ?string $resultId = null): array
    {
        $this->state = $state;
        ProjectHeadReopen::assertCommandAllowed($state, $command, $args);
        ProjectCancellation::assertCommandAllowed($state, $command, $args);
        PaymentCancellation::archiveGuard($state, $command, $args);
        $result = match ($command) {
            'saveProject' => ($state['schema'] ?? 1) >= 2 ? $this->saveProjectV2($this->object($args[0] ?? null), (bool) ($args[1] ?? false)) : $this->saveProject($this->object($args[0] ?? null), (bool) ($args[1] ?? false)),
            'saveProjectBundle' => $this->saveProjectBundle($this->object($args[0] ?? null), (bool) ($args[1] ?? false), ($args[2] ?? false) === true),
            'submitProjectBundle' => $this->submitProjectBundle($args[0] ?? '', $args[1] ?? null, $args[2] ?? null),
            'cancelProject' => $this->cancelProject($args[0] ?? '', $this->object($args[1] ?? null), $args[2] ?? '', $args[3] ?? []),
            'cancelPayment' => $this->cancelPayment($args[0] ?? '', $this->object($args[1] ?? null), $args[2] ?? '', $args[3] ?? []),
            'resetProjectApproval' => $this->resetApproval($args[0] ?? '', $this->object($args[1] ?? null), $args[2] ?? '', true, $args[3] ?? []),
            'resetPaymentApproval' => $this->resetApproval($args[0] ?? '', $this->object($args[1] ?? null), $args[2] ?? '', false, $args[3] ?? []),
            'decideProject' => $this->decideProject($args[0] ?? '', $args[1] ?? '', $args[2] ?? ''),
            'assignProjectApprovers' => $this->assignProjectApprovers($args[0] ?? '', $args[1] ?? '', $args[2] ?? ''),
            'assignPaymentApprovers' => $this->assignPaymentApprovers($args[0] ?? '', $this->object($args[1] ?? null)),
            'adoptApprovalOrder' => $this->adoptApprovalOrder($args[0] ?? '', $args[1] ?? '', $args[2] ?? ''),
            'setNumberFormat' => $this->setNumberFormat($args[0] ?? ''),
            'saveEvpSignatory' => $this->saveEvpSignatory($this->object($args[0] ?? null)),
            'selectActor' => $this->selectActor($args[0] ?? ''),
            '_attachTermScan' => $this->attachTermScan($args[0] ?? '', $this->object($args[1] ?? null)),
            'saveBaEvidence' => $this->saveBaEvidence($args[0] ?? '', $this->object($args[1] ?? null)),
            'saveReceipt' => $this->saveReceipt($args[0] ?? '', $this->object($args[1] ?? null)),
            'saveIfProject' => $this->saveIfProject($args[0] ?? '', $this->object($args[1] ?? null)),
            'saveIfProjectDetail' => $this->saveIfProjectDetail($args[0] ?? '', $this->object($args[1] ?? null)),
            'saveReceiptEvidence' => $this->saveReceiptEvidence($args[0] ?? '', $this->object($args[1] ?? null)),
            '_attachBaEvidenceFile' => $this->attachTermWorkEvidence($args[0] ?? '', $this->object($args[1] ?? null), true),
            'removeBaEvidenceFile' => $this->removeTermWorkEvidence($args[0] ?? '', $args[1] ?? '', true),
            '_attachTermWorkEvidence' => $this->attachTermWorkEvidence($args[0] ?? '', $this->object($args[1] ?? null)),
            'removeTermWorkEvidence' => $this->removeTermWorkEvidence($args[0] ?? '', $args[1] ?? ''),
            'verifyTermScan' => $this->verifyTermScan($args[0] ?? '', $args[1] ?? '', $args[2] ?? ''),
            'importDemo' => $this->importDemo($args[0] ?? ''),
            'reviewBoq' => $this->reviewBoq($args[0] ?? '', $args[1] ?? '', $args[2] ?? ''),
            'finalizeBoq' => $this->finalizeBoq($args[0] ?? ''),
            'saveDeal' => $this->saveDeal($this->object($args[0] ?? null), $args[1] ?? 'save'),
            'saveSpkFinance' => $this->saveSpkFinance($this->object($args[0] ?? null), $args[1] ?? 'save'),
            '_recordPayeeFile' => $this->recordPayeeFile($args[0] ?? ''),
            '_selectMasterMandor' => $this->selectMasterMandor($args[0] ?? '', $this->object($args[1] ?? null)),
            '_setPayeeVersion' => $this->setPayeeVersion($args[0] ?? '', (int) ($args[1] ?? 0)),
            '_issueKasbon' => $this->issueKasbonSummary($args[0] ?? '', $this->object($args[1] ?? null)),
            '_attachTransferProof' => $this->attachTransferProof($args[0] ?? '', $this->object($args[1] ?? null)),
            'adoptFinancePayment' => $this->adoptFinancePayment($args[0] ?? ''),
            'submitFinanceTerm' => $this->submitFinanceTerm($this->object($args[0] ?? null)),
            'decideFinancePayment' => $this->decideFinancePayment($args[0] ?? '', $args[1] ?? '', $args[2] ?? '', $args[3] ?? null),
            'saveSpk' => $this->saveSpk($this->object($args[0] ?? null), $args[1] ?? 'save'),
            '_submitSettlementKasbon' => $this->submitSettlementKasbon($args[0] ?? '', $this->object($args[1] ?? null)),
            'createSettlementTerm' => $this->createSettlementTerm($args[0] ?? '', $resultId),
            'createTerm' => $this->createTerm($args[0] ?? '', $resultId),
            'saveBarm', 'saveBappm' => $this->saveMaterialDocument($args[0] ?? '', $this->object($args[1] ?? null), $command === 'saveBappm' ? 'bappm' : 'barm'),
            'saveTerm' => $this->saveTerm($this->object($args[0] ?? null), (bool) ($args[1] ?? false)),
            'decide' => $this->decide($args[0] ?? '', $args[1] ?? '', $args[2] ?? ''),
            'requestPartialPayment' => $this->requestPartialPayment($args[0] ?? ''),
            'verifyPartialPayment' => $this->verifyPartialPayment($args[0] ?? '', $args[1] ?? '', $args[2] ?? ''),
            'payPartialPayment' => $this->payPartialPayment($args[0] ?? '', $args[1] ?? ''),
            'settleFinancePayment' => $this->settleFinancePayment($args[0] ?? '', $args[1] ?? ''),
            'routeLegacyFinance' => $this->routeLegacyFinance($this->object($args[0] ?? null), $args[1] ?? ''),
            'decideLegacySettlementReview' => $this->decideLegacySettlementReview($args[0] ?? '', $args[1] ?? '', $args[2] ?? '', $args[3] ?? ''),
            'setKasbonPrintSigner' => $this->setKasbonPrintSigner($args[0] ?? '', $args[1] ?? '', $args[2] ?? ''),
            'updatePaymentApm' => $this->updatePaymentApm($args[0] ?? '', $args[1] ?? ''),
            'recordApm' => $this->recordApm($args[0] ?? '', $args[1] ?? '', (bool) ($args[2] ?? true)),
            'recordPayment' => $this->recordPayment($args[0] ?? '', $args[1] ?? 0, $args[2] ?? ''),
            'attestBarp' => $this->attestBarp($this->object($args[0] ?? null)),
            'prepareBapp' => $this->prepareBapp($args[0] ?? '', $resultId),
            'attestBapp' => $this->attestBapp($args[0] ?? '', $args[1] ?? '', $args[3] ?? null),
            'releaseVolume' => $this->releaseVolume($args[0] ?? '', $this->object($args[1] ?? null)),
            'createContinuation' => $this->createContinuation($args[0] ?? '', $args[1] ?? '', $this->object($args[2] ?? null), $args[3] ?? '', $resultId),
            'updateKhs' => $this->updateKhs($this->object($args[0] ?? null), (bool) ($args[1] ?? false)),
            'saveUser' => $this->saveUser($this->object($args[0] ?? null), (bool) ($args[1] ?? false)),
            'saveProfile' => $this->saveProfile($args[0] ?? '', $args[1] ?? ''),
            'role' => $this->changeRole($args[0] ?? ''),
            default => $this->fail('Perintah prototipe tidak dikenal.'),
        };
        $this->assertLedger();
        $this->state['lastSaved'] = now()->toISOString();

        return ['state' => $this->state, 'result' => $result];
    }

    private function cancelProject(string $id, array $expected, string $reason, array $context): null
    {
        $p = ProjectCancellation::apply($this->state, $this->record('projects', $id), $expected, $reason, $context);
        $this->put('projects', $p);
        $this->log('Paket PP Cancel', $p['no'].' · '.$this->state['role'].' · '.$p['cancellation']['reason'], '/project-plan/'.$id);

        return null;
    }

    private function cancelPayment(string $id, array $expected, string $reason, array $context): null
    {
        $actor = $this->existing('users', $this->state['actorUserId'] ?? '');
        abort_unless(($actor['active'] ?? false) && $actor['role'] === $this->state['role']
            && in_array($actor['role'], PaymentCancellation::ROLES, true), 403, 'Cancel Pembayaran hanya tersedia bagi Superadmin dan Admin Area.');
        $term = $this->record('terms', $id);
        $plan = PaymentCancellation::plan($this->state, $term);
        $p = $plan['project'];
        abort_unless(in_array($p['branch'], $actor['branches'], true) && WorkUnitAccess::permits($actor + ['code' => array_search($actor['role'], AccountAccess::ROLES, true)], $p), 403);
        PaymentCancellation::assertExpected($plan, $expected, $reason);

        $term['cancellation'] = [
            'version' => 1, 'previousStatus' => $term['status'], 'actorUserId' => $actor['id'],
            'actorName' => $actor['name'], 'role' => $actor['role'], 'at' => now()->toISOString(),
            'reason' => trim($reason), 'projectId' => $p['id'], 'amount' => $this->termTotal($term),
            'sourceCycleNo' => count(ProjectHeadReopen::cycles($term, false)),
        ] + array_intersect_key($context, array_flip(['requestId', 'payloadHash']));
        $term['status'] = 'Cancel';
        $this->put('terms', $term);

        $p['paymentReturns'][] = ['termId' => $id, 'historyOffset' => count($p['approvalHistory'] ?? []), 'at' => $term['cancellation']['at']];
        $p['status'] = 'Dikembalikan';
        $p['approvals'] = [];
        unset($p['draftSaveReceipt']);
        $this->put('projects', $p);
        if (self::usesContractBundle($p)) {
            foreach (['deals', 'spks'] as $kind) {
                foreach ($plan[$kind] as $document) {
                    $document['status'] = 'Draft';
                    unset($document['approvedWithProject']);
                    $this->put($kind, $document);
                }
            }
        }
        $this->log('Pembayaran Cancel · PP dikembalikan', $p['no'].' · '.$term['cancellation']['reason'], '/project-plan/'.$p['id']);

        return null;
    }

    private function fail(string $message): never
    {
        throw ValidationException::withMessages(['prototype' => [$message]]);
    }

    private function object(mixed $value): array
    {
        if (! is_array($value)) {
            $this->fail('Format data tidak valid.');
        }

        return $value;
    }

    private function admin(): void
    {
        abort_unless(in_array($this->state['role'], ['Admin Konstruksi', 'Admin Operation', 'Superadmin'], true), 403, 'Tindakan hanya tersedia bagi Admin Konstruksi/Superadmin.');
    }

    private function finance(): void
    {
        abort_unless($this->state['role'] === 'Finance', 403, 'Tindakan hanya tersedia bagi Finance.');
    }

    private function index(string $collection, string $id): int
    {
        foreach ($this->state[$collection] as $i => $row) {
            if ($row['id'] === $id) {
                return $i;
            }
        }
        $this->fail('Rekaman tidak ditemukan dalam workspace demo ini.');
    }

    public function record(string $collection, string $id): array
    {
        return $this->state[$collection][$this->index($collection, $id)];
    }

    private function existing(string $collection, string $id): ?array
    {
        foreach ($this->state[$collection] as $row) {
            if ($row['id'] === $id) {
                return $row;
            }
        }

        return null;
    }

    private function put(string $collection, array $row): void
    {
        $this->id($row['id'] ?? '');
        foreach ($this->state[$collection] as $i => $v) {
            if ($v['id'] === $row['id']) {
                $this->state[$collection][$i] = $row;

                return;
            }
        }
        $this->state[$collection][] = $row;
    }

    private function id(string $id): string
    {
        if (! preg_match('/^[a-zA-Z0-9-]{3,100}$/D', $id)) {
            $this->fail('ID rekaman tidak valid.');
        }

        return $id;
    }

    private function text(mixed $v, int $max = 50000): string
    {
        if (! is_string($v) || mb_strlen($v) > $max) {
            $this->fail('Teks tidak valid atau terlalu panjang.');
        }

        return trim($v);
    }

    private function required(array $input, array $keys): void
    {
        foreach ($keys as $key) {
            if ($this->text($input[$key] ?? '') === '') {
                $this->fail('Lengkapi kolom wajib: '.$key.'.');
            }
        }
    }

    private function number(mixed $v, bool $volume = false): float
    {
        if ((! is_int($v) && ! is_float($v)) || ! is_finite((float) $v) || $v < 0 || $v > 1000000000000) {
            $this->fail('Angka harus nonnegatif, terbatas dan valid.');
        }
        if ($volume && (abs($v * 1000 - round($v * 1000)) > 0.000001 || $v > 1000000000)) {
            $this->fail('Volume maksimal tiga angka desimal dan tidak melebihi batas.');
        }

        return (float) $v;
    }

    private function date(mixed $value): string
    {
        $value = $this->text($value, 10);
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $value);
        if (! $date || $date->format('Y-m-d') !== $value) {
            $this->fail('Tanggal harus valid dalam format YYYY-MM-DD.');
        }

        return $value;
    }

    private function enum(mixed $value, array $values): string
    {
        if (! in_array($value, $values, true)) {
            $this->fail('Pilihan status/tindakan tidak valid.');
        }

        return $value;
    }

    private function log(string $title, string $detail, string $route): void
    {
        array_unshift($this->state['events'], ['id' => 'evt-'.Str::uuid(), 'title' => $title, 'detail' => $detail, 'route' => $route, 'actor' => $this->state['role'], 'at' => now()->toISOString()]);
    }

    private function roundAmount(string $value, array $document = []): float
    {
        return WholeRupiah::amount($value, $document);
    }

    private function product(float|int $qty, float|int $price): string
    {
        return bcmul(sprintf('%.6F', $qty), sprintf('%.6F', $price), 6);
    }

    public function dealTotal(array $deal): float
    {
        $sum = '0';
        foreach ($deal['rows'] as $r) {
            $line = bcadd($this->product($r['m'] ? $r['qm'] : 0, $r['pm']), $this->product($r['s'] ? $r['qs'] : 0, $r['ps']), 6);
            $amount = WholeRupiah::enabled($deal) ? $this->roundAmount($this->product($r['m'] ? $r['qm'] : 0, $r['pm']), $deal) + $this->roundAmount($this->product($r['s'] ? $r['qs'] : 0, $r['ps']), $deal) : $this->roundAmount($line);
            $sum = bcadd($sum, (string) $amount, 2);
        }

        return (float) $sum;
    }

    public function termTotal(array $term): float
    {
        $deal = $this->record('deals', $this->record('spks', $term['spkId'])['dealId']);
        $sum = '0';
        foreach ($deal['rows'] as $r) {
            $actual = $term['actuals'][$r['rowId']] ?? ['m' => 0, 's' => 0];
            $line = bcadd($this->product($r['m'] ? $actual['m'] : 0, $r['pm']), $this->product($r['s'] ? $actual['s'] : 0, $r['ps']), 6);
            $amount = WholeRupiah::enabled($term) ? $this->roundAmount($this->product($r['m'] ? $actual['m'] : 0, $r['pm']), $term) + $this->roundAmount($this->product($r['s'] ? $actual['s'] : 0, $r['ps']), $term) : $this->roundAmount($line);
            $sum = bcadd($sum, (string) $amount, 2);
        }

        return (float) $sum;
    }

    public function boqTotal(array $p): float
    {
        $sum = '0';
        foreach ($p['boq'] as $r) {
            $line = bcadd($this->product($r['qty'], $r['m'] ?? 0), $this->product($r['qty'], $r['s'] ?? 0), 6);
            $amount = WholeRupiah::enabled($p) ? $this->roundAmount($this->product($r['qty'], $r['m'] ?? 0), $p) + $this->roundAmount($this->product($r['qty'], $r['s'] ?? 0), $p) : $this->roundAmount($line);
            $sum = bcadd($sum, (string) $amount, 2);
        }

        return (float) $sum;
    }

    private function accepted(string $spkId, string $rowId, string $c): float
    {
        $total = 0;
        foreach ($this->state['terms'] as $t) {
            if ($t['spkId'] === $spkId && $t['status'] === 'Disetujui') {
                $total += $t['actuals'][$rowId][$c] ?? 0;
            }
        }

        return round($total, 3);
    }

    private function released(string $spkId, string $rowId, string $c): float
    {
        $total = 0;
        foreach ($this->state['bapps'] as $b) {
            if ($this->record('terms', $b['termId'])['spkId'] === $spkId) {
                $total += $b['released'][$rowId][$c] ?? 0;
            }
        }

        return round($total, 3);
    }

    private function remaining(string $spkId, array $r, string $c): float
    {
        $qty = $r[$c] ? $r[$c === 'm' ? 'qm' : 'qs'] : 0;

        return round($qty - $this->accepted($spkId, $r['rowId'], $c) - $this->released($spkId, $r['rowId'], $c), 3);
    }

    public function ledger(string $rootId, string $rowId, string $c, ?string $excludeDeal = null): array
    {
        $root = $this->record('projects', $rootId);
        $row = collect($root['boq'])->firstWhere('id', $rowId);
        if (! $row) {
            $this->fail('Baris BOQ tidak ditemukan.');
        }
        $reserved = $committed = $accepted = 0;
        foreach ($this->state['projects'] as $p) {
            if ($p['rootId'] !== $rootId) {
                continue;
            }
            $assigned = 0;
            foreach ($this->state['deals'] as $d) {
                if ($d['projectId'] !== $p['id'] || $d['id'] === $excludeDeal) {
                    continue;
                }
                $r = collect($d['rows'])->firstWhere('rowId', $rowId);
                if (! $r) {
                    continue;
                }
                $q = $r[$c] ? $r[$c === 'm' ? 'qm' : 'qs'] : 0;
                $assigned += $q;
                $spk = collect($this->state['spks'])->first(fn ($v) => $v['dealId'] === $d['id'] && $v['status'] === 'Sah');
                if (! $spk) {
                    $reserved += $q;
                } else {
                    $a = $this->accepted($spk['id'], $rowId, $c);
                    $accepted += $a;
                    $committed += $q - $a - $this->released($spk['id'], $rowId, $c);
                }
            }
            if (! empty($p['parentId'])) {
                $reserved += max(0, ($p['allocations'][$rowId][$c] ?? 0) - $assigned);
            }
        }
        $total = $row[$c] !== null ? $row['qty'] : 0;

        return ['total' => $total, 'available' => round($total - $reserved - $committed - $accepted, 3), 'reserved' => round($reserved, 3), 'committed' => round($committed, 3), 'accepted' => round($accepted, 3)];
    }

    private function capacity(array $p, string $rowId, string $c, ?string $excludeDeal): float
    {
        if (empty($p['parentId'])) {
            return $this->ledger($p['rootId'], $rowId, $c, $excludeDeal)['available'];
        }
        $used = 0;
        foreach ($this->state['deals'] as $d) {
            if ($d['projectId'] !== $p['id'] || $d['id'] === $excludeDeal) {
                continue;
            }
            $r = collect($d['rows'])->firstWhere('rowId', $rowId);
            if ($r && $r[$c]) {
                $used += $r[$c === 'm' ? 'qm' : 'qs'];
            }
        }

        return round(($p['allocations'][$rowId][$c] ?? 0) - $used, 3);
    }

    private function assertLedger(): void
    {
        $volumes = new VolumeLedgerSnapshot($this->state);
        foreach ($this->state['projects'] as $p) {
            if (! empty($p['parentId']) || $p['boqStatus'] !== 'Final') {
                continue;
            }
            foreach ($p['boq'] as $r) {
                foreach (['m', 's'] as $c) {
                    $l = $volumes->ledger($p['id'], $r['id'], $c);
                    foreach ($l as $number) {
                        if ($number < -0.00001) {
                            $this->fail('Transaksi melanggar ketersediaan ledger volume.');
                        }
                    }
                }
            }
        }
    }

    private function saveProject(array $p, bool $attest, bool $allowZeroBudget = false): string
    {
        $this->admin();
        $old = $this->existing('projects', $p['id'] ?? '');
        if ($old && $old['status'] === 'Sah') {
            $this->fail('PP sah terkunci.');
        }
        $this->required($p, ['no', 'name', 'unit', 'branch', 'projectCode', 'date']);
        $p['no'] = $this->text($p['no'], 150);
        foreach ($this->state['projects'] as $v) {
            if ($v['id'] !== $p['id'] && mb_strtolower($v['no']) === mb_strtolower($p['no'])) {
                $this->fail('No PP sudah digunakan.');
            }
        }
        if ($this->number($p['budget'] ?? 0) <= 0 && ! $allowZeroBudget) {
            $this->fail('Anggaran harus lebih dari nol.');
        }
        $this->date($p['date']);
        if (! $old && (! empty($p['parentId']) || ($p['rootId'] ?? '') !== $p['id'])) {
            $this->fail('PP lanjutan harus dibuat dari pelepasan BA PP.');
        }
        if ($old) {
            foreach (['rootId', 'parentId', 'sourceBapp', 'allocations', 'boq', 'boqStatus', 'continuationNotes'] as $key) {
                unset($p[$key]);
                if (array_key_exists($key, $old)) {
                    $p[$key] = $old[$key];
                }
            }
            if (! empty($old['parentId'])) {
                $p['budget'] = $old['budget'];
            }
        } else {
            $p['boq'] = [];
            $p['boqStatus'] = 'Belum diimpor';
            $p['allocations'] = [];
        }
        foreach (['intro', 'risk', 'communication', 'quality'] as $key) {
            $p[$key] = $this->text($p[$key] ?? '');
        }
        if (count($p['schedule'] ?? []) !== 5) {
            $this->fail('Jadwal PP harus memiliki lima tahap.');
        }
        $templated = ($this->state['schema'] ?? 1) >= 3 && ($p['planTemplateVersion'] ?? null) === 1;
        foreach ($p['schedule'] as $schedule) {
            $this->number($schedule['days'] ?? -1);
            if (($attest && (! $templated || $schedule['days'] > 0)) || ! empty($schedule['start'])) {
                $this->date($schedule['start'] ?? '');
            }
            if (($attest && (! $templated || $schedule['days'] > 0)) || ! empty($schedule['end'])) {
                $this->date($schedule['end'] ?? '');
            }
            if (! empty($schedule['start']) && ! empty($schedule['end']) && $schedule['start'] > $schedule['end']) {
                $this->fail('Jadwal proyek terbalik.');
            }
        }
        foreach (['mandor', 'material', 'bop', 'permit'] as $key) {
            $this->number($p['costs'][$key] ?? -1);
        }
        if (count($p['team'] ?? []) > 100) {
            $this->fail('Maksimal 100 anggota tim.');
        }
        foreach ($p['team'] ?? [] as $member) {
            if ($attest) {
                $this->required($member, ['name', 'job']);
            }
        }
        if ($attest && (! $p['intro'] || (! $templated && ! $p['team']) || (! isset($p['planBudget']) && ! $p['risk']) || ! $p['communication'] || ! $p['quality'])) {
            $this->fail('Lengkapi pendahuluan, tim, risiko, komunikasi dan kualitas.');
        }
        $p['status'] = $attest ? 'Sah' : 'Draft';
        $this->put('projects', $p);
        $this->log($attest ? 'PP disahkan' : 'Draft PP disimpan', $p['no'], '/project-plan/'.$p['id']);

        return $p['id'];
    }

    private function importDemo(string $id): null
    {
        $this->admin();
        $p = $this->record('projects', $id);
        if ($p['boqStatus'] === 'Final' || ! empty($p['parentId'])) {
            $this->fail('BOQ final/lanjutan tidak dapat diimpor ulang.');
        }
        $p['boq'] = [];
        foreach (array_slice(array_values(array_filter($this->state['khs'], fn ($k) => $k['active'])), 0, 6) as $i => $k) {
            $p['boq'][] = ['id' => $id.'-row-'.$i, 'khsId' => $k['id'], 'qty' => [1200, 800, 12, 4, 8, 6][$i], 'excelM' => $k['m'] === null ? null : $k['m'] + ($i === 1 ? 500 : 0), 'excelS' => $k['s'], 'reviewed' => $i !== 1, 'note' => '', 'm' => $k['m'], 's' => $k['s'], 'version' => $k['version']];
        }
        $p['boqStatus'] = 'Review';
        $this->put('projects', $p);
        $this->log('Simulasi BOQ dimuat', $p['no'], '/boq/'.$id);

        return null;
    }

    private function reviewBoq(string $id, string $rowId, string $note): null
    {
        $this->admin();
        $p = $this->record('projects', $id);
        if ($p['boqStatus'] !== 'Review') {
            $this->fail('BOQ bukan draft review.');
        }
        if ($this->text($note) === '') {
            $this->fail('Catatan review wajib diisi.');
        }
        $found = false;
        foreach ($p['boq'] as &$r) {
            if ($r['id'] === $rowId) {
                $k = $this->record('khs', $r['khsId']);
                if (! $k['active']) {
                    $this->fail('Master KHS tidak aktif.');
                }
                $r = array_merge($r, ['m' => $k['m'], 's' => $k['s'], 'version' => $k['version'], 'reviewed' => true, 'note' => trim($note)]);
                $found = true;
            }
        }
        unset($r);
        if (! $found) {
            $this->fail('Baris review tidak ditemukan.');
        }
        $this->put('projects', $p);
        $this->log('Selisih BOQ direview', $p['no'], '/boq/'.$id);

        return null;
    }

    private function finalizeBoq(string $id): null
    {
        $this->admin();
        $p = $this->record('projects', $id);
        if ($p['boqStatus'] !== 'Review' || ! $p['boq']) {
            $this->fail('BOQ harus diimpor dan direview.');
        }
        foreach ($p['boq'] as $r) {
            $k = $this->record('khs', $r['khsId']);
            if (! $k['active'] || ! $r['reviewed'] || $r['version'] !== $k['version'] || WholeVolume::number($r['qty']) <= 0) {
                $this->fail('Selesaikan seluruh review dan revalidasi Master KHS.');
            }
        }
        $p['boqStatus'] = 'Final';
        $this->put('projects', $p);
        $this->log('BOQ difinalisasi', $p['no'], '/boq/'.$id);

        return null;
    }

    private function validateDeal(array $d, bool $formal, bool $wholeVolumes = false): void
    {
        $p = $this->record('projects', $d['projectId'] ?? '');
        $root = $this->record('projects', $p['rootId']);
        if (! self::usesContractBundle($p) && ($p['status'] !== 'Sah' || $p['boqStatus'] !== 'Final' || (($p['workflowVersion'] ?? 1) >= 2 && count($p['approvals'] ?? []) !== count($this->approvalRoles($p, true))))) {
            $this->fail('PP harus sah dan BOQ final.');
        }
        $this->required($d, ['no', 'mandor']);
        foreach ($this->state['deals'] as $v) {
            if ($v['id'] !== $d['id'] && $v['no'] === trim($d['no'])) {
                $this->fail('Nomor BA KH sudah digunakan.');
            }
        }
        $selected = false;
        $seen = [];
        $saved = $this->existing('deals', $d['id'] ?? '');
        $checkMandorPrices = isset($p['planBudget']) && ! ($saved && $saved['projectId'] === $p['id'] && in_array($saved['status'], ['Terbit', 'Sah'], true));
        $sources = array_column($root['boq'], null, 'id');
        $mandorPrices = array_column($p['planBudget']['mandor'] ?? [], null, 'rowId');
        $khsById = $checkMandorPrices ? array_column($this->state['khs'], null, 'id') : [];
        $volumes = new VolumeLedgerSnapshot($this->state);
        foreach ($d['rows'] ?? [] as $r) {
            $source = $sources[$r['rowId'] ?? ''] ?? null;
            if (! $source || isset($seen[$r['rowId']])) {
                $this->fail('Baris kesepakatan tidak dikenal/duplikat.');
            }
            $seen[$r['rowId']] = true;
            if ($wholeVolumes) {
                WholeVolume::number($r['qm'] ?? 0);
                WholeVolume::number($r['qs'] ?? 0);
            }
            foreach (['m', 's'] as $c) {
                if (! is_bool($r[$c] ?? null)) {
                    $this->fail('Lingkup komponen tidak valid.');
                }
                $capKey = $c === 'm' ? 'capM' : 'capS';
                if (($r[$capKey] ?? null) !== $source[$c] && (string) ($r[$capKey] ?? '') !== (string) ($source[$c] ?? '')) {
                    $this->fail('Harga referensi KHS tidak boleh diubah client.');
                }
                if (! $r[$c]) {
                    continue;
                }
                $selected = true;
                $q = $this->number($r[$c === 'm' ? 'qm' : 'qs'] ?? -1, true);
                if ($source[$c] === null || $q <= 0 || $q > $volumes->capacity($p, $r['rowId'], $c, $d['id'])) {
                    $this->fail('Volume komponen melebihi ketersediaan.');
                }
                $price = $this->number($r[$c === 'm' ? 'pm' : 'ps'] ?? -1);
                if ($price > $source[$c]) {
                    $this->fail('Harga '.($c === 'm' ? 'Material' : 'Jasa').' melebihi KHS komponen.');
                }
                $sph = $this->number($r[$c === 'm' ? 'sphM' : 'sphS'] ?? -1);
                if ($checkMandorPrices) {
                    $plan = $mandorPrices[$r['rowId']] ?? [];
                    $threshold = $plan[$c === 'm' ? 'priceM' : 'priceS'] ?? null;
                    $component = $c === 'm' ? 'Material' : 'Jasa';
                    $code = $khsById[$source['khsId']]['code'] ?? $source['khsId'];
                    if ((! is_int($threshold) && ! is_float($threshold)) || ! is_finite((float) $threshold) || $threshold < 0) {
                        $this->fail('Referensi BOQ TA - Mandor '.$component.' '.$code.' belum tersedia.');
                    }
                    if ($sph > $threshold) {
                        $this->fail('SPH '.$component.' '.$code.' melebihi threshold BOQ TA - Mandor (maksimal Rp'.number_format($threshold, 0, ',', '.').' per satuan).');
                    }
                    if ($price > $threshold) {
                        $this->fail('Harga kesepakatan '.$component.' '.$code.' melebihi threshold BOQ TA - Mandor (maksimal Rp'.number_format($threshold, 0, ',', '.').' per satuan).');
                    }
                }
                $this->number($r[$c === 'm' ? 'offerM' : 'offerS'] ?? -1);
            }
        }
        if (! $selected) {
            $this->fail('Pilih minimal satu komponen pekerjaan.');
        }
        if ($formal) {
            $this->required($d, ['location', 'witel', 'date', 'start', 'end', 'signer', 'fo', 'jointer']);
            $this->date($d['date']);
            $this->date($d['start']);
            $this->date($d['end']);
            $dates = [];
            $hk = 0;
            foreach ($p['schedule'] as $schedule) {
                $hk += $schedule['days'];
                foreach (['start', 'end'] as $key) {
                    if (! empty($schedule[$key])) {
                        $dates[] = $schedule[$key];
                    }
                }
            }
            sort($dates);
            $duration = (strtotime($d['end']) - strtotime($d['start'])) / 86400 + 1;
            if (! $dates || $d['start'] > $d['end'] || $d['start'] < $dates[0] || $d['end'] > end($dates) || $duration > $hk) {
                $this->fail('Periode mandor harus di dalam jadwal PP dan tidak melebihi total HK.');
            }
        }
        if ($error = DocumentIssuance::bakhError($p, $d, $formal)) {
            $this->fail($error);
        }
    }

    private function saveDeal(array $d, string $action): string
    {
        $this->admin();
        $this->enum($action, ['save', 'generate', 'attest']);
        $old = $this->existing('deals', $d['id'] ?? '');
        $this->assertBundleDocumentEditable($this->record('projects', $d['projectId'] ?? ''), $action);
        $bundleProject = $this->record('projects', $d['projectId'] ?? '');
        if (ProjectDraftSync::pending($this->state, $bundleProject)) {
            $this->fail(ProjectDraftSync::REQUIRED);
        }
        if (! $old && self::usesContractBundle($bundleProject) && collect($this->state['deals'])->contains('projectId', $bundleProject['id'])) {
            $this->fail('PP sudah memiliki BA KH. Buka kembali dokumen yang tersimpan.');
        }
        $choice = $d['_selectedMandor'] ?? null;
        unset($d['masterMandor'], $d['mandorSelection'], $d['_selectedMandor']);
        if ($choice) {
            $d['masterMandor'] = ['id' => $choice['id'], 'version' => (int) $choice['version']];
            $d['mandor'] = $choice['name'];
        } elseif (isset($old['masterMandor'])) {
            $d['masterMandor'] = $old['masterMandor'];
            $d['mandor'] = $old['mandor'];
        }
        // Removed text reference is archive-only: never accept a new client claim.
        $d['evidence'] = $old['evidence'] ?? '';
        unset($d['approvedWithProject']);
        if ($old && $old['status'] === 'Sah') {
            $this->fail('BA KH sah terkunci.');
        }
        if ($old && $old['status'] === 'Terbit') {
            if ($action !== 'attest') {
                $this->fail('BA KH terbit terkunci; hanya pengesahan dokumen tersedia.');
            }
            $d = $old;
        } else {
            $project = $this->record('projects', $d['projectId'] ?? '');
            $d['documentDatePolicy'] = DocumentIssuance::POLICY;
            $d['signingPlace'] = DocumentSigningPlace::fromProject($project);
            // Keep the legacy place only for existing SPK defaults; it is no longer a BA KH input.
            $d['place'] = $old['place'] ?? $this->text($d['place'] ?? '', 1000);
            if (($this->state['schema'] ?? 1) >= 3) {
                $d['no'] = ContractNumber::fromProject($project['no'], '01');
            }
            $period = BakhSchedule::period($project);
            if (! $period) {
                $this->fail('Jadwal PP belum lengkap atau total HK belum valid untuk periode BA KH otomatis.');
            }
            $d['start'] = $period['start'];
            $d['end'] = $period['end'];
        }
        unset($d['moneyPolicy']);
        if (($old['status'] ?? '') === 'Terbit') {
            if (isset($old['moneyPolicy'])) {
                $d['moneyPolicy'] = $old['moneyPolicy'];
            }
        } elseif (($this->state['schema'] ?? 1) >= 3) {
            $d['moneyPolicy'] = WholeRupiah::POLICY;
            $this->validateDeal($d, false, true); // Check raw inputs against ceilings before rounding.
            foreach ($d['rows'] as &$r) {
                foreach (['pm', 'ps', 'sphM', 'sphS', 'offerM', 'offerS'] as $key) {
                    $r[$key] = WholeRupiah::round($this->number($r[$key] ?? -1));
                }
            }
            unset($r);
        }
        $d = BakhSigner::sync($this->state, $d, $action !== 'save');
        $this->validateDeal($d, $action !== 'save', ($old['status'] ?? '') !== 'Terbit');
        $d['status'] = $action === 'attest' ? 'Sah' : ($action === 'generate' ? 'Terbit' : 'Draft');
        $this->put('deals', $d);
        if (isset($bundleProject['contractBundle']['draftReview'][$d['id']])) {
            $bundleProject['contractBundle']['draftReview'][$d['id']] = [];
            $this->put('projects', $bundleProject);
        }
        $this->log($action === 'attest' ? 'BA KH disahkan' : 'BA KH disimpan', $d['no'], '/ba-kh/'.$d['id']);

        return $d['id'];
    }

    private function saveSpk(array $v, string $action): string
    {
        $this->admin();
        $this->enum($action, ['save', 'generate', 'attest']);
        $old = $this->existing('spks', $v['id'] ?? '');
        $v['evidence'] = $old['evidence'] ?? '';
        unset($v['approvedWithProject']);
        unset($v['_payeeReady']);
        unset($v['financialFlow'], $v['payeeVersion'], $v['masterMandor'], $v['legacyMandorLink'], $v['draftSyncBase']);
        foreach (['financialFlow', 'payeeVersion', 'masterMandor', 'legacyMandorLink'] as $field) {
            if (isset($old[$field])) {
                $v[$field] = $old[$field];
            }
        }
        if ($old && $old['status'] === 'Sah') {
            $this->fail('SPK sah terkunci.');
        }
        if ($old && $old['status'] === 'Terbit') {
            if ($action !== 'attest') {
                $this->fail('SPK terbit terkunci; hanya pengesahan dokumen tersedia.');
            }
            $v = $old;
        }
        $d = $this->record('deals', $v['dealId'] ?? '');
        $project = $this->record('projects', $d['projectId']);
        if (($old['status'] ?? '') !== 'Terbit') {
            $v['documentDatePolicy'] = DocumentIssuance::POLICY;
            $v = SpkIssuance::sync($v, $project);
        }
        $this->assertBundleDocumentEditable($project, $action);
        if ($d['status'] !== 'Sah' && ! self::usesContractBundle($project)) {
            $this->fail('SPK hanya dapat dibuat dari BA KH sah.');
        }
        if ((! $old || $old['status'] === 'Draft') && ($this->state['schema'] ?? 1) >= 3) {
            $v['no'] = ContractNumber::fromProject($this->record('projects', $d['projectId'])['no'], '02');
        }
        $v = SpkSigner::sync($this->state, $v, $action !== 'save');
        $this->required($v, ['no']);
        foreach ($this->state['spks'] as $x) {
            if ($x['id'] !== $v['id'] && ($x['dealId'] === $v['dealId'] || $x['no'] === trim($v['no']))) {
                $this->fail('BA KH sudah memiliki SPK atau nomor SPK duplikat.');
            }
        }
        if ($action !== 'save') {
            $this->required($v, ['place', 'date', 'start', 'end', 'address', 'supervisor', 'phone', 'signer', 'position']);
            $this->date($v['date']);
        }
        $this->date($v['start']);
        $this->date($v['end']);
        if ($periodError = SpkIssuance::periodError($v, $d)) {
            $this->fail($periodError);
        }
        if ($error = DocumentIssuance::spkError($project, $d, $v, $action !== 'save')) {
            $this->fail($error);
        }
        $this->validateDeal($d, true);
        $v['status'] = $action === 'attest' ? 'Sah' : ($action === 'generate' ? 'Terbit' : 'Draft');
        $this->put('spks', $v);
        $this->log($action === 'attest' ? 'SPK disahkan · volume committed' : 'SPK disimpan', $v['no'], '/spk/'.$v['id']);

        return $v['id'];
    }

    private function createTerm(string $spkId, ?string $id): string
    {
        $this->admin();
        $spk = $this->record('spks', $spkId);
        if ($spk['status'] !== 'Sah') {
            $this->fail('SPK harus sah.');
        }
        $terms = array_values(array_filter($this->state['terms'], fn ($t) => $t['spkId'] === $spkId && $t['status'] !== 'Cancel'));
        usort($terms, fn ($a, $b) => $a['number'] <=> $b['number']);
        if (count($terms) >= 3 || collect($terms)->contains('type', 'Final')) {
            $this->fail('Maksimal tiga termin dan tidak ada termin setelah Final.');
        }
        $previous = end($terms);
        if ($previous && (($this->state['schema'] ?? 1) >= 3 || self::usesPartialPayment($previous) || self::usesFinancePayment($previous)) && bccomp((string) $previous['paid'], (string) $this->paymentDue($previous), 2) !== 0) {
            $this->fail('Payment termin sebelumnya harus lunas sebelum termin berikutnya.');
        }
        if ($previous && ($previous['status'] !== 'Disetujui' || count($previous['approvals']) !== $this->approvalCount($previous) || ! self::settlementRecorded($previous))) {
            $this->fail('Termin sebelumnya membutuhkan approval lengkap dan APM valid.');
        }
        $id ??= 'termin-'.Str::uuid();
        if ($this->existing('terms', $id)) {
            $this->fail('ID termin sudah digunakan.');
        }
        $number = count($terms) + 1;
        $this->put('terms', ['id' => $id, 'spkId' => $spkId, 'number' => $number, 'type' => $number === 3 ? 'Final' : 'Parsial', 'status' => 'Draft', 'actuals' => [], 'approvals' => [], 'history' => [], 'apm' => '', 'apmStatus' => 'Belum Terbit', 'paid' => 0, 'paymentHistory' => []]);
        if (($this->state['schema'] ?? 1) >= 2) {
            $p = $this->record('projects', $this->record('deals', $spk['dealId'])['projectId']);
            if ($p['status'] !== 'Sah') {
                $this->fail('PP harus disetujui sebelum pembayaran dibuat.');
            }
            $t = $this->record('terms', $id);
            $version = ($this->state['schema'] ?? 1) >= 3 ? 3 : 2;
            $source = $version >= 3 && (($p['workflowVersion'] ?? 1) < 3 || self::usesBusinessSupport($p)) ? ['approverUserIds' => $p['paymentApproverUserIds'] ?? []] : $p;
            $scheme = $p['unit'] === 'Operation' ? 'operation-v1' : 'project-support-first';
            if ($scheme === 'operation-v1' && ! WorkUnitAccess::operation($p)) {
                $source = ['approverUserIds' => $p['paymentApproverUserIds'] ?? []];
            }
            $chain = $this->validateAssignments($source, $version, $p['branch'], true, $scheme);
            $t['workflowVersion'] = $version;
            $t['pmUserId'] = $chain[$scheme === 'operation-v1' ? 'Officer 1 Operation' : 'PM Konstruksi'];
            $t['unit'] = $p['unit'];
            if ($version >= 3) {
                $t['moneyPolicy'] = WholeRupiah::POLICY;
                $t['paymentFlow'] = 'kasbon-v1';
                $t['financePayment'] = ['status' => 'Menunggu Approval'];
                $t['approvalScheme'] = $scheme;
                $t['approverUserIds'] = $chain;
                $t['financeHistory'] = [];
            } else {
                $t['managerUserId'] = $chain['Manager Konstruksi'];
            }
            $this->put('terms', $t);
        }
        $t = $this->record('terms', $id);
        $t['barp'] = BarpTemplate::defaults($this->state, $t);
        $this->put('terms', $t);
        $this->log('Draft termin dibuat', $spk['no'].' · Termin '.$number, '/termin/'.$id);

        return $id;
    }

    private function saveMaterialDocument(string $id, array $form, string $kind): null
    {
        $this->admin();
        [$term, $spk, $deal, $project] = $this->supportDocumentContext($id);
        $root = $project['rootId'] === $project['id'] ? $project : $this->record('projects', $project['rootId']);
        $boq = array_column($root['boq'], null, 'id');
        $materialIds = [];
        $actualIds = [];
        foreach ($deal['rows'] as $row) {
            if ($row['m'] || $row['s']) {
                $actualIds[$row['rowId']] = true;
            }
            if ($row['m'] || ($row['s'] && isset($boq[$row['rowId']]['m']))) {
                $materialIds[$row['rowId']] = true;
            }
        }
        $returns = [];
        $noReturns = (bool) $form['noReturns'];
        abort_if($noReturns && $form['returns'], 422, 'Kosongkan daftar material ketika memilih Tidak ada pengembalian material.');
        foreach ($form['returns'] as $row) {
            abort_unless(isset($materialIds[$row['rowId']]), 422, 'Designator pengembalian harus berasal dari daftar material BA RP yang dipilih.');
            $returns[] = ['rowId' => $row['rowId'], 'rfc' => $this->text($row['rfc'] ?? '', 100)] + array_map(
                fn ($value) => $value === null ? null : $this->number((float) $value, true),
                array_intersect_key($row, array_flip(['withdrawn', 'used', 'remaining']))
            );
        }
        $overrides = [];
        foreach (array_intersect_key($form['overrides'], array_flip(['project', 'jobType', 'mandor', 'work', 'location', 'remarks'])) as $field => $value) {
            $overrides[$field] = $this->text($value ?? '', 300);
        }
        $adjustments = [];
        $adjustableIds = $kind === 'barm' ? $actualIds : $materialIds;
        if ($kind === 'bappm' && isset($term['barm'])) {
            $adjustableIds = array_diff_key($actualIds, array_fill_keys($term['barm']['excludedRowIds'] ?? [], true));
        }
        foreach ($form['adjustments'] ?? [] as $row) {
            abort_unless(isset($adjustableIds[$row['rowId']]), 422, 'Designator koreksi volume harus berasal dari Lampiran BA RP yang dipilih.');
            $volumes = array_intersect_key($row, array_flip(['withdrawn', 'mandor', 'used']));
            $remarks = $this->text($row['remarks'] ?? '', 300);
            $correction = array_map(fn ($value) => $this->number((float) $value, true), $volumes);
            if ($remarks !== '') {
                $correction['remarks'] = $remarks;
            }
            if ($correction) {
                $adjustments[] = ['rowId' => $row['rowId']] + $correction;
            }
        }
        if (! empty($form['overrides']['place'])) {
            $overrides['place'] = $this->text($form['overrides']['place'], 150);
        }
        if (! empty($form['overrides']['date'])) {
            $overrides['date'] = $this->date($form['overrides']['date']);
        }
        $draft = ['overrides' => $overrides, 'noReturns' => $noReturns, 'returns' => $returns];
        if ($kind === 'barm' && ! empty($form['excludedRowIds'])) {
            foreach ($form['excludedRowIds'] as $rowId) {
                abort_unless(isset($actualIds[$rowId]), 422, 'Designator yang disembunyikan harus berasal dari Lampiran BA RP yang dipilih.');
            }
            $draft['excludedRowIds'] = $form['excludedRowIds'];
        }
        if ($adjustments) {
            $draft['adjustments'] = $adjustments;
        }
        foreach ($kind === 'bappm' ? ['waspang', 'mandor', 'inventory', 'head'] : ['waspang', 'mandor', 'head'] as $slot) {
            foreach (['name' => 150, 'title' => 150, 'nik' => 40] as $field => $max) {
                $value = $this->text($form['signatures'][$slot][$field] ?? '', $max);
                if ($value !== '') {
                    $draft['signatures'][$slot][$field] = $value;
                }
            }
        }
        $term[$kind] = $draft;
        $this->put('terms', $term);
        $this->log('Draf '.strtoupper($kind).' disimpan', $project['no'].' · '.$spk['no'], '/'.$kind.'/'.$id);

        return null;
    }

    private function saveTerm(array $input, bool $submit): null
    {
        $this->admin();
        $t = $this->record('terms', $input['id'] ?? '');
        if (! $this->canReviseSubmission($t)) {
            $this->fail('Termin terkunci pada status ini.');
        }
        if (($t['workflowVersion'] ?? 1) >= 3) {
            $t['moneyPolicy'] = WholeRupiah::POLICY;
        }
        if ($submit && self::usesSettlementPayment($t) && ! $this->issuingSettlementKasbon) {
            $this->fail('Isi dan ajukan kasbon terlebih dahulu untuk memulai tujuh approval pembayaran.');
        }
        $t['type'] = $this->enum($input['type'] ?? '', ['Parsial', 'Final']);
        if ($t['number'] === 3 && $t['type'] !== 'Final') {
            $this->fail('Termin ketiga wajib Final.');
        }
        $t['actuals'] = $this->object($input['actuals'] ?? null);
        $deal = $this->record('deals', $this->record('spks', $t['spkId'])['dealId']);
        foreach ($t['actuals'] as $rowId => $q) {
            if (! collect($deal['rows'])->contains('rowId', $rowId)) {
                $this->fail('Item aktual tidak dikenal.');
            }
        }
        foreach ($deal['rows'] as $r) {
            foreach (['m', 's'] as $c) {
                $q = WholeVolume::number($t['actuals'][$r['rowId']][$c] ?? 0);
                if ((! $r[$c] && $q != 0) || $q > $this->remaining($t['spkId'], $r, $c)) {
                    $this->fail('Volume aktual melebihi sisa committed.');
                }
            }
        }
        if ($this->termTotal($t) <= 0) {
            $this->fail('Masukkan volume aktual dengan nilai tagihan positif.');
        }
        $t = BarpTemplate::save($this->state, $t, $input, $submit);
        if ($t['status'] === 'Ditolak') {
            $t['status'] = 'Draft';
            $t['approvals'] = [];
        }
        if ($submit) {
            $t['status'] = 'Diajukan';
            $t['approvals'] = [];
            $t['submitted'] = now()->toISOString();
            if (isset($t['barp'])) {
                $t['barpHistory'][] = ['at' => $t['submitted'], 'document' => $t['barp']];
            }
        }
        $this->invalidateBarp($t);
        if (($t['completionFlow'] ?? '') === 'bapp-each-payment-v2') {
            if (! self::requiresBarp($t) || collect($this->state['bapps'])->contains('termId', $t['id'])) {
                $this->ensureBapp($t, true);
            }
            if ($submit) {
                $this->assertBappBeforePayment($t);
            }
        } elseif ((self::usesSettlementPayment($t) || ($t['completionFlow'] ?? '') === 'bapp-before-payment-v1') && $t['type'] === 'Final') {
            $b = $this->ensureBapp($t, true);
            if (($b['completionPolicy'] ?? '') === 'barp-before-approval-v1') {
                $t['completionFlow'] = 'bapp-before-payment-v1';
                if ($submit) {
                    $this->assertBappBeforePayment($t);
                }
            }
        }
        if ($t['type'] !== 'Final' && collect($this->state['bapps'])->contains(fn ($b) => $b['termId'] === $t['id'] && ($b['completionPolicy'] ?? '') === 'barp-before-approval-v1')) {
            $this->ensureBapp($t);
        }
        $this->put('terms', $t);
        $this->log($submit ? 'Termin diajukan ke PM Konstruksi' : 'Draft termin disimpan', 'Termin '.$t['number'], '/termin/'.$t['id']);

        return null;
    }

    private function decide(string $id, string $decision, string $note): null
    {
        $t = $this->record('terms', $id);
        $roles = $this->approvalRoles($t);
        abort_unless($t['status'] === 'Diajukan' && self::nextApprovalRole($t) === $this->state['role'], 403, 'Approval harus berurutan oleh role yang ditugaskan.');
        if (($t['workflowVersion'] ?? 1) >= 2) {
            $this->assigned($t, $this->state['role']);
        }
        $this->enum($decision, ['Setujui', 'Kembalikan', 'Tolak']);
        $note = $this->text($note);
        if ($decision !== 'Setujui' && $note === '') {
            $this->fail('Alasan pengembalian/penolakan wajib.');
        }
        $a = ['role' => $this->state['role'], 'decision' => $decision, 'note' => $note, 'at' => now()->toISOString()];
        if (($t['workflowVersion'] ?? 1) >= 2) {
            $a['userId'] = $this->state['actorUserId'];
            $a['actorName'] = $this->record('users', $a['userId'])['name'];
            $a['actorJob'] = trim($this->record('users', $a['userId'])['jabatan'] ?? '');
        }
        if (self::usesSettlementPayment($t)) {
            if (empty($t['kasbon']['id'])) {
                $this->fail('Kasbon wajib tersedia sebelum approval.');
            }
            if ($this->state['role'] === 'Finance' && $decision === 'Setujui' && isset($t['scan']) && $t['scan']['status'] !== 'Valid') {
                $this->fail('Verifikasi scan yang tersedia sebelum approval Finance.');
            }
            $a['kasbonId'] = $t['kasbon']['id'];
            $t = $this->settlementDecision($t, $a);
        }
        $t['history'][] = $a;
        if ($decision === 'Setujui') {
            $t['approvals'][] = $a;
            if (count($t['approvals']) === $this->approvalCount($t)) {
                $t['status'] = 'Disetujui';
                if ($t['type'] === 'Final') {
                    $this->ensureBapp($t);
                }
            }
        } else {
            $t['status'] = $decision === 'Kembalikan' ? 'Dikembalikan' : 'Ditolak';
            $t['approvals'] = [];
        }
        $this->put('terms', $t);
        $this->log($decision === 'Setujui' ? 'Approval '.$this->state['role'].' selesai' : 'Termin '.$decision, 'Termin '.$t['number'], '/termin/'.$id);

        return null;
    }

    private function recordApm(string $id, string $apm, bool $valid): null
    {
        $this->finance();
        $t = $this->record('terms', $id);
        $apm = $this->text($apm, 60);
        if (($t['workflowVersion'] ?? 1) >= 2) {
            $apm = strtoupper($apm);
        }
        if ($t['status'] !== 'Disetujui' || count($t['approvals']) !== $this->approvalCount($t)) {
            $this->fail('APM membutuhkan approval lengkap.');
        }
        $financePayment = self::usesFinancePayment($t);
        if ($financePayment) {
            $this->assertFinanceApmReady($t);
        }
        $partial = self::usesPartialPayment($t);
        if ($partial) {
            $this->assertPartialApmReady($t);
        }
        if (($t['workflowVersion'] ?? 1) >= 2 && ((! $partial && ! $financePayment && ($t['scan']['status'] ?? '') !== 'Valid') || $t['apmStatus'] === 'Valid')) {
            $this->fail('APM memerlukan scan yang diverifikasi Finance dan belum dibayar.');
        }
        if (! $partial && ! $financePayment && ($t['workflowVersion'] ?? 1) >= 3 && (($t['financeApproval']['decision'] ?? '') !== 'Setujui' || ($t['financeApproval']['scanId'] ?? '') !== ($t['scan']['id'] ?? '') || ($t['financeApproval']['userId'] ?? '') !== ($t['scan']['verifiedBy'] ?? ''))) {
            $this->fail('Approval Finance harus sesuai scan terbaru sebelum APM dicatat.');
        }
        if (($t['workflowVersion'] ?? 1) >= 2 && ! $valid) {
            $this->fail('APM alur baru hanya dicatat setelah verifikasi; koreksi pembayaran memerlukan proses terpisah.');
        }
        if (! preg_match('/^[A-Za-z0-9][A-Za-z0-9\/._-]{4,59}$/D', $apm)) {
            $this->fail('Nomor APM 5–60 karakter, huruf/angka/._-/ saja.');
        }
        foreach ($this->state['terms'] as $x) {
            if ($valid && $x['id'] !== $id && $x['apmStatus'] === 'Valid' && strtoupper($x['apm']) === strtoupper($apm)) {
                $this->fail('Nomor APM sudah digunakan.');
            }
            if (! $valid && $x['spkId'] === $t['spkId'] && $x['number'] > $t['number']) {
                $this->fail('APM tidak dapat dibatalkan setelah termin berikutnya dibuat.');
            }
        }
        $t['apm'] = $apm;
        $t['apmStatus'] = $valid ? 'Valid' : 'Perlu Koreksi';
        if (($t['workflowVersion'] ?? 1) >= 2) {
            $value = (float) bcsub((string) $this->paymentDue($t), (string) $t['paid'], 2);
            if ($value <= 0) {
                $this->fail('Tagihan sudah lunas.');
            }
            $t['paid'] = $this->paymentDue($t);
            $t['paymentHistory'][] = ['amount' => $value, 'ref' => $apm, 'at' => now()->toISOString(), 'actor' => $this->state['actorUserId'] ?? '', 'source' => 'APM'];
        }
        if ($partial) {
            $t['paymentRequest']['status'] = 'Dibayar';
            $t['paymentRequest']['apm'] = $apm;
            $t['paymentRequest']['paidAt'] = now()->toISOString();
            $t['paymentRequest']['paidBy'] = $this->state['actorUserId'];
            $t['paymentRequest']['documentsAtPayment'] = isset($t['scan']) ? 'OK' : 'NOK';
        }
        if ($financePayment) {
            $t['financePayment']['status'] = 'Dibayar';
            $t['financePayment']['documentsAtPayment'] = isset($t['scan']) ? 'OK' : 'NOK';
            $t['financePayment']['kasbonId'] = $t['kasbon']['id'];
            $t['financePayment']['transferFileId'] = $t['transferProof']['id'];
        }
        $this->put('terms', $t);
        $this->log('APM dicatat', $apm, '/termin/'.$id);

        return null;
    }

    private function recordPayment(string $id, mixed $amount, string $ref): null
    {
        $this->finance();
        $t = $this->record('terms', $id);
        $value = $this->number($amount);
        $ref = $this->text($ref, 300);
        if ($t['status'] !== 'Disetujui' || $t['apmStatus'] !== 'Valid') {
            $this->fail('Pembayaran membutuhkan approval lengkap dan APM valid.');
        }
        if ($value <= 0 || abs($value * 100 - round($value * 100)) > 0.000001 || ! $ref || bccomp(bcadd((string) $t['paid'], (string) $value, 2), (string) $this->paymentDue($t), 2) > 0) {
            $this->fail('Nominal pembayaran tidak valid/melebihi outstanding atau referensi kosong.');
        }
        $t['paid'] = (float) bcadd((string) $t['paid'], (string) $value, 2);
        $t['paymentHistory'][] = ['amount' => $value, 'ref' => $ref, 'at' => now()->toISOString()];
        $this->put('terms', $t);
        $this->log('Pembayaran dicatat', $ref, '/termin/'.$id);

        return null;
    }

    private function attestBapp(string $id, string $no, ?string $date = null): null
    {
        $this->admin();
        $b = $this->record('bapps', $id);
        $t = $this->record('terms', $b['termId']);
        $early = self::earlyBapp($b);
        if (self::requiresBarp($t) && ! self::barpCurrent($t)) {
            $this->fail('Sahkan BA RP sesuai data tersimpan sebelum mengesahkan BA PP.');
        }
        if ($b['status'] === 'Sah' || ($t['type'] !== 'Final' && ($b['completionPolicy'] ?? '') !== 'barp-each-payment-v2') || ($early ? ! self::bappStatusAllowed($t) : ($t['status'] !== 'Disetujui' || count($t['approvals']) !== $this->approvalCount($t)))) {
            $this->fail('BA PP terkunci atau BA RP belum siap.');
        }
        if ($early) {
            $spk = $this->record('spks', $t['spkId']);
            $deal = $this->record('deals', $spk['dealId']);
            $pp = $this->record('projects', $deal['projectId']);
            if ($spk['status'] !== 'Sah' || $deal['status'] !== 'Sah' || $pp['status'] !== 'Sah' || empty($t['barp']) || $this->termTotal($t) <= 0) {
                $this->fail('PP, BA KH, SPK Sah dan BA RP tersimpan wajib sebelum pengesahan BA PP.');
            }
            BarpTemplate::save($this->state, $t, $t, true);
            $b['source'] = self::bappBasis($t);
            $b['attestedBy'] = $this->state['actorUserId'] ?? '';
            $b['attestedAt'] = now()->toISOString();
        }
        if ($date !== null || self::requiresBarp($t)) {
            $selected = $date ?? ($b['date'] ?? '');
            if (! DocumentIssuance::calendar($selected)) {
                $this->fail('Isi tanggal dokumen BA PP yang valid.');
            }
            $b['date'] = $selected;
        }
        $this->required(['no' => $no], ['no']);
        $b['no'] = trim($no);
        $b['evidence'] ??= '';
        $b['status'] = 'Sah';
        $this->put('bapps', $b);
        $this->log('BA PP difinalisasi', $b['no'], '/ba-pp/'.$id);

        return null;
    }

    private function releasable(array $b): array
    {
        $t = $this->record('terms', $b['termId']);
        if ($b['status'] !== 'Sah' || $t['type'] !== 'Final' || $t['status'] !== 'Disetujui' || count($t['approvals']) !== $this->approvalCount($t)) {
            $this->fail('BA PP sah dan approval Final lengkap wajib.');
        }

        return $t;
    }

    private function releaseVolume(string $id, array $quantities): null
    {
        $this->admin();
        $b = $this->record('bapps', $id);
        $t = $this->releasable($b);
        $d = $this->record('deals', $this->record('spks', $t['spkId'])['dealId']);
        $total = 0;
        foreach ($quantities as $rowId => $q) {
            $r = collect($d['rows'])->firstWhere('rowId', $rowId);
            if (! $r) {
                $this->fail('Item pelepasan tidak dikenal.');
            }
            foreach (['m', 's'] as $c) {
                $v = WholeVolume::number($q[$c] ?? 0);
                if ($v > $this->remaining($t['spkId'], $r, $c)) {
                    $this->fail('Pelepasan melebihi sisa volume belum accepted.');
                }
                $total += $v;
            }
        }
        if ($total <= 0) {
            $this->fail('Pilih volume positif untuk dilepas.');
        }
        foreach ($quantities as $rowId => $q) {
            foreach (['m', 's'] as $c) {
                $b['released'][$rowId][$c] = round(($b['released'][$rowId][$c] ?? 0) + ($q[$c] ?? 0), 3);
            }
        }
        $b['releaseHistory'][] = ['quantities' => $quantities, 'at' => now()->toISOString(), 'actor' => $this->state['role']];
        $this->put('bapps', $b);
        $this->log('Volume dilepas oleh Admin', $b['no'], '/ba-pp/'.$id);

        return null;
    }

    private function createContinuation(string $bappId, string $no, array $allocations, string $notes, ?string $id): string
    {
        $this->admin();
        $b = $this->record('bapps', $bappId);
        $t = $this->releasable($b);
        if (! $b['releaseHistory']) {
            $this->fail('Otorisasi pelepasan volume wajib.');
        }
        $no = $this->text($no, 150);
        $notes = $this->text($notes);
        if (($this->state['schema'] ?? 1) < 2 && (! $no || collect($this->state['projects'])->contains(fn ($p) => mb_strtolower($p['no']) === mb_strtolower($no)))) {
            $this->fail('No PP Baru harus diisi manual dan unik.');
        }
        $parent = $this->record('projects', $this->record('deals', $this->record('spks', $t['spkId'])['dealId'])['projectId']);
        if (($this->state['schema'] ?? 1) >= 2) {
            $no = $this->nextProjectNumber(array_merge($parent, ['unit' => $parent['unit'] === 'Operation' ? 'Operation' : 'Konstruksi']));
        }
        $root = $this->record('projects', $parent['rootId']);
        $budget = '0';
        $total = 0;
        foreach ($allocations as $rowId => $q) {
            $r = collect($root['boq'])->firstWhere('id', $rowId);
            if (! $r) {
                $this->fail('Item alokasi tidak dikenal.');
            }
            foreach (['m', 's'] as $c) {
                $v = WholeVolume::number($q[$c] ?? 0);
                $used = 0;
                foreach ($this->state['projects'] as $p) {
                    if (($p['sourceBapp'] ?? '') === $bappId) {
                        $used += $p['allocations'][$rowId][$c] ?? 0;
                    }
                }
                if ($v > round(($b['released'][$rowId][$c] ?? 0) - $used, 3) || $v > $this->ledger($root['id'], $rowId, $c)['available']) {
                    $this->fail('Volume lanjutan melebihi volume dilepas yang masih tersedia.');
                }
                $total += $v;
                $part = $this->product($v, $r[$c] ?? 0);
                $budget = bcadd($budget, ($this->state['schema'] ?? 1) >= 3 ? (string) WholeRupiah::round($part) : $part, 6);
            }
        }
        if ($total <= 0) {
            $this->fail('Pilih alokasi volume positif.');
        }
        $id ??= 'pp-'.Str::uuid();
        if ($this->existing('projects', $id)) {
            $this->fail('ID PP sudah digunakan.');
        }
        $p = ['moneyPolicy' => ($this->state['schema'] ?? 1) >= 3 ? WholeRupiah::POLICY : null, 'id' => $id, 'no' => $no, 'name' => $parent['name'].' — Lanjutan', 'unit' => $parent['unit'], 'branch' => $parent['branch'], 'projectCode' => $parent['projectCode'], 'budget' => WholeRupiah::round($budget, ($this->state['schema'] ?? 1) >= 3), 'date' => now('Asia/Jakarta')->toDateString(), 'status' => 'Draft', 'parentId' => $parent['id'], 'rootId' => $root['id'], 'sourceBapp' => $bappId, 'allocations' => $allocations, 'intro' => $notes, 'team' => [], 'schedule' => $parent['schedule'], 'costs' => ['mandor' => 0, 'material' => 0, 'bop' => 0, 'permit' => 0], 'risk' => '', 'communication' => '', 'quality' => '', 'boqStatus' => 'Final', 'boq' => [], 'created' => now('Asia/Jakarta')->toDateString()];
        if (($this->state['schema'] ?? 1) >= 2) {
            $p = array_merge($p, ['workflowVersion' => 2, 'unit' => $parent['unit'] === 'Operation' ? 'Operation' : 'Konstruksi', 'pmUserId' => $parent['pmUserId'] ?? '', 'managerUserId' => $parent['managerUserId'] ?? '', 'approvals' => [], 'approvalHistory' => []]);
            if (($this->state['schema'] ?? 1) >= 3) {
                $p['workflowVersion'] = 3;
                $p['approvalScheme'] = $parent['unit'] === 'Operation' ? 'operation-v1' : 'project-support-first';
                $p['approverUserIds'] = $parent['approverUserIds'] ?? $parent['paymentApproverUserIds'] ?? [];
                $p['contractBundle'] = ['version' => 1, 'submissions' => []];
                $p['continuationNotes'] = $notes;
                $p['schedule'] = array_fill(0, 5, ['days' => 1]);
                $p['documentDatePolicy'] = DocumentIssuance::POLICY;
                $p['issueDate'] = now('Asia/Jakarta')->toDateString();
                $p['workStartDate'] = '';
                $p = ProjectPlanTemplate::apply($p, false);
                $owners = [];
                $budgetKhs = array_column($this->state['khs'], null, 'id');
                foreach ($root['boq'] as $row) {
                    if (isset($allocations[$row['id']])) {
                        $owners[] = ['rowId' => $row['id'], 'code' => $budgetKhs[$row['khsId']]['code'] ?? $row['khsId'], 'name' => $budgetKhs[$row['khsId']]['name'] ?? '', 'unit' => $budgetKhs[$row['khsId']]['unit'] ?? '', 'm' => $row['m'], 's' => $row['s'], 'qm' => $row['m'] === null ? 0 : $allocations[$row['id']]['m'], 'qs' => $row['s'] === null ? 0 : $allocations[$row['id']]['s']];
                    }
                }
                $p = ProjectPlanBudget::apply($p, $owners, false, true);
                $actor = $this->existing('users', $this->state['actorUserId'] ?? '') ?? [];
                $p['preparedBy'] = ['userId' => $actor['id'] ?? '', 'name' => $actor['name'] ?? '', 'nik' => $actor['nik'] ?? '', 'role' => $this->state['role'], 'at' => now()->toISOString()];
                $p['preparedBy']['job'] = trim($actor['jabatan'] ?? '');
            }
        }
        $this->put('projects', $p);
        $this->log('PP lanjutan dibuat · volume reserved', $no.' ← '.$parent['no'], '/project-plan/'.$id);

        return $id;
    }

    private function updateKhs(array $input, bool $remove): null
    {
        $this->admin();
        $old = $this->existing('khs', $input['id'] ?? '');
        if ($remove || ! $old) {
            abort_unless($this->state['role'] === 'Superadmin', 403, 'Tambah/hapus KHS hanya Superadmin.');
        }
        if ($remove) {
            foreach ($this->state['projects'] as $p) {
                if (collect($p['boq'])->contains('khsId', $input['id'])) {
                    $this->fail('KHS pernah digunakan; nonaktifkan untuk menjaga riwayat.');
                }
            }
            $this->state['khs'] = array_values(array_filter($this->state['khs'], fn ($k) => $k['id'] !== $input['id']));
        } else {
            $this->required($input, ['code', 'name', 'unit', 'package']);
            foreach ($this->state['khs'] as $k) {
                if ($k['id'] !== $input['id'] && $k['code'] === $input['code'] && $k['package'] === $input['package']) {
                    $this->fail('Designator/paket sudah ada.');
                }
            }
            if (($input['m'] ?? null) === null && ($input['s'] ?? null) === null) {
                $this->fail('Minimal satu komponen harga wajib.');
            }
            foreach (['m', 's'] as $c) {
                if (($input[$c] ?? null) !== null) {
                    $this->number($input[$c]);
                }
            }
            $k = $input;
            $k['active'] = (bool) ($k['active'] ?? true);
            $k['version'] = ($old['version'] ?? 0) + 1;
            $k['history'] = $old['history'] ?? [];
            $k['history'][] = ['at' => now()->toISOString(), 'actor' => $this->state['role'], 'm' => $k['m'], 's' => $k['s']];
            $this->put('khs', $k);
            foreach ($this->state['projects'] as &$p) {
                if ($p['boqStatus'] === 'Review') {
                    foreach ($p['boq'] as &$r) {
                        if ($r['khsId'] === $k['id']) {
                            $r['reviewed'] = false;
                            $r['m'] = $k['m'];
                            $r['s'] = $k['s'];
                            $r['version'] = $k['version'];
                        }
                    }
                }
            }
            unset($p, $r);
        }
        $this->log($remove ? 'Master KHS dihapus' : 'Master KHS diperbarui', $input['code'] ?? '', '/master-khs');

        return null;
    }

    private function saveUser(array $u, bool $remove): null
    {
        abort_unless($this->state['role'] === 'Superadmin', 403, 'Manajemen pengguna hanya Superadmin.');
        $this->required($u, ['name', 'email', 'role']);
        $this->enum($u['role'], self::ROLES);
        foreach ($this->state['projects'] as $project) {
            foreach (['pmUserId' => 'PM Konstruksi', 'managerUserId' => 'Manager Konstruksi'] as $key => $role) {
                if (($project[$key] ?? '') === ($u['id'] ?? '') && ($remove || empty($u['active']) || $u['role'] !== $role)) {
                    $this->fail('Pengguna masih ditugaskan pada PP; penugasan tidak boleh diputus.');
                }
            }
        }
        if (! filter_var($u['email'], FILTER_VALIDATE_EMAIL)) {
            $this->fail('Email tidak valid.');
        }
        foreach ($this->state['users'] as $x) {
            if ($x['id'] !== $u['id'] && mb_strtolower($x['email']) === mb_strtolower($u['email'])) {
                $this->fail('Email sudah digunakan.');
            }
        }
        if ($remove) {
            $this->state['users'] = array_values(array_filter($this->state['users'], fn ($x) => $x['id'] !== $u['id']));
        } else {
            $u['active'] = (bool) ($u['active'] ?? true);
            $this->put('users', $u);
        }
        $this->log('Pengguna demo '.($remove ? 'dihapus' : 'disimpan'), $u['name'], '/pengaturan?tab=users');

        return null;
    }

    private function saveProfile(string $name, string $email): null
    {
        $name = $this->text($name, 200);
        $email = $this->text($email, 254);
        if (! $name || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $this->fail('Nama/email profil wajib valid.');
        }
        $this->state['profile'] = ['name' => $name, 'email' => $email];
        $this->log('Profil diperbarui', $name, '/pengaturan');

        return null;
    }

    private function changeRole(string $role): null
    {
        $this->state['role'] = $this->enum($role, self::ROLES);
        if (($this->state['schema'] ?? 1) >= 2) {
            $this->state['actorUserId'] = collect($this->state['users'])->first(fn ($u) => $u['active'] && $u['role'] === $role)['id'] ?? '';
        }

        return null;
    }

    public function load(array $state): self
    {
        $this->state = $state;

        return $this;
    }
}
