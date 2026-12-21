<?php

namespace App\Services;

use App\Models\PrototypeWorkspace;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PrototypeWorkspaceService
{
    private ?WorkflowCommandTiming $timing = null;

    public function timingHeader(): string
    {
        return $this->timing?->header() ?? '';
    }

    public const SCENARIOS = ['overview', 'A', 'B', 'C', 'D', 'E'];

    public function scenario(string $name): array
    {
        if (! in_array($name, self::SCENARIOS, true)) {
            throw ValidationException::withMessages(['scenario' => 'Skenario tidak dikenal.']);
        }

        $state = PrototypeDomain::upgradeState(json_decode(file_get_contents(database_path('demo/'.$name.'.json')), true, 512, JSON_THROW_ON_ERROR));
        // These are explicitly synthetic assignee choices for demo checkpoints only.
        foreach ($state['projects'] as &$project) {
            $project['pmUserId'] = 'user-1';
            $project['managerUserId'] = 'user-2';
            if ($name === 'A' && $project['id'] === 'pp-1') {
                $project['status'] = 'Draft';
                $project['unit'] = 'Konstruksi';
            }
        }
        unset($project);
        foreach ($state['terms'] as &$term) {
            if (in_array($term['status'], ['Draft', 'Diajukan', 'Dikembalikan'], true) && count($term['approvals']) < 2) {
                $term['workflowVersion'] = 2;
                $term['pmUserId'] = 'user-1';
                $term['managerUserId'] = 'user-2';
            }
        }
        unset($term);

        return $state;
    }

    public function workspace(Request $request): PrototypeWorkspace
    {
        app(AuthenticatedWorkspace::class)->account();
        $key = hash('sha256', 'area3-authenticated-workflow-v1');

        $existing = PrototypeWorkspace::runtimeQuery()->where('owner_key', $key)->first();
        if ($existing) {
            return $existing;
        }
        $state = array_fill_keys(['projects', 'deals', 'spks', 'terms', 'bapps', 'events', 'khs', 'users', 'branches'], []);
        $state += ['schema' => 3, 'role' => 'Admin Konstruksi', 'profile' => ['name' => '', 'email' => ''],
            'settings' => ['ppNumberFormat' => PrototypeDomain::DEFAULT_PP_NUMBER_FORMAT, 'nextPpSequence' => 1]];
        $state['generation'] = 'accounts-'.Str::uuid();
        $state['scenario'] = 'Ruang kerja akun';
        $state['lastSaved'] = now()->toISOString();

        return DB::transaction(function () use ($key, $state) {
            $workspace = PrototypeWorkspace::firstOrCreate(['owner_key' => $key], ['state' => app(AuthenticatedWorkspace::class)->bind($state), 'revision' => 0]);
            app(RelationalWorkflowStore::class)->activate($workspace);

            return $workspace->fresh();
        });
    }

    public function payload(PrototypeWorkspace $workspace, ?array $state = null, ?array $confirmation = null): array
    {
        $account = app(AuthenticatedWorkspace::class)->account();

        $source = $state ?? app(RelationalWorkflowStore::class)->read($workspace, $account['branchIds'], $account['workUnits'], $account);
        $proofs = $source[WorkflowCommandReceipt::KEY] ?? [];
        unset($source[WorkflowCommandReceipt::KEY]);
        $visible = app(AuthenticatedWorkspace::class)->visible($source, $state === null);
        $visible = ProjectDraftSyncVersion::issue($visible, $workspace->id, $workspace->revision, $account['id']);

        $payload = ['state' => $visible, 'revision' => $workspace->revision, 'csrf' => csrf_token()];
        if ($confirmation) {
            $payload['confirmation'] = WorkflowCommandReceipt::confirm($proofs, $visible, $confirmation['receipt'], $confirmation['request'], $workspace->id, $account['id'], $workspace->revision);
        }

        return $payload;
    }

    /** Only an absent root Draft can be added to the current locked workspace. */
    private function canCreateDraftAtCurrentRevision(array $before, array $input, int $currentRevision): bool
    {
        if (($before['schema'] ?? 1) < 3 || $input['revision'] >= $currentRevision
            || ! in_array($input['command'], ['saveProject', 'saveProjectBundle'], true)
            || ($input['args'][1] ?? false) !== false || ($input['args'][2] ?? false) === true) {
            return false;
        }
        $p = $input['args'][0] ?? null;

        return is_array($p) && is_string($p['id'] ?? null) && $p['id'] === ($p['rootId'] ?? null)
            && empty($p['parentId']) && empty($p['sourceBapp']) && empty($p['allocations'])
            && ! collect($before['projects'])->contains('id', $p['id']);
    }

    public function command(PrototypeWorkspace $workspace, array $input, bool $includePayload = true): array
    {
        $budgetPayloadHash = BudgetPidAllocation::hash($input);
        $confirmationHash = WorkflowCommandReceipt::target($input['command'], $input['args']) ? WorkflowCommandReceipt::hash($input) : '';

        $copied = [];
        $this->timing = new WorkflowCommandTiming;
        $responseRow = $responseState = null;
        $committed = false;
        $transaction = function () use ($workspace, $input, $budgetPayloadHash, $confirmationHash, &$copied, &$responseRow, &$responseState) {
            $row = PrototypeWorkspace::runtimeQuery()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            $this->timing->mark('lock');
            $access = app(AuthenticatedWorkspace::class);
            $before = $access->bind(app(RelationalWorkflowStore::class)->read($row));
            $this->timing->mark('load');
            $access->authorize($before, $input['command'], $input['args']);
            $isPaymentCancel = $input['command'] === 'cancelPayment';
            $isCancel = $isPaymentCancel || $input['command'] === 'cancelProject';
            $isReset = in_array($input['command'], ['resetProjectApproval', 'resetPaymentApproval'], true);
            $cancelHash = $isCancel ? hash('sha256', json_encode(Arr::sortRecursive(array_slice($input['args'], 0, 3)), JSON_THROW_ON_ERROR)) : null;
            $resetHash = $isReset ? hash('sha256', json_encode(Arr::sortRecursive(['command' => $input['command'], 'args' => array_slice($input['args'], 0, 3)]), JSON_THROW_ON_ERROR)) : null;
            $replay = DB::table('prototype_audits')->where('workspace_id', $row->id)->where('request_id', $input['request_id'])->first();
            if ($replay) {
                abort_unless($replay->actor_user_id === auth()->id() && $replay->command === $input['command'], 409, 'ID permintaan sudah digunakan.');
                WorkflowCommandReceipt::assertReplay($before, $input, $confirmationHash, $row->id);
                app(BudgetPidAllocation::class)->replay($input, (int) auth()->id());
                if (in_array($input['command'], ['saveDeal', 'saveSpk', 'saveSpkFinance'], true)) {
                    $target = collect($before[$input['command'] === 'saveDeal' ? 'deals' : 'spks'])->firstWhere('id', $input['args'][0]['id'] ?? '');
                    if (! empty($target['masterMandor'])) {
                        app(MandorMaster::class)->assertCommandReplay($input, $budgetPayloadHash);
                    }
                }
                if (in_array($input['command'], ['saveProject', 'saveProjectBundle'], true) && ($input['args'][1] ?? false) === false) {
                    $project = collect($before['projects'])->firstWhere('id', $input['args'][0]['id'] ?? '');
                    $proof = $project['draftSaveReceipt'] ?? null;
                    if ($proof) {
                        abort_unless(($proof['requestId'] ?? '') === $input['request_id'] && ($proof['projectId'] ?? '') === $project['id']
                            && ($proof['actorUserId'] ?? '') === $before['actorUserId'] && ($proof['command'] ?? '') === $input['command']
                            && hash_equals($proof['payloadHash'] ?? '', $budgetPayloadHash), 409, 'Permintaan simpan sudah digunakan atau dokumen telah disimpan kembali. Muat ulang sebelum melanjutkan.');
                    }
                }

                if ($input['command'] === 'submitProjectBundle') {
                    $project = collect($before['projects'])->firstWhere('id', $input['args'][0] ?? '');
                    $submission = $project['contractBundle']['submissions'] ?? [];
                    $proof = $submission ? end($submission) : [];
                    if (isset($input['args'][1]['spk']) || isset($proof['requestId'])) {
                        abort_unless(($proof['requestId'] ?? '') === $input['request_id'] && ($proof['actorUserId'] ?? '') === $before['actorUserId'] && hash_equals($proof['payloadHash'] ?? '', $budgetPayloadHash), 409, 'UUID pengajuan paket sudah digunakan untuk isi atau pengajuan berbeda.');
                    }
                }
                if ($isCancel) {
                    $document = collect($before[$isPaymentCancel ? 'terms' : 'projects'])->firstWhere('id', $input['args'][0] ?? '');
                    $marker = $document['cancellation'] ?? [];
                    abort_unless(($marker['requestId'] ?? '') === $input['request_id'] && hash_equals($marker['payloadHash'] ?? '', $cancelHash) && ($marker['actorUserId'] ?? '') === $before['actorUserId'] && ($marker['role'] ?? '') === $before['role'], 409, 'UUID Cancel sudah digunakan untuk isi atau akun lain.');
                }
                if ($isReset) {
                    $documents = $before[$input['command'] === 'resetProjectApproval' ? 'projects' : 'terms'];
                    $document = collect($documents)->firstWhere('id', $input['args'][0] ?? '');
                    $marker = collect($document['approvalResets'] ?? [])->firstWhere('requestId', $input['request_id']);
                    abort_unless($marker && hash_equals($marker['payloadHash'] ?? '', $resetHash) && $marker['actorUserId'] === $before['actorUserId'] && $marker['role'] === $before['role'], 409, 'UUID pembatalan telah dipakai untuk isi atau akun lain.');
                }

                $responseRow = $row;
                $responseState = $before;
                $this->timing->mark('replay');

                return ['revision' => $row->revision, 'replayed' => true];
            }
            // Creating a genuinely new Draft cannot overwrite an existing document.
            // All numbering, catalog, BOQ, scope and PID guards still run on $before
            // under this lock. Explicit Sync/atomic submit may prove that the exact package
            // is unchanged; other existing edits/approvals keep strict revision checks.
            $sync = $input['command'] === 'saveProjectBundle' && ($input['args'][1] ?? null) === false && ($input['args'][2] ?? false) === true;
            $atomicSubmit = $input['command'] === 'submitProjectBundle' && isset($input['args'][1]['spk']);
            abort_if(($sync || $atomicSubmit) && ! in_array($before['role'], ['Admin Konstruksi', 'Admin Operation', 'Superadmin'], true), 403, 'Pengelolaan paket hanya tersedia bagi Admin unit atau Superadmin.');
            $hasSyncBase = ($sync && isset($input['args'][0]['draftSyncBase'])) || ($atomicSubmit && isset($input['args'][1]['draftSyncBase']));
            $samePackage = $hasSyncBase && ProjectDraftSyncVersion::matches($before, $input, $row->id, $row->revision, $before['actorUserId']);
            if (($hasSyncBase && ! $samePackage) || ($row->revision !== $input['revision'] && ! $samePackage && ! $this->canCreateDraftAtCurrentRevision($before, $input, $row->revision))) {
                throw new HttpResponseException(response()->json($this->payload($row) + ['message' => $atomicSubmit ? 'Versi paket PP/BA KH/SPK berubah. Pilih Muat ulang isian SPK, periksa paket terbaru lalu ajukan kembali. Isian belum ditimpa.' : ($sync ? 'Versi paket PP/BA KH/SPK berubah atau bukti versi belum tersedia. Pilih Muat ulang isian PP, periksa paket terbaru, lalu Sync kembali. Isian belum ditimpa.' : 'Data berubah di tab lain. Muat ulang data terbaru; perubahan tidak ditimpa.')], 409));
            }
            if ($isPaymentCancel) {
                $term = collect($before['terms'])->firstWhere('id', $input['args'][0]);
                $plan = PaymentCancellation::plan($before, $term);
                PaymentCancellation::assertExpected($plan, $input['args'][1], $input['args'][2]);
                abort_unless(DB::table('migrations')->where('migration', '2026_12_16_000001_allow_cancelled_payments')->exists(), 503, 'Cancel Pembayaran memerlukan migration terbaru.');
                abort_if(DB::table('upload_tasks')->where('workspace_id', $row->id)->whereIn('document_id', $plan['documents'])->whereIn('status', ['queued', 'processing'])->exists(), 422, 'Tunggu upload terkait selesai sebelum Cancel Pembayaran.');
                $termSql = app(RelationalWorkflowStore::class)->id($row->id, 'terms', $term['id']);
                abort_if(DB::table('apm_settlements')->where('term_id', $termSql)->exists()
                    || DB::table('finance_private_files')->where('workspace_id', $row->id)->where('term_id', $termSql)->where('kind', 'transfer-proof')->exists(), 422, 'Realisasi pembayaran atau bukti transfer sudah tersimpan.');
                $input['args'] = [...array_slice($input['args'], 0, 3), ['requestId' => $input['request_id'], 'payloadHash' => $cancelHash]];
            } elseif ($isCancel) {
                $document = collect($before['projects'])->firstWhere('id', $input['args'][0] ?? '');
                abort_unless($document, 404);
                $plan = ProjectCancellation::plan($before, $document);
                abort_unless($plan['own'], 403, 'Akun tidak berwenang Cancel paket unit ini.');
                abort_if($plan['reason'] !== '', 422, $plan['reason']);
                abort_if(DB::table('upload_tasks')->where('workspace_id', $row->id)->whereIn('document_id', $plan['documentIds'])->whereIn('status', ['queued', 'processing'])->exists(), 422, 'Tunggu seluruh upload paket selesai sebelum Cancel.');
                $input['args'] = [...array_slice($input['args'], 0, 3), ['requestId' => $input['request_id'], 'payloadHash' => $cancelHash]];
            }
            if ($isReset) {
                $projectReset = $input['command'] === 'resetProjectApproval';
                $document = collect($before[$projectReset ? 'projects' : 'terms'])->firstWhere('id', $input['args'][0] ?? '');
                abort_unless($document, 404);
                $resetPlan = ApprovalReset::plan($before, $document, $projectReset);
                abort_unless($resetPlan['own'], 403, 'Hanya pemilik persetujuan aktif yang dapat membatalkannya.');
                abort_if($resetPlan['reason'] !== '', 422, $resetPlan['reason']);
                abort_if(DB::table('upload_tasks')->where('workspace_id', $row->id)->whereIn('document_id', $resetPlan['documentIds'])->whereIn('status', ['queued', 'processing'])->exists(), 422, 'Tunggu upload terkait selesai sebelum membatalkan persetujuan.');
                if (! $projectReset) {
                    $termSql = app(RelationalWorkflowStore::class)->id($row->id, 'terms', $document['id']);
                    abort_if(DB::table('apm_settlements')->where('term_id', $termSql)->exists(), 422, 'Realisasi pembayaran sudah tersimpan; pembatalan ditahan.');
                    abort_if(DB::table('finance_private_files')->where('workspace_id', $row->id)->where('term_id', $termSql)->where('kind', 'transfer-proof')->exists(), 422, 'Bukti transfer sudah tersimpan; pembatalan ditahan.');
                }
                $input['args'] = [...array_slice($input['args'], 0, 3), ['requestId' => $input['request_id'], 'payloadHash' => $resetHash]];
            }
            if ($input['command'] === 'routeLegacyFinance') {
                $ids = array_column($input['args'][0], 'id');
                abort_if(DB::table('upload_tasks')->where('workspace_id', $row->id)->whereIn('document_id', $ids)->where('kind', 'transfer-proof')->whereIn('status', ['queued', 'processing'])->exists(), 422, 'Tunggu antrean bukti transfer selesai sebelum memindahkan pengajuan.');
            }
            if ($input['command'] === 'saveProjectBundle' && ($input['args'][2] ?? false) === true) {
                $project = collect($before['projects'])->firstWhere('id', $input['args'][0]['id'] ?? '');
                abort_unless($project, 422, 'Simpan PP sebelum sinkronisasi draf.');
                [$deal, $orders] = ProjectDraftSync::guard($before, $project);
                abort_if(DB::table('upload_tasks')->where('workspace_id', $row->id)->whereIn('document_id', [$project['id'], $deal['id'], ...array_column($orders, 'id')])->whereIn('status', ['queued', 'processing'])->exists(), 422, 'Tunggu seluruh upload paket selesai sebelum sinkronisasi draf.');
            }
            if ($input['command'] === 'submitProjectBundle') {
                unset($input['args'][2]); // Public clients cannot inject the internal validated SPK slot.
                if ($atomicSubmit) {
                    $input['args'][2] = $input['args'][1]['spk'];
                }
                $project = collect($before['projects'])->firstWhere('id', $input['args'][0] ?? '');
                abort_unless($project && PrototypeDomain::usesContractBundle($project), 422, 'Paket PP tidak ditemukan.');
                abort_if(ProjectDraftSync::pending($before, $project), 422, ProjectDraftSync::REQUIRED);
                foreach ($project['contractBundle']['draftReview'] ?? [] as $notes) {
                    abort_if(! empty($notes), 422, 'Periksa penyesuaian harga/volume di BA KH lalu Simpan Draft sebelum Ajukan Paket.');
                }
                $dealIds = collect($before['deals'])->where('projectId', $project['id'])->pluck('id')->all();
                foreach (collect($before['spks'])->whereIn('dealId', $dealIds) as $spk) {
                    app(FinanceDocuments::class)->requirePayee($row, $spk['id']);
                }
                $input['args'][1] = ! empty($project['boqUpload']['id']) ? app(BoqImportStorage::class)->read($row, $project['boqUpload']['id'], $project) : null;
                abort_if(DB::table('upload_tasks')->where('workspace_id', $row->id)->whereIn('document_id', [$project['id'], ...collect($before['spks'])->whereIn('dealId', $dealIds)->pluck('id')->all()])->whereIn('status', ['queued', 'processing'])->exists(), 422, 'Tunggu seluruh upload paket selesai.');
            }
            if (in_array($input['command'], ['saveProject', 'saveProjectBundle'], true)) {
                // Never trust client provenance, comparison prices or an arbitrary file path.
                unset($input['args'][0]['_boqImport']);
                $saved = collect($before['projects'])->firstWhere('id', $input['args'][0]['id'] ?? '');
                // The browser cannot supply or move a proof of a prior committed save.
                unset($input['args'][0]['draftSaveReceipt'], $input['args'][0]['draftSyncBase']);
                if (isset($saved['draftSaveReceipt'])) {
                    $input['args'][0]['draftSaveReceipt'] = $saved['draftSaveReceipt'];
                }
                $input['args'][0] = BudgetPidAllocation::pin($input['args'][0], $saved);
                if (($before['schema'] ?? 1) >= 3 && (! $saved || (($saved['workflowVersion'] ?? 1) >= 3 && in_array($saved['status'], ['Draft', 'Dikembalikan', 'Ditolak'], true)))) {
                    $input['args'][0] = app(BudgetPidReference::class)->prepare($input['args'][0], $saved, $before['branches']);
                } else {
                    unset($input['args'][0]['budgetPidSelection'], $input['args'][0]['_budgetPidReference']);
                }
                if (! empty($input['args'][0]['boqUpload']['id'])) {
                    $project = collect($before['projects'])->firstWhere('id', $input['args'][0]['id'] ?? '');
                    $input['args'][0]['_boqImport'] = app(BoqImportStorage::class)->read($row, $input['args'][0]['boqUpload']['id'], $project);
                }
            }
            if (in_array($input['command'], ['saveSpk', 'saveSpkFinance'], true)) {
                unset($input['args'][0]['_payeeReady']);
                $oldSpk = collect($before['spks'])->firstWhere('id', $input['args'][0]['id'] ?? '');
                if (($input['args'][1] ?? '') === 'attest' && ($input['command'] === 'saveSpkFinance' || ! $oldSpk || ($oldSpk['financialFlow'] ?? '') === 'kasbon-v1')) {
                    abort_unless($oldSpk, 422, 'Simpan Draft SPK dan lengkapi data Mandor sebelum Sahkan SPK.');
                    app(FinanceDocuments::class)->requirePayee($row, $input['args'][0]['id']);
                    $input['args'][0]['_payeeReady'] = true;
                }
            }
            if (in_array($input['command'], ['saveProject', 'saveTerm', 'submitFinanceTerm'], true) && (($input['args'][1] ?? false) || $input['command'] === 'submitFinanceTerm')) {
                $pending = DB::table('upload_tasks')->where('workspace_id', $row->id)->where('document_id', $input['args'][0]['id'] ?? '')
                    ->where('kind', $input['command'] !== 'saveProject' ? 'evidence' : 'boq')->whereIn('status', ['queued', 'processing'])->exists();
                abort_if($pending, 422, 'Tunggu antrean upload dokumen ini selesai sebelum mengajukan approval.');
            }
            if ($input['command'] === 'attestBarp') {
                abort_if(DB::table('upload_tasks')->where('workspace_id', $row->id)->where('document_id', $input['args'][0]['id'])->where('kind', 'evidence')->whereIn('status', ['queued', 'processing'])->exists(), 422, 'Tunggu upload eviden selesai sebelum mengesahkan BA RP.');
            }
            if ($input['command'] === '_submitSettlementKasbon') {
                abort_if(DB::table('upload_tasks')->where('workspace_id', $row->id)->where('document_id', $input['args'][0])->where('kind', 'evidence')->whereIn('status', ['queued', 'processing'])->exists(), 422, 'Tunggu upload eviden selesai sebelum pengajuan kasbon.');
            }
            if (in_array($input['command'], ['recordApm', 'settleFinancePayment'], true) && PrototypeDomain::usesFinancePayment(collect($before['terms'])->firstWhere('id', $input['args'][0]) ?? [])) {
                abort_if(DB::table('upload_tasks')->where('workspace_id', $row->id)->where('document_id', $input['args'][0])->where('kind', 'transfer-proof')->whereIn('status', ['queued', 'processing'])->exists(), 422, 'Tunggu antrean bukti transfer selesai sebelum pelunasan.');
            }
            if (in_array($input['command'], ['settleFinancePayment', 'updatePaymentApm'], true)) {
                abort_unless(DB::table('migrations')->where('migration', '2026_11_16_000001_allow_optional_payment_apm')->exists(), 503, 'Pelunasan dengan APM opsional memerlukan migration terbaru.');
            }
            $domainCommand = $input['command'] === 'saveSpk' && (! $oldSpk || ($oldSpk['financialFlow'] ?? '') === 'kasbon-v1') ? 'saveSpkFinance' : $input['command'];
            if ($input['command'] === 'saveTerm' && ($input['args'][1] ?? false)) {
                $savedTerm = collect($before['terms'])->firstWhere('id', $input['args'][0]['id'] ?? '');
                $savedSpk = collect($before['spks'])->firstWhere('id', $savedTerm['spkId'] ?? '');
                if (($savedSpk['financialFlow'] ?? '') === 'kasbon-v1' || PrototypeDomain::usesFinancePayment($savedTerm ?? [])) {
                    $domainCommand = 'submitFinanceTerm';
                }
            }
            if ($input['command'] === 'saveProjectBundle' || ($input['command'] === 'saveProject' && ! collect($before['projects'])->contains('id', $input['args'][0]['id'] ?? ''))) {
                $domainCommand = 'saveProjectBundle';
            }
            if ($input['command'] === 'createTerm') {
                $domainCommand = 'createSettlementTerm';
            }
            $dealChoice = $input['command'] === 'saveDeal' ? app(MandorMaster::class)->selectForDeal($row, $before, $input) : null;
            if ($domainCommand === 'saveReceiptEvidence') {
                $term = collect($before['terms'])->firstWhere('id', $input['args'][0]);
                app(MandorMaster::class)->assertReceiptEvidence($row, $term['receipt']['mandor'] ?? '', $input['args'][1]);
            }
            $this->timing->mark('validation');
            $state = app(PrototypeDomain::class)->execute($before, $domainCommand, $input['args'], $input['result_id'] ?? null)['state'];
            $this->timing->mark('domain');
            WorkflowCommandReceipt::remember($state, $input, $confirmationHash, $row->id, $row->revision + 1);
            if ($atomicSubmit) {
                foreach ($state['projects'] as &$p) {
                    if ($p['id'] !== $input['args'][0]) {
                        continue;
                    }
                    $last = array_key_last($p['contractBundle']['submissions']);
                    $p['contractBundle']['submissions'][$last] += ['requestId' => $input['request_id'], 'payloadHash' => $budgetPayloadHash, 'actorUserId' => $before['actorUserId']];
                    break;
                }
                unset($p);
            }
            $inheritedMandor = in_array($input['command'], ['saveSpk', 'saveSpkFinance'], true) ? app(MandorMaster::class)->prepareInheritedSpk($row, $state, $before, $input, $copied) : null;

            if (in_array($input['command'], ['saveProject', 'saveProjectBundle'], true) && ($input['args'][1] ?? false) === false) {
                foreach ($state['projects'] as &$project) {
                    if ($project['id'] === $input['args'][0]['id']) {
                        $project['draftSaveReceipt'] = ['requestId' => $input['request_id'], 'projectId' => $project['id'],
                            'actorUserId' => $before['actorUserId'], 'command' => $input['command'], 'payloadHash' => $budgetPayloadHash,
                            'expectedRevision' => $input['revision'], 'resultingRevision' => $row->revision + 1];
                        break;
                    }
                }
                unset($project);
            }
            $budgetPlan = app(BudgetPidAllocation::class)->plan($row, $before, $state, $input, $budgetPayloadHash);
            $newRootDraft = $domainCommand === 'saveProjectBundle' && ! collect($before['projects'])->contains('id', $input['args'][0]['id']);
            $balanceQuery = fn () => DB::table('volume_balances')->join('boq_components as c', 'c.id_boq_component', '=', 'volume_balances.boq_component_id')
                ->join('boq_lines as b', 'b.id_boq', '=', 'c.boq_line_id')->join('project_plans as p', 'p.id_pp', '=', 'b.root_pp_id')
                ->where('p.workspace_id', $row->id)->select('volume_balances.*');
            // New roots and BARM metadata edits cannot move existing stock.
            $trackVolume = ! $newRootDraft && ! in_array($domainCommand, ['saveEvpSignatory', 'saveBarm', 'saveBappm', 'saveIfProject', 'saveIfProjectDetail', 'saveReceipt', 'saveReceiptEvidence', 'saveBaEvidence', '_attachBaEvidenceFile', 'removeBaEvidenceFile'], true);
            $balances = ! $trackVolume ? collect() : $balanceQuery()->get()->keyBy('boq_component_id');
            $row->revision++;
            app(RelationalWorkflowStore::class)->write($row, $state, $before);
            if ($inheritedMandor) {
                app(MandorMaster::class)->persistInheritedSpk($row, $inheritedMandor, $input['request_id'], $budgetPayloadHash);
            }
            if ($dealChoice) {
                app(MandorMaster::class)->auditDealChoice($dealChoice, $input, $budgetPayloadHash);
            }

            app(BudgetPidAllocation::class)->persist($budgetPlan, $row->revision);
            $row->save();
            $beforeHash = hash('sha256', json_encode($before, JSON_THROW_ON_ERROR));
            $afterHash = hash('sha256', json_encode($state, JSON_THROW_ON_ERROR));
            DB::table('prototype_audits')->insert([
                'workspace_id' => $row->id, 'request_id' => $input['request_id'], 'command' => $input['command'],
                'actor_role' => $before['role'], 'actor_user_id' => auth()->id(), 'revision' => $row->revision,
                'before_hash' => $beforeHash,
                'after_hash' => $afterHash, 'created_at' => now(),
            ]);
            $receipt = (string) Str::uuid();
            DB::table('command_receipts')->insert([
                'id_command_receipt' => $receipt, 'request_uuid' => $input['request_id'],
                'actor_user_id' => auth()->id(), 'command_name' => $input['command'],
                'aggregate_type' => 'WORKSPACE', 'aggregate_id' => $row->id,
                'expected_revision' => $input['revision'], 'resulting_revision' => $row->revision,
                'before_sha256' => $beforeHash,
                'after_sha256' => $afterHash, 'created_at' => now(),
            ]);
            foreach ($trackVolume ? $balanceQuery()->get() : [] as $balance) {
                $old = $balances->get($balance->boq_component_id);
                // Opening stock/draft BOQ quantity changes are recorded by the receipt,
                // not presented as transfers between the four ledger buckets.
                if (! $old || bccomp((string) $old->original_quantity, (string) $balance->original_quantity, 3) !== 0) {
                    continue;
                }
                $deltas = [];
                foreach (['available', 'reserved', 'committed', 'accepted'] as $field) {
                    $deltas[$field.'_delta'] = bcsub((string) $balance->$field, (string) ($old->$field ?? 0), 3);
                }
                if (array_filter($deltas, fn ($v) => bccomp($v, '0', 3) !== 0)) {
                    DB::table('volume_movements')->insert($deltas + [
                        'id_volume_movement' => (string) Str::uuid(), 'receipt_id' => $receipt,
                        'boq_component_id' => $balance->boq_component_id, 'movement_type' => 'WORKFLOW',
                        'source_type' => $input['command'], 'source_id' => $row->id, 'created_at' => now(),
                    ]);
                }
            }

            $responseRow = $row;
            $responseState = $state;
            $this->timing->mark('persist');

            return ['revision' => $row->revision];
        };
        try {
            $reply = DB::transaction($transaction, 3);
            $committed = DB::transactionLevel() === 0;
            $this->timing->mark('commit');
            $payload = $includePayload ? $this->payload($responseRow, $responseState) + $reply : $reply;
            $this->timing->mark('response');

            return $payload;
        } finally {
            app(MandorMaster::class)->cleanupCopies($copied);
            $this->timing->finish($input['command'], $input['request_id'], $committed);
        }
    }
}
