<?php

namespace App\Services;

use Illuminate\Validation\ValidationException;

/** Ephemeral, actor/workspace-bound proof of the exact Draft package the editor loaded. No SQL or writes. */
final class ProjectDraftSyncVersion
{
    public static function issue(array $state, string $workspace, int $revision, string $actor): array
    {
        if (! in_array($state['role'], ['Admin Konstruksi', 'Admin Operation', 'Superadmin'], true)) {
            return $state;
        }
        $deals = $orders = $terms = $children = [];
        foreach ($state['deals'] as $d) {
            $deals[$d['projectId']][] = $d;
        }
        foreach ($state['spks'] as $v) {
            $orders[$v['dealId']][] = $v;
        }
        foreach ($state['terms'] as $t) {
            if (($t['status'] ?? '') !== 'Cancel') {
                $terms[$t['spkId']] = true;
            }
        }
        foreach ($state['projects'] as $p) {
            if (! empty($p['parentId'])) {
                $children[$p['parentId']] = true;
            }
        }
        foreach ($state['projects'] as &$p) {
            unset($p['draftSyncBase']);
            $ds = $deals[$p['id']] ?? [];
            if (! self::editable($p) || count($ds) !== 1 || $ds[0]['status'] !== 'Draft' || isset($children[$p['id']])) {
                continue;
            }
            $vs = $orders[$ds[0]['id']] ?? [];
            if (count($vs) > 1 || ($vs && ($vs[0]['status'] !== 'Draft' || isset($terms[$vs[0]['id']])))) {
                continue;
            }
            $p['draftSyncBase'] = ['version' => 1, 'revision' => $revision, 'signature' => self::signature($workspace, $actor, $revision, $p, $ds, $vs)];
        }
        unset($p);

        return $state;
    }

    public static function matches(array $state, array $input, string $workspace, int $currentRevision, string $actor): bool
    {
        $submit = $input['command'] === 'submitProjectBundle' && isset($input['args'][1]['spk']);
        $sync = $input['command'] === 'saveProjectBundle' && ($input['args'][1] ?? null) === false && ($input['args'][2] ?? false) === true;
        if ((! $sync && ! $submit) || $input['revision'] > $currentRevision) {
            return false;
        }
        $base = $submit ? ($input['args'][1]['draftSyncBase'] ?? null) : ($input['args'][0]['draftSyncBase'] ?? null);
        if (! is_array($base) || ($base['version'] ?? null) !== 1 || ! is_int($base['revision'] ?? null) || $base['revision'] < 0 || $base['revision'] > $input['revision'] || ! is_string($base['signature'] ?? null) || ! preg_match('/^[a-f0-9]{64}$/D', $base['signature'])) {
            return false;
        }
        $p = collect($state['projects'])->firstWhere('id', $submit ? $input['args'][0] : ($input['args'][0]['id'] ?? ''));
        if (! $p || ! self::editable($p)) {
            return false;
        }
        try {
            [$deal,$orders] = ProjectDraftSync::guard($state, $p);
        } catch (ValidationException) {
            return false;
        }

        return hash_equals(self::signature($workspace, $actor, $base['revision'], $p, [$deal], $orders), $base['signature']);
    }

    private static function editable(array $p): bool
    {
        return ($p['workflowVersion'] ?? 1) >= 3 && PrototypeDomain::usesContractBundle($p) && empty($p['parentId']) && $p['rootId'] === $p['id']
            && in_array($p['status'], ['Draft', 'Dikembalikan', 'Ditolak'], true) && empty($p['approvals']) && empty($p['headApprovalReopen']);
    }

    private static function signature(string $workspace, string $actor, int $revision, array $p, array $deals, array $orders): string
    {
        unset($p['draftSyncBase']);
        $body = ['purpose' => 'area3-draft-sync-version-v1', 'workspace' => $workspace, 'actor' => $actor, 'revision' => $revision, 'project' => $p, 'deals' => $deals, 'spks' => $orders];

        return hash_hmac('sha256', json_encode(self::canonical($body), JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), (string) config('app.key'));
    }

    private static function canonical(mixed $value): mixed
    {
        if (! is_array($value)) {
            return $value;
        }
        if (! array_is_list($value)) {
            ksort($value, SORT_STRING);
        }
        foreach ($value as &$v) {
            $v = self::canonical($v);
        }

        return $value;
    }
}
