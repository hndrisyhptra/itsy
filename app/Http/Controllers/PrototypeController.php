<?php

namespace App\Http\Controllers;

use App\Http\Middleware\ExpireAuthenticatedSession;
use App\Models\PrototypeWorkspace;
use App\Services\PrototypeWorkspaceService;
use App\Services\WorkflowCommandReceipt;
use App\Support\Area3MigrationTarget;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class PrototypeController extends Controller
{
    public function show(Request $request, PrototypeWorkspaceService $service)
    {
        $workspace = $service->workspace($request);
        // Keep browser requests on the page's public origin behind TLS proxies.
        $path = fn (string $name) => $request->getBaseUrl().route($name, [], false);

        return view('prototype', ['boot' => $service->payload($workspace) + [
            'basePath' => $request->getBaseUrl(), 'scenarios' => [],
            'sessionRemainingSeconds' => ExpireAuthenticatedSession::remainingSeconds($request),
            'developerCredit' => config('app.developer_credit'),
            'account' => $request->attributes->get('area3.account'),
            'accountUrls' => ['logout' => $path('logout'), 'manage' => $path('accounts.index'), 'login' => $path('login')],
            'urls' => ['state' => $path('prototype.state'), 'commands' => $path('prototype.commands'), 'csv' => $path('prototype.csv'), 'backup' => $path('prototype.backup')],
        ]]);
    }

    public function state(Request $request, PrototypeWorkspaceService $service)
    {
        $generic = $request->hasAny(['command', 'document_id', 'expected_revision']);
        $input = $request->validate([
            'request_id' => [$generic ? 'required' : 'sometimes', 'required', 'uuid'],
            'project_id' => [$generic ? 'prohibited' : 'required_with:request_id', 'string', 'regex:/^[a-zA-Z0-9-]{3,100}$/D'],
            'command' => [$generic ? 'required' : 'prohibited', 'string', 'max:80'],
            'document_id' => [$generic ? 'required' : 'prohibited', 'string', 'regex:/^[a-zA-Z0-9-]{3,100}$/D'],
            'expected_revision' => [$generic ? 'required' : 'prohibited', 'integer', 'min:0'],
        ]);
        if ($generic) {
            abort_unless(WorkflowCommandReceipt::target($input['command'], [$input['document_id']]), 422, 'Konfirmasi perintah ini tidak tersedia.');
            $input['expected_revision'] = (int) $input['expected_revision'];
        }
        $workspace = $service->workspace($request);
        $receipt = null;
        if (isset($input['request_id'])) {
            // This SELECT observes only committed receipts; it never repeats a command.
            $receipt = DB::table('command_receipts')->where('request_uuid', $input['request_id'])
                ->where('actor_user_id', $request->user()->getKey())->where('aggregate_type', 'WORKSPACE')->where('aggregate_id', $workspace->id)
                ->when($generic, fn ($q) => $q->where('command_name', $input['command']), fn ($q) => $q->whereIn('command_name', ['saveProject', 'saveProjectBundle']))
                ->first(['request_uuid', 'command_name', 'expected_revision', 'resulting_revision']);
            // The save may have committed between workspace lookup and receipt lookup.
            if ($receipt && (int) $receipt->resulting_revision > $workspace->revision) {
                $workspace = PrototypeWorkspace::runtimeQuery()->findOrFail($workspace->id);
            }
        }
        $payload = $service->payload($workspace, null, $generic ? ['receipt' => $receipt, 'request' => $input] : null);
        if (isset($input['request_id']) && ! $generic) {
            $project = collect($payload['state']['projects'])->firstWhere('id', $input['project_id']);
            $proof = $project['draftSaveReceipt'] ?? [];
            // A receipt and PP visibility alone do not prove that this request saved this PP.
            $confirmed = $receipt && ($proof['requestId'] ?? '') === $receipt->request_uuid
                && ($proof['projectId'] ?? '') === $input['project_id']
                && ($proof['actorUserId'] ?? '') === 'db-user-'.$request->user()->getKey()
                && ($proof['command'] ?? '') === $receipt->command_name
                && ($proof['expectedRevision'] ?? null) === (int) $receipt->expected_revision
                && ($proof['resultingRevision'] ?? null) === (int) $receipt->resulting_revision;
            $payload['confirmation'] = $confirmed ? ['requestId' => $receipt->request_uuid, 'projectId' => $input['project_id'], 'command' => $receipt->command_name,
                'expectedRevision' => (int) $receipt->expected_revision, 'resultingRevision' => (int) $receipt->resulting_revision] : null;
        }

        return response()->json($payload)->header('Cache-Control', 'private, no-store');
    }

    public function revision()
    {
        Area3MigrationTarget::assertAllowed();
        $revision = PrototypeWorkspace::where('owner_key', hash('sha256', 'area3-authenticated-workflow-v1'))
            ->whereNotNull('relational_migrated_at')->value('revision');
        abort_if($revision === null, 503, 'Workspace belum siap untuk sinkronisasi.');

        return response()->json(['revision' => (int) $revision])->header('Cache-Control', 'private, no-store');
    }

    public function command(Request $request, PrototypeWorkspaceService $service)
    {
        abort_if(strlen($request->getContent()) > 2 * 1024 * 1024, 413, 'Data transaksi terlalu besar.');
        $input = $request->validate([
            'request_id' => ['required', 'uuid'], 'revision' => ['required', 'integer', 'min:0'],
            'command' => ['required', 'string', 'in:saveEvpSignatory,saveIfProject,saveIfProjectDetail,saveReceipt,saveReceiptEvidence,saveBaEvidence,removeBaEvidenceFile,saveBarm,saveBappm,cancelProject,cancelPayment,resetProjectApproval,resetPaymentApproval,routeLegacyFinance,decideLegacySettlementReview,setKasbonPrintSigner,settleFinancePayment,updatePaymentApm,createSettlementTerm,saveProjectBundle,submitProjectBundle,adoptFinancePayment,submitFinanceTerm,decideFinancePayment,saveSpkFinance,requestPartialPayment,verifyPartialPayment,payPartialPayment,adoptApprovalOrder,removeTermWorkEvidence,saveProject,decideProject,assignProjectApprovers,assignPaymentApprovers,setNumberFormat,selectActor,verifyTermScan,importDemo,reviewBoq,finalizeBoq,saveDeal,saveSpk,createTerm,saveTerm,decide,recordApm,recordPayment,attestBarp,prepareBapp,attestBapp,releaseVolume,createContinuation,updateKhs,saveUser,saveProfile,role,reset'],
            'args' => ['present', 'array', 'max:5'], 'result_id' => ['nullable', 'string', 'regex:/^[a-zA-Z0-9-]{3,100}$/D'],
        ]);
        $types = [
            'saveIfProject' => ['string', 'array'], 'saveIfProjectDetail' => ['string', 'array'], 'saveReceipt' => ['string', 'array'], 'saveReceiptEvidence' => ['string', 'array'], 'saveBaEvidence' => ['string', 'array'], 'removeBaEvidenceFile' => ['string', 'string'],
            'saveBarm' => ['string', 'array'], 'saveBappm' => ['string', 'array'],
            'cancelProject' => ['string', 'array', 'string'], 'cancelPayment' => ['string', 'array', 'string'], 'resetProjectApproval' => ['string', 'array', 'string'], 'resetPaymentApproval' => ['string', 'array', 'string'],
            'createSettlementTerm' => ['string'], 'saveProjectBundle' => ['array', 'boolean', 'boolean'], 'submitProjectBundle' => ['string', 'array'], 'adoptFinancePayment' => ['string'], 'submitFinanceTerm' => ['array'], 'decideFinancePayment' => ['string', 'string', 'string', 'string'], 'saveSpkFinance' => ['array', 'string'],
            'routeLegacyFinance' => ['array', 'string'], 'decideLegacySettlementReview' => ['string', 'string', 'string', 'string'], 'setKasbonPrintSigner' => ['string', 'string', 'string'], 'settleFinancePayment' => ['string', 'string'], 'updatePaymentApm' => ['string', 'string'],
            'requestPartialPayment' => ['string'], 'verifyPartialPayment' => ['string', 'string', 'string'], 'payPartialPayment' => ['string', 'string'],
            'decideProject' => ['string', 'string', 'string'], 'assignProjectApprovers' => ['string', 'string', 'string'],
            'setNumberFormat' => ['string'], 'saveEvpSignatory' => ['array'], 'selectActor' => ['string'], 'verifyTermScan' => ['string', 'string', 'string'],
            'assignPaymentApprovers' => ['string', 'array'],
            'adoptApprovalOrder' => ['string', 'string', 'string'],
            'removeTermWorkEvidence' => ['string', 'string'], 'saveProject' => ['array', 'boolean'], 'importDemo' => ['string'], 'reviewBoq' => ['string', 'string', 'string'], 'finalizeBoq' => ['string'],
            'saveDeal' => ['array', 'string'], 'saveSpk' => ['array', 'string'], 'createTerm' => ['string'], 'saveTerm' => ['array', 'boolean'],
            'decide' => ['string', 'string', 'string'], 'recordApm' => ['string', 'string', 'boolean'], 'recordPayment' => ['string', 'numeric', 'string'],
            'attestBarp' => ['array'], 'prepareBapp' => ['string'], 'attestBapp' => ['string', 'string', 'string', 'string'], 'releaseVolume' => ['string', 'array'], 'createContinuation' => ['string', 'string', 'array', 'string'],
            'updateKhs' => ['array', 'boolean'], 'saveUser' => ['array', 'boolean'], 'saveProfile' => ['string', 'string'], 'role' => ['string'], 'reset' => ['string'],
        ];
        $rules = [];
        foreach ($types[$input['command']] as $i => $type) {
            $rules['args.'.$i] = ['sometimes', $type];
        }
        $nested = match ($input['command']) {
            'saveEvpSignatory' => ['args' => 'required|array|size:1', 'args.0' => 'required|array:name,job,nik'],
            'saveIfProjectDetail' => [
                'args' => 'required|array|size:2', 'args.0' => 'required|string|max:100',
                'args.1' => 'required|array:kasbonId,kind,fields,rows',
                'args.1.kasbonId' => 'required|uuid', 'args.1.kind' => 'required|in:pertanggungan,perincian-nota',
                'args.1.fields' => 'present|array:project,area,projectId,place,date,approverName,approverTitle,makerName,makerTitle',
                'args.1.fields.*' => 'nullable|string|max:300', 'args.1.fields.date' => 'nullable|date_format:Y-m-d',
                'args.1.rows' => 'present|array|list|max:20', 'args.1.rows.*' => 'required|array:index,description,category,date',
                'args.1.rows.*.index' => 'required|integer|min:0|max:19|distinct:strict',
                'args.1.rows.*.description' => 'nullable|string|max:450', 'args.1.rows.*.category' => 'nullable|string|max:150',
                'args.1.rows.*.date' => 'nullable|date_format:Y-m-d',
            ],
            'saveIfProject' => [
                'args' => 'required|array|size:2', 'args.0' => 'required|string|max:100',
                'args.1' => 'required|array:kasbonId,unit,costCenter,project,place,date,number,received,completed,docId,signers',
                'args.1.kasbonId' => 'required|uuid',
                'args.1.unit' => 'required|string|max:150', 'args.1.costCenter' => 'required|string|max:150', 'args.1.project' => 'required|string|max:300',
                'args.1.place' => 'required|string|max:150', 'args.1.date' => 'required|date_format:Y-m-d',
                'args.1.number' => 'nullable|string|max:100', 'args.1.docId' => 'nullable|string|max:100',
                'args.1.received' => 'nullable|date_format:Y-m-d', 'args.1.completed' => 'nullable|date_format:Y-m-d',
                'args.1.signers' => 'required|array:support,pm,maker,evp,head,finance|size:6',
                'args.1.signers.*' => 'required|array:name,title',
                'args.1.signers.*.*' => 'nullable|string|max:150',
            ],
            'saveReceiptEvidence' => [
                'args' => 'required|array|size:2', 'args.0' => 'required|string|max:100',
                'args.1' => 'required|array:mandorId,bankFileId,ktpFileId',
                'args.1.mandorId' => 'required|uuid', 'args.1.bankFileId' => 'required|uuid', 'args.1.ktpFileId' => 'required|uuid',
            ],
            'saveReceipt' => [
                'args' => 'required|array|size:2', 'args.0' => 'required|string|max:100',
                'args.1' => 'required|array:number,payer,amount,words,purpose,place,date,mandor,approver,approverTitle',
                'args.1.number' => 'nullable|string|max:100', 'args.1.payer' => 'required|string|max:150',
                'args.1.amount' => 'required|numeric|decimal:0,2|min:0.01|max:1000000000000',
                'args.1.words' => 'nullable|string|max:350', 'args.1.purpose' => 'required|string|max:400',
                'args.1.place' => 'required|string|max:150', 'args.1.date' => 'required|date_format:Y-m-d',
                'args.1.mandor' => 'required|string|max:150', 'args.1.approver' => 'nullable|string|max:150',
                'args.1.approverTitle' => 'nullable|string|max:150',
            ],
            'saveBaEvidence' => [
                'args' => 'required|array|size:2', 'args.0' => 'required|string|max:100',
                'args.1' => 'required|array:project,place,date,decision,signatures',
                'args.1.project' => 'required|string|max:300', 'args.1.place' => 'required|string|max:150',
                'args.1.date' => 'required|date_format:Y-m-d', 'args.1.decision' => 'required|in:DITERIMA,DITOLAK',
                'args.1.signatures' => 'required|array:waspang,mandor,deployment|size:3',
                'args.1.signatures.*' => 'required|array:name,title',
                'args.1.signatures.*.name' => 'required|string|max:150',
                'args.1.signatures.*.title' => 'required|string|max:150',
            ],
            'removeBaEvidenceFile' => ['args' => 'required|array|size:2', 'args.0' => 'required|string|max:100', 'args.1' => 'required|uuid'],
            'saveBarm', 'saveBappm' => [
                'args' => 'required|array|size:2',
                'args.0' => 'required|string|max:100',
                'args.1' => ['required', $input['command'] === 'saveBarm' ? 'array:overrides,noReturns,returns,adjustments,signatures,excludedRowIds' : 'array:overrides,noReturns,returns,adjustments,signatures'],
                'args.1.excludedRowIds' => 'sometimes|array|list|max:500',
                'args.1.excludedRowIds.*' => 'required|string|max:100|distinct:strict',
                'args.1.overrides' => 'present|array:project,jobType,mandor,work,location,remarks,place,date',
                'args.1.overrides.*' => 'nullable|string|max:300',
                'args.1.overrides.place' => 'sometimes|nullable|string|max:150',
                'args.1.overrides.date' => 'sometimes|nullable|date_format:Y-m-d',
                'args.1.adjustments' => 'sometimes|array|list|max:500',
                'args.1.adjustments.*' => 'required|array:rowId,withdrawn,mandor,used,remarks',
                'args.1.adjustments.*.rowId' => 'required|string|max:100|distinct:strict',
                'args.1.adjustments.*.withdrawn' => 'sometimes|required|numeric|decimal:0,3|min:0|max:1000000000',
                'args.1.adjustments.*.mandor' => 'sometimes|required|numeric|decimal:0,3|min:0|max:1000000000',
                'args.1.adjustments.*.used' => 'sometimes|required|numeric|decimal:0,3|min:0|max:1000000000',
                'args.1.adjustments.*.remarks' => 'sometimes|nullable|string|max:300',
                'args.1.signatures' => ['sometimes', $input['command'] === 'saveBappm' ? 'array:waspang,mandor,inventory,head' : 'array:waspang,mandor,head'],
                'args.1.signatures.*' => 'array:name,title,nik',
                'args.1.signatures.*.name' => 'sometimes|nullable|string|max:150',
                'args.1.signatures.*.title' => 'sometimes|nullable|string|max:150',
                'args.1.signatures.*.nik' => 'sometimes|nullable|string|max:40',
                'args.1.noReturns' => 'required|boolean',
                'args.1.returns' => 'present|array|list|max:500',
                'args.1.returns.*' => 'required|array:rowId,withdrawn,used,remaining,rfc',
                'args.1.returns.*.rowId' => 'required|string|max:100|distinct:strict',
                'args.1.returns.*.withdrawn' => 'present|nullable|decimal:0,3|min:0|max:1000000000',
                'args.1.returns.*.used' => 'present|nullable|decimal:0,3|min:0|max:1000000000',
                'args.1.returns.*.remaining' => 'present|nullable|decimal:0,3|min:0|max:1000000000',
                'args.1.returns.*.rfc' => 'present|nullable|string|max:100',
            ],
            'cancelPayment' => ['args' => 'required|array|size:3',
                'args.0' => 'required|string|max:100',
                'args.1' => 'required|array:projectId,status,historyCount,kasbonId',
                'args.1.projectId' => 'required|string|max:100', 'args.1.status' => 'required|string|max:30',
                'args.1.historyCount' => 'required|integer|min:0', 'args.1.kasbonId' => 'present|nullable|string|max:100',
                'args.2' => 'required|string|max:1000'],
            'routeLegacyFinance' => ['args.0' => 'required|array|min:1|max:50', 'args.0.*' => 'required|array:id,kasbonId', 'args.0.*.id' => 'required|string|max:100|distinct', 'args.0.*.kasbonId' => 'required|uuid', 'args.1' => 'required|string|max:100'],
            'decideLegacySettlementReview' => ['args.0' => 'required|string|max:100', 'args.1' => 'required|uuid', 'args.2' => 'required|in:Setujui,Kembalikan', 'args.3' => 'present|string|max:1000'],
            'saveProject', 'saveProjectBundle' => ['args.0.id' => 'required|string|max:100', 'args.0.draftSyncBase' => 'sometimes|array:version,revision,signature', 'args.0.draftSyncBase.version' => 'required_with:args.0.draftSyncBase|integer|in:1', 'args.0.draftSyncBase.revision' => 'required_with:args.0.draftSyncBase|integer|min:0', 'args.0.draftSyncBase.signature' => 'required_with:args.0.draftSyncBase|string|size:64|regex:/^[a-f0-9]{64}$/D', 'args.0.schedule' => 'sometimes|array|max:5', 'args.0.schedule.*' => 'array', 'args.0.team' => 'present|array|max:100', 'args.0.team.*' => 'array', 'args.0.costs' => 'required|array', 'args.0.boq' => 'present|array|max:500', 'args.0.boq.*' => 'array', 'args.0.boqUpload' => 'sometimes|nullable|array', 'args.0.boqUpload.id' => 'required_with:args.0.boqUpload|uuid'],
            'submitProjectBundle' => ['args.0' => 'required|string|max:100', 'args.1' => 'sometimes|array:spk,draftSyncBase', 'args.1.spk' => 'required_with:args.1|array', 'args.1.spk.id' => 'required_with:args.1|string|max:100', 'args.1.spk.dealId' => 'required_with:args.1|string|max:100', 'args.1.draftSyncBase' => 'sometimes|array:version,revision,signature', 'args.1.draftSyncBase.version' => 'required_with:args.1.draftSyncBase|integer|in:1', 'args.1.draftSyncBase.revision' => 'required_with:args.1.draftSyncBase|integer|min:0', 'args.1.draftSyncBase.signature' => 'required_with:args.1.draftSyncBase|string|size:64|regex:/^[a-f0-9]{64}$/D'],
            'saveDeal' => ['args.0.id' => 'required|string|max:100', 'args.0.rows' => 'required|array|max:500', 'args.0.rows.*' => 'array'],
            'attestBarp', 'submitFinanceTerm', 'saveTerm' => ['args.0.id' => 'required|string|max:100', 'args.0.actuals' => 'present|array|max:500', 'args.0.actuals.*' => 'array'],
            'releaseVolume' => ['args.1.*' => 'array'],
            'createContinuation' => ['args.2.*' => 'array'],
            'saveSpkFinance', 'saveSpk', 'updateKhs', 'saveUser' => ['args.0.id' => 'required|string|max:100'],
            default => [],
        };
        $rules = array_merge($rules, $nested);
        Validator::make($input, $rules)->validate();
        // Laravel validates integer strings without changing their PHP type.
        $input['revision'] = (int) $input['revision'];

        $payload = $service->command($service->workspace($request), $input);

        return response()->json($payload)->header('Server-Timing', $service->timingHeader());
    }

    public function backup(Request $request, PrototypeWorkspaceService $service)
    {
        $state = $service->payload($service->workspace($request))['state'];

        return response()->streamDownload(fn () => print (json_encode($state, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)), 'its-area3-cadangan.json', ['Content-Type' => 'application/json; charset=UTF-8']);
    }
}
