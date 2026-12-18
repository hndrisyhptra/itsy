<?php

namespace App\Services;

use Illuminate\Support\Arr;

final class PaymentCancellation
{
    public const MESSAGE = 'Pembayaran sudah Cancel. Pengajuan ini hanya tersedia sebagai riwayat.';

    public const ROLES = ['Superadmin', 'Admin Area'];

    public static function plan(array $state, array $term): array
    {
        $spk = collect($state['spks'])->firstWhere('id', $term['spkId']);
        $deal = collect($state['deals'])->firstWhere('id', $spk['dealId']);
        $project = collect($state['projects'])->firstWhere('id', $deal['projectId']);
        $deals = array_values(array_filter($state['deals'], fn ($d) => $d['projectId'] === $project['id']));
        $dealIds = array_fill_keys(array_column($deals, 'id'), true);
        $orders = array_values(array_filter($state['spks'], fn ($v) => isset($dealIds[$v['dealId']])));
        $orderIds = array_fill_keys(array_column($orders, 'id'), true);
        $bapps = array_values(array_filter($state['bapps'], fn ($b) => $b['termId'] === $term['id']));
        $reason = match (true) {
            $term['status'] === 'Cancel' => self::MESSAGE,
            $project['status'] !== 'Sah' || isset($project['headApprovalReopen']) => 'PP harus Sah dan tidak sedang memakai koreksi khusus.',
            ($project['workflowVersion'] ?? 1) < 2 || ($project['unit'] === 'Operation' && ! WorkUnitAccess::operation($project)) => 'Alur PP historis ini tidak mendukung revisi melalui Cancel Pembayaran.',
            ! empty($project['parentId']) || collect($state['projects'])->contains(fn ($p) => ($p['parentId'] ?? '') === $project['id']) => 'Paket terkait PP lanjutan tidak dapat dikembalikan melalui Cancel Pembayaran.',
            collect($state['terms'])->contains(fn ($t) => $t['id'] !== $term['id'] && isset($orderIds[$t['spkId']]) && $t['status'] !== 'Cancel') => 'PP memiliki pengajuan pembayaran lain. Revisi paket ditahan untuk melindungi pengajuan tersebut.',
            self::recorded($term) || collect($bapps)->contains(fn ($b) => ! empty($b['released']) || ! empty($b['releaseHistory'])) => 'Pembayaran dengan realisasi, bukti transfer, atau pelepasan volume tidak dapat di-Cancel.',
            default => '',
        };

        return [
            'project' => $project, 'deals' => $deals, 'spks' => $orders, 'reason' => $reason,
            'documents' => [$project['id'], $term['id'], ...array_column($deals, 'id'), ...array_column($orders, 'id'), ...array_column($bapps, 'id')],
            'expected' => ['projectId' => $project['id'], 'status' => $term['status'], 'historyCount' => count($term['history'] ?? []), 'kasbonId' => $term['kasbon']['id'] ?? null],
        ];
    }

    private static function recorded(array $t): bool
    {
        return ($t['paid'] ?? 0) > 0 || ! empty($t['apm']) || ($t['apmStatus'] ?? '') === 'Valid'
            || ! empty($t['paymentHistory']) || ! empty($t['transferProof']) || ! empty($t['transferProofHistory'])
            || ! empty($t['financePayment']['settledAt']) || ($t['financePayment']['status'] ?? '') === 'Dibayar'
            || ($t['paymentRequest']['status'] ?? '') === 'Dibayar';
    }

    public static function assertExpected(array $plan, array $expected, string $reason): void
    {
        abort_if($plan['reason'] !== '', 422, $plan['reason']);
        abort_unless(Arr::sortRecursive($plan['expected']) === Arr::sortRecursive($expected), 409, 'Data pembayaran berubah. Muat ulang sebelum Cancel.');
        abort_if(trim($reason) === '' || mb_strlen($reason) > 1000, 422, 'Isi alasan Cancel maksimal 1000 karakter.');
    }

    public static function archiveGuard(array $state, string $command, array $args): void
    {
        $id = match ($command) {
            'saveTerm', 'submitFinanceTerm', 'attestBarp' => $args[0]['id'] ?? '',
            'adoptApprovalOrder' => ($args[0] ?? '') === 'terms' ? ($args[1] ?? '') : '',
            'attestBapp', 'releaseVolume', 'createContinuation' => collect($state['bapps'])->firstWhere('id', $args[0] ?? '')['termId'] ?? '',
            'routeLegacyFinance' => null,
            'saveBarm', 'saveBappm', 'saveIfProject', 'saveIfProjectDetail', 'saveReceipt', 'saveReceiptEvidence', 'saveBaEvidence', 'removeBaEvidenceFile', '_attachBaEvidenceFile', 'resetPaymentApproval', 'prepareBapp', 'adoptFinancePayment', '_issueKasbon', '_submitSettlementKasbon', '_attachTransferProof',
            'decideFinancePayment', 'requestPartialPayment', 'verifyPartialPayment', 'payPartialPayment', 'decide', 'recordApm', 'settleFinancePayment',
            'updatePaymentApm', 'setKasbonPrintSigner', 'decideLegacySettlementReview', 'recordPayment', 'verifyTermScan', '_attachTermScan',
            '_attachTermWorkEvidence', 'removeTermWorkEvidence' => $args[0] ?? '',
            default => '',
        };
        if ($id === '') {
            return;
        }
        $ids = array_fill_keys($id === null ? array_column($args[0], 'id') : [$id], true);
        foreach ($state['terms'] as $term) {
            abort_if(isset($ids[$term['id']]) && $term['status'] === 'Cancel', 422, self::MESSAGE);
        }
    }
}
