<?php

namespace App\Services;

/** Bounded non-PII command proof; the durable SQL receipt remains authoritative. */
final class WorkflowCommandReceipt
{
    public const KEY = '_commandReceipts';

    public const LIMIT = 64;

    public static function hash(array $input): string
    {
        $body = ['command' => $input['command'], 'args' => $input['args'], 'result_id' => $input['result_id'] ?? null];

        return hash('sha256', json_encode(self::canonical($body), JSON_THROW_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION));
    }

    private static function canonical(mixed $value): mixed
    {
        if (! is_array($value)) {
            return $value;
        }
        if (! array_is_list($value)) {
            ksort($value, SORT_STRING);
        }
        foreach ($value as &$item) {
            $item = self::canonical($item);
        }

        return $value;
    }

    public static function target(string $command, array $args): ?array
    {
        $collection = match ($command) {
            'saveProject', 'saveProjectBundle', 'submitProjectBundle', 'decideProject' => 'projects',
            'saveDeal' => 'deals',
            'saveSpk', 'saveSpkFinance' => 'spks',
            'saveBarm', 'saveBappm', 'saveIfProject', 'saveIfProjectDetail', 'saveReceipt', 'saveReceiptEvidence', 'saveBaEvidence', 'removeBaEvidenceFile', 'cancelPayment', 'saveTerm', 'submitFinanceTerm', 'decide', 'decideFinancePayment', 'attestBarp', 'prepareBapp', 'settleFinancePayment', 'recordApm', 'recordPayment', 'updatePaymentApm' => 'terms',
            'attestBapp' => 'bapps',
            default => null,
        };
        $value = $args[0] ?? null;
        $id = is_array($value) ? ($value['id'] ?? null) : $value;

        return $collection && is_string($id) && $id !== '' ? ['collection' => $collection, 'documentId' => $id] : null;
    }

    public static function remember(array &$state, array $input, string $hash, string $workspace, int $resultingRevision): void
    {
        $target = self::target($input['command'], $input['args']);
        if (! $target) {
            return;
        }
        $state[self::KEY][$input['request_id']] = $target + [
            'requestId' => $input['request_id'], 'command' => $input['command'], 'actorUserId' => $state['actorUserId'],
            'draftSave' => in_array($input['command'], ['saveProject', 'saveProjectBundle'], true) && ($input['args'][1] ?? false) === false,
            'workspaceId' => $workspace, 'payloadHash' => $hash, 'expectedRevision' => $input['revision'], 'resultingRevision' => $resultingRevision,
        ];
        $state[self::KEY] = array_slice($state[self::KEY], -self::LIMIT, null, true);
    }

    public static function assertReplay(array $state, array $input, string $hash, string $workspace): void
    {
        $proof = $state[self::KEY][$input['request_id']] ?? null;
        if (! $proof) {
            return;
        } // Historical receipts retain their existing command-specific checks.
        abort_unless($proof['workspaceId'] === $workspace && $proof['actorUserId'] === $state['actorUserId']
            && $proof['command'] === $input['command'] && self::target($input['command'], $input['args']) === ['collection' => $proof['collection'], 'documentId' => $proof['documentId']] && hash_equals($proof['payloadHash'], $hash), 409, 'UUID transaksi sudah digunakan untuk isi atau dokumen berbeda.');
    }

    public static function confirm(array $proofs, array $visible, ?object $receipt, array $request, string $workspace, string $actor, int $revision): ?array
    {
        $proof = $proofs[$request['request_id']] ?? [];
        $collection = self::target($request['command'], [$request['document_id']])['collection'] ?? null;
        $document = $collection ? collect($visible[$collection])->firstWhere('id', $request['document_id']) : null;
        if (! $receipt || ! $collection || ($proof['workspaceId'] ?? '') !== $workspace || ($proof['actorUserId'] ?? '') !== $actor
            || ($proof['command'] ?? '') !== $request['command'] || $receipt->command_name !== $request['command']
            || ($proof['documentId'] ?? '') !== $request['document_id'] || ($proof['collection'] ?? '') !== $collection
            || ($proof['requestId'] ?? '') !== $receipt->request_uuid
            || ($proof['expectedRevision'] ?? null) !== (int) $receipt->expected_revision || (int) $receipt->expected_revision !== $request['expected_revision']
            || ($proof['resultingRevision'] ?? null) !== (int) $receipt->resulting_revision || $receipt->resulting_revision <= $receipt->expected_revision || $receipt->resulting_revision > $revision
            || ! $document) {
            return null;
        }

        if (($proof['draftSave'] ?? false) && ($document['draftSaveReceipt']['requestId'] ?? '') !== $receipt->request_uuid) {
            return null; // Draft saves keep the existing latest-save-only confirmation policy.
        }

        return ['requestId' => $receipt->request_uuid, 'command' => $request['command'], 'documentId' => $request['document_id'], 'collection' => $collection,
            'expectedRevision' => (int) $receipt->expected_revision, 'resultingRevision' => (int) $receipt->resulting_revision];
    }
}
