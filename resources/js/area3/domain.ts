import {draftSyncPending,DRAFT_SYNC_REQUIRED} from './project-draft-sync';
import type {OperationApprovalRevision} from './project-revision';
import type { ApprovalResetRecord } from './approval-reset';
import { isWholeVolume, isHistoricalVolume, VOLUME_MESSAGE } from './whole-volume';
import { barpKasbonReturned,bappStatusAllowed,barpCurrent,requiresBarp,invalidateBarp,bappBasis,ensureBapp,assertBappBeforePayment,earlyBapp } from './bapp-workflow';
import { unitOptions, isOperation } from './work-unit';
import type { LegacySettlementReview } from './legacy-settlement-review';
import { settlementRecorded } from './payment-settlement';
import { usesContractBundle, assertBundleEditable, type ContractBundle } from './project-bundle';
import { WHOLE_RUPIAH, wholeRupiah, moneyLine } from './currency';
export { money } from './currency';
import { money } from './currency';
import { paymentDue } from './kasbon-settlement';
import { usesFinancePayment, assertFinanceApmReady, type KasbonSummary, type FinancePayment, type KasbonPrintSigner } from './finance-payment';
import { type PartialPaymentRequest, usesPartialPayment, assertPartialApmReady, documentStatus } from './partial-payment';
export { requestPartialPayment, verifyPartialPayment } from './partial-payment';
import { blankBarp, saveBarp, type BarpData } from './barp-form';
import { syncSpkSigner } from './spk-signer';
import { DOCUMENT_DATE_POLICY, calendarDate, issueDateSuggestion, bakhIssueError, spkIssuanceError } from './document-issuance';
import { syncSpkIssuance, spkPeriodError } from './spk-issuance';
import { applyBudgetPlan } from './plan-budget';
import { bakhPeriod, syncBakhPeriod } from './bakh-schedule';
import { syncBakhSigner } from './bakh-signer';
import { projectSigningPlace } from './document-place';
import { contractNumber, syncDealNumber, syncSpkNumber } from './contract-numbering';
import { mandorSphThreshold, sphThresholdApplies } from './sph';
import type { PlanBudget, SignaturePlanRow, budgetSummary } from './plan-budget';
import { applyPlanTemplate } from './plan-template';
import { recordCommand } from './commands';
import { usesBusinessSupport, saveProjectV2, assertAssigned, previewProjectNumber, rememberProjectNumber, nextApprovalRole, approvalRoles, validateAssignments, canReviseSubmission } from './workflow';
export { canReviseSubmission } from './workflow';
export { adoptApprovalOrder, APPROVERS_V3, APPROVERS_V3_PREVIOUS, APPROVERS_V3_LEGACY, nextApprovalRole, usesBusinessSupport, projectApprovalScheme, approvalRoles, selectedApprover, assignPaymentApprovers, validateAssignments, decideProject, setNumberFormat, selectActor, assignProjectApprovers, verifyTermScan, projectApprovalRole, canApproveProject, canApproveTerm, branchOptions, previewProjectNumber, normalizeWorkflow } from './workflow';
export const ROLES = ['Admin Konstruksi', 'PM Konstruksi', 'Manager Konstruksi', 'Admin Area', 'Mgr Deployment', 'Mgr Bussiness Support', 'Mgr Project Support', 'Head of PMO', 'Mgr Finance & Settlement', 'Finance', 'Superadmin', 'Admin Operation', 'Admin Operation Area', 'Officer 1 Operation', 'Officer 2 Operation', 'Officer 3 Operation', 'Manager Branch Operation', 'General Manager Operation', 'Officer 1 SS', 'Manager SS'] as const;
export type Role = typeof ROLES[number];
export type Component = 'm' | 's';
export interface Khs { id: string; code: string; name: string; unit: string; package: string; m: number | null; s: number | null; version: number; active: boolean; history: { at: string; actor: Role; m: number | null; s: number | null }[] }
export interface BoqUpload { id:string; name:string; sha256:string; size:number; sheet:string; package:string; sourceRows:number; sourceTotal:number; uploadedBy:string; uploadedAt:string }
export interface BoqRow { sourceRow?:number; sourceCode?:string; sourceQty?:number; id: string; khsId: string; qty: number; excelM: number | null; excelS: number | null; reviewed: boolean; note: string; m: number | null; s: number | null; version: number }
export interface Schedule { name: string; days: number; start: string; end: string }
export interface Project { paymentReturns?: {termId:string;historyOffset:number;at:string}[]; draftSyncBase?:{version:1;revision:number;signature:string}; draftSaveReceipt?:{requestId:string;projectId:string;actorUserId:string;command:'saveProject'|'saveProjectBundle';payloadHash:string;expectedRevision:number;resultingRevision:number}; budgetPidPolicy?:'pid-budget-v1'|'pid-budget-mandor-v2'; budgetPidSelection?:import("./budget-pid-reference").BudgetPidSelection; cancellation?:import('./project-cancellation').ProjectCancellation; operationApprovalRevision?:OperationApprovalRevision; approvalResets?:ApprovalResetRecord[]; documentDatePolicy?:'pre-work-issue-v1'; issueDate?:string; workStartDate?:string; paymentApprovalScheme?:'operation-v1'|'project-support-first'; contractBundle?:ContractBundle; moneyPolicy?:'idr-trunc-v1'|'idr-whole-v1'; headApprovalReopen?: { version:1;historyOffset:number;carriedApprovals:Approval[];carriedDecisionIds:Partial<Record<Role,string>>;previousHeadDecision:Approval;previousRunId:string;previousDecisionId:string;actorUserId:string;reason:string;at:string;requestId:string;planHash:string }; boqPricingPolicy?:'khs-auto-v1'; approvalOrderChange?:{previousBusinessSupportUserId?:string;projectSupportUserId:string;actorUserId?:string;at:string}; approvalScheme?:'project-support-first'|'project-support'|'business-support'|'operation-v1'; planBudget?:PlanBudget; planBudgetTotals?:ReturnType<typeof budgetSummary>; riskLevel?:string; closing?:string; signatureRows?:SignaturePlanRow[]; preparedBy?:{userId:string;name:string;nik:string;role:string;at:string;job?:string}; signatureUsers?:Partial<Record<Role,{userId:string;name:string;nik:string;job?:string}>>; previousPlanning?:{costs:Project['costs'];risk:string;communication:string;quality:string}; planTemplateVersion?: number; teamText?: string; durationDays?: number; continuationNotes?: string; boqUpload?:BoqUpload; approverUserIds?: Partial<Record<Role,string>>; paymentApproverUserIds?: Partial<Record<Role,string>>; id: string; no: string; name: string; unit: string; branch: string; projectCode: string; budget: number; date: string; status: 'Draft' | 'Diajukan' | 'Dikembalikan' | 'Ditolak' | 'Sah' | 'Cancel'; workflowVersion?: number; pmUserId?: string; managerUserId?: string; approvals?: Approval[]; approvalHistory?: Approval[]; parentId?: string; rootId: string; sourceBapp?: string; allocations: Record<string, { m: number; s: number }>; intro: string; team: { name: string; job: string }[]; schedule: Schedule[]; costs: { mandor: number; material: number; bop: number; permit: number }; risk: string; communication: string; quality: string; boqStatus: 'Belum diimpor' | 'Review' | 'Final'; boq: BoqRow[]; created: string }
export interface DealRow { rowId: string; m: boolean; s: boolean; qm: number; qs: number; pm: number; ps: number; sphM: number; sphS: number; offerM: number; offerS: number; capM: number | null; capS: number | null }
export interface Deal { masterMandor?:{id:string;version:number}; mandorSelection?:{id:string;version:number}; documentDatePolicy?:'pre-work-issue-v1'; approvedWithProject?:{ppId:string;submissionId:string}; signingPlace?:string; moneyPolicy?:'idr-trunc-v1'|'idr-whole-v1'; signerUserId?:string; signerNik?:string; signerJob?:string; signerRole?:'Head of PMO'|'General Manager Operation'; signerSource?:'pp-head-pmo'|'pp-gm-operation'; id: string; projectId: string; no: string; mandor: string; status: 'Draft' | 'Terbit' | 'Sah'; rows: DealRow[]; place: string; location: string; witel: string; date: string; start: string; end: string; signer: string; fo: string; jointer: string; evidence: string }
export interface Spk { draftSyncBase?:Project['draftSyncBase']; masterMandor?:{id:string;version:number}; documentDatePolicy?:'pre-work-issue-v1'; approvedWithProject?:{ppId:string;submissionId:string}; financialFlow?:'kasbon-v1'; payeeVersion?:number; signerUserId?: string; signerNik?: string; signerJob?:string; signerRole?: 'Head of PMO'|'General Manager Operation'; signerSource?: 'pp-head-pmo'|'pp-gm-operation'; id: string; dealId: string; no: string; status: 'Draft' | 'Terbit' | 'Sah'; date: string; start: string; end: string; place: string; address: string; supervisor: string; phone: string; signer: string; position: string; evidence: string }
export interface Approval { kasbonId?:string; paymentRequestId?:string; requestedAt?:string; actorNik?:string; actorJob?:string; scanId?: string; userId?: string; actorName?: string; role: Role; decision: 'Setujui' | 'Kembalikan' | 'Tolak'; note: string; at: string }
export interface WorkEvidence {id:string;name:string;mime:string;extension:string;size:number;sha256:string;uploadedBy:string;uploadedAt:string;removedAt?:string;removedBy?:string}
export interface BarpAttestation {status:'Sah';source:ReturnType<typeof bappBasis>;at:string;by:string}
export interface Term {ifProjectDetails?:Partial<Record<import('./if-project-detail-content').IfDetailKind,import('./if-project-detail-content').IfDetailDraft>>;ifProject?:import('./if-project-content').IfProjectForm;receiptEvidence?:import('./receipt-content').ReceiptEvidenceSelection;receipt?:import('./receipt-content').ReceiptForm;baEvidence?:import('./ba-evidence-content').BaEvidenceForm; baEvidenceFiles?:WorkEvidence[];barm?:import('./barm-content').BarmDraft; bappm?:import('./barm-content').BarmDraft; cancellation?: {projectId:string;actorName:string;role:string;at:string;reason:string;amount:number};approvalResetVersion?:number;approvalResets?:ApprovalResetRecord[];barpFlow?:'attest-before-bapp-v1';barpAttestation?:BarpAttestation;barpAttestationHistory?:(BarpAttestation&{invalidatedAt:string;invalidatedBy:string;reason:string})[]; completionFlow?:'bapp-before-payment-v1'|'bapp-each-payment-v2'; unit?:string; legacySettlementReview?:LegacySettlementReview;legacySettlementReviewHistory?:LegacySettlementReview[]; kasbonPrintSigners?:Record<string,KasbonPrintSigner>;kasbonPrintSignerHistory?:{kasbonId:string;before:KasbonPrintSigner|null;after:KasbonPrintSigner}[]; moneyPolicy?:'idr-trunc-v1'|'idr-whole-v1'; kasbon?:KasbonSummary;kasbonHistory?:KasbonSummary[];financePayment?:FinancePayment;financePaymentHistory?:(Approval&{kasbonId:string})[];transferProof?:{kasbonId:string;id:string;uploadedBy:string;uploadedAt:string};transferProofHistory?:{kasbonId:string;id:string;uploadedBy:string;uploadedAt:string}[];paymentFlow?:'partial-payment-v1'|'kasbon-v1'|'kasbon-settlement-v2'; paymentRequest?:PartialPaymentRequest; paymentRequestHistory?:PartialPaymentRequest[]; barp?:BarpData; barpHistory?:{at:string;document:BarpData}[]; approvalOrderChange?:{previousBusinessSupportUserId?:string;projectSupportUserId:string;actorUserId?:string;at:string}; approvalScheme?:'project-support-first'|'project-support'|'business-support'|'operation-v1'; workEvidence?:WorkEvidence[]; approverUserIds?: Partial<Record<Role,string>>; financeApproval?: Approval; financeHistory?: Approval[]; workflowVersion?: number; pmUserId?: string; managerUserId?: string; scan?: SignedScan; scanHistory?: SignedScan[]; id: string; spkId: string; number: number; type: 'Parsial' | 'Final'; status: 'Draft' | 'Diajukan' | 'Dikembalikan' | 'Ditolak' | 'Disetujui' | 'Cancel'; actuals: Record<string, { m: number; s: number }>; approvals: Approval[]; history: Approval[]; submitted?: string; apm: string; apmStatus: 'Belum Terbit' | 'Valid' | 'Perlu Koreksi'; paid: number; paymentHistory: { amount: number; ref: string; at: string; source?:string;actor?:string }[] }
export interface Bapp {date?:string; completionPolicy?:'barp-before-approval-v1'|'barp-each-payment-v2';source?:ReturnType<typeof bappBasis>;attestedBy?:string;attestedAt?:string;attestationHistory?:{source:ReturnType<typeof bappBasis>;at:string;by:string;invalidatedAt:string;invalidatedBy:string;reason:string}[]; id: string; termId: string; no: string; status: 'Draft' | 'Sah'; evidence: string; released: Record<string, { m: number; s: number }>; releaseHistory: { quantities: Record<string, { m: number; s: number }>; at: string; actor: Role }[] }
export interface Event { draftSync?:import('./project-draft-sync').DraftSyncRecord; id: string; title: string; detail: string; route: string; actor: Role; at: string }
export interface User { workUnits?:string[];accessScope?:'BRANCH'|'REGION'; jabatan?:string; nik?:string; id: string; name: string; email: string; role: Role; active: boolean; branches?: string[] }
export interface SignedScan { id: string; name: string; extension: string; mime: string; size: number; sha256: string; status: 'Menunggu Verifikasi' | 'Valid' | 'Perlu Koreksi'; note?: string; uploadedAt: string; verifiedAt?: string; verifiedBy?: string }
export interface State { actorUserId?: string; settings?: { evpSignatory?: import('./evp-signatory').EvpSignatory; ppNumberFormat: string; nextPpSequence: number; ppNumberFormatVersion?: number; issuedPpNumbers?: Record<string,{sequence:number;pattern:string;branch:string;period:string;at:string}> }; branches?: { id: string; code: string; name: string; active: boolean; regionId?:string|null; regionName?:string }[]; schema: number; generation: string; role: Role; scenario: string; projects: Project[]; khs: Khs[]; deals: Deal[]; spks: Spk[]; terms: Term[]; bapps: Bapp[]; events: Event[]; users: User[]; profile: { name: string; email: string }; lastSaved: string }
export const uid = (prefix = 'id') => `${prefix}-${globalThis.crypto.randomUUID()}`;
export const now = () => new Date().toISOString();
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
export const num = (v: number) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 }).format(v);
export const dateLabel = (v?: string) => v ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(new Date(v)) : '—';
export const round = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;
export const validVolume = isWholeVolume;
export const volumeRound = (v: number) => Math.round((v + Number.EPSILON) * 1000) / 1000;
export const operational = (s: State) => s.role === 'Admin Konstruksi' || s.role === 'Admin Operation' || s.role === 'Superadmin';
export function requireAdmin(s: State) { if (!operational(s)) throw new Error('Hanya Admin Konstruksi atau Superadmin yang diotorisasi dapat menjalankan tindakan dokumen ini.'); }
export function requireFinance(s: State) { if (s.role !== 'Finance') throw new Error('Tindakan ini hanya tersedia untuk Finance.'); }
export function getProject(s: State, id: string) { const p = s.projects.find(p => p.id === id); if (!p) throw new Error('Project Plan tidak ditemukan.'); return p; }
export function getDeal(s: State, id: string) { const d = s.deals.find(d => d.id === id); if (!d) throw new Error('BA KH tidak ditemukan.'); return d; }
export function getSpk(s: State, id: string) { const v = s.spks.find(v => v.id === id); if (!v) throw new Error('SPK tidak ditemukan.'); return v; }
export function getTerm(s: State, id: string) { const t = s.terms.find(t => t.id === id); if (!t) throw new Error('Termin tidak ditemukan.'); return t; }
export const projectForSpk = (s: State, spk: Spk) => getProject(s, getDeal(s, spk.dealId).projectId);
export const dealTotal = (d: Deal) => round(d.rows.reduce((n, r) => n + moneyLine(r.m?r.qm:0,r.pm,r.s?r.qs:0,r.ps,d), 0));
export function boqTotal(p: Project) { return round(p.boq.reduce((n, r) => n + moneyLine(r.qty,r.m??0,r.qty,r.s??0,p), 0)); }
/** Direct saved agreement reference avoids repeated collection searches in indexed read models. */
export function termTotalForDeal(d: Deal, t: Term) { return round(d.rows.reduce((n, r) => n + moneyLine(r.m?(t.actuals[r.rowId]?.m??0):0,r.pm,r.s?(t.actuals[r.rowId]?.s??0):0,r.ps,t), 0)); }
export function termTotal(s: State, t: Term) { return termTotalForDeal(getDeal(s, getSpk(s, t.spkId).dealId), t); }
export function accepted(s: State, spkId: string, rowId: string, c: Component) { return s.terms.filter(t => t.spkId === spkId && t.status === 'Disetujui').reduce((n, t) => n + (t.actuals[rowId]?.[c] ?? 0), 0); }
export function released(s: State, spkId: string, rowId: string, c: Component) { return s.bapps.filter(b => getTerm(s, b.termId).spkId === spkId).reduce((n, b) => n + (b.released[rowId]?.[c] ?? 0), 0); }
export function remaining(s: State, spkId: string, row: DealRow, c: Component) { return volumeRound((c === 'm' ? row.m ? row.qm : 0 : row.s ? row.qs : 0) - accepted(s, spkId, row.rowId, c) - released(s, spkId, row.rowId, c)); }
export function ledger(s: State, rootId: string, rowId: string, c: Component, excludeDeal?: string) {
  const root = getProject(s, rootId); const row = root.boq.find(r => r.id === rowId)!;
  let reserved = 0, committed = 0, acceptedQty = 0;
  const projects = s.projects.filter(p => p.rootId === rootId);
  for (const p of projects) {
    const deals = s.deals.filter(d => d.projectId === p.id && d.id !== excludeDeal);
    let assigned = 0;
    for (const d of deals) {
      const r = d.rows.find(r => r.rowId === rowId); if (!r) continue;
      const q = c === 'm' ? r.m ? r.qm : 0 : r.s ? r.qs : 0; assigned += q;
      const spk = s.spks.find(v => v.dealId === d.id && v.status === 'Sah');
      if (!spk) reserved += q;
      else { const a = accepted(s, spk.id, rowId, c); acceptedQty += a; committed += q - a - released(s, spk.id, rowId, c); }
    }
    if (p.parentId) reserved += Math.max(0, (p.allocations[rowId]?.[c] ?? 0) - assigned);
  }
  const total = row && row[c] !== null ? row.qty : 0;
  return { total, reserved: volumeRound(reserved), committed: volumeRound(committed), accepted: volumeRound(acceptedQty), available: volumeRound(total - reserved - committed - acceptedQty) };
}
export function capacity(s: State, p: Project, rowId: string, c: Component, excludeDeal?: string) {
  if (!p.parentId) return ledger(s, p.rootId, rowId, c, excludeDeal).available;
  const used = s.deals.filter(d => d.projectId === p.id && d.id !== excludeDeal).reduce((n, d) => { const r = d.rows.find(r => r.rowId === rowId); return n + (r ? c === 'm' ? r.m ? r.qm : 0 : r.s ? r.qs : 0 : 0); }, 0);
  return volumeRound((p.allocations[rowId]?.[c] ?? 0) - used);
}
export function nextTermReason(s: State, spkId: string): string {
  if (getSpk(s, spkId).status !== 'Sah') return 'SPK harus disahkan terlebih dahulu.';
  if (s.schema >= 2) { const p = projectForSpk(s, getSpk(s, spkId)); if (p.status !== 'Sah') return 'PP harus disetujui sebelum pembayaran dibuat.'; try { validateAssignments(s, s.schema >= 3 ? { ...p, workflowVersion: 3, approvalScheme:p.unit==='Operation'?'operation-v1':'project-support-first', approverUserIds: (p.workflowVersion ?? 1) >= 3&&!usesBusinessSupport(p)&&(p.unit!=='Operation'||isOperation(p)) ? p.approverUserIds : p.paymentApproverUserIds } : { ...p, workflowVersion: 2 }); } catch { return s.schema >= 3 ? 'Tetapkan lima approver aktif untuk pembayaran pada detail PP.' : 'Tetapkan PM dan Manager aktif pada detail PP sebelum membuat pembayaran.'; } }
  const terms = s.terms.filter(t => t.spkId === spkId && t.status !== 'Cancel').sort((a, b) => a.number - b.number);
  if (terms.some(t => t.type === 'Final')) return 'Termin Final sudah dibuat. Termin berikutnya tidak tersedia.';
  if (terms.length >= 3) return 'Maksimal tiga termin per SPK.';
  const previous = terms.at(-1);
  if (previous && previous.status !== 'Disetujui') return `Termin ${previous.number} belum mendapat approval lengkap.`;
  if(previous&&(s.schema>=3||usesPartialPayment(previous)||usesFinancePayment(previous))&&previous.paid!==paymentDue(previous,termTotal(s,previous)))return 'Payment termin sebelumnya harus lunas sebelum termin berikutnya.';
  if (previous && !settlementRecorded(previous)) return usesFinancePayment(previous)?`Termin ${previous.number + 1} belum dapat dibuat karena pembayaran Termin ${previous.number} belum lunas.`:`Termin ${previous.number + 1} belum dapat dibuat karena Nomor APM Termin ${previous.number} belum valid.`;
  return '';
}
export const approvalCount = (t: Term) => approvalRoles(t).length;
export const approvalRole = (t: Term): Role | undefined => t.status === 'Diajukan' ? nextApprovalRole(t) : undefined;
export function log(s: State, title: string, detail: string, route: string) { s.events.unshift({ id: uid('evt'), title, detail, route, actor: s.role, at: now() }); }
export function blankProject(): Project { const id = uid('pp'); return { id, no: '', name: '', unit: 'Konstruksi', branch: '', projectCode: '', budget: 0, date: '', status: 'Draft', rootId: id, allocations: {}, intro: '', team: [], schedule: ['Persiapan', 'Material Delivery', 'Instalasi', 'Commissioning Test', 'Uji Terima'].map(name => ({ name, days: 1, start: '', end: '' })), costs: { mandor: 0, material: 0, bop: 0, permit: 0 }, risk: '', communication: '', quality: '', boqStatus: 'Belum diimpor', boq: [], created: today() }; }
export function projectErrors(s: State, p: Project, allowZeroBudget=false): string[] {
  const e: string[] = [];
  for (const [k, label] of [['no', 'No PP'], ['name', 'Nama Kegiatan'], ['unit', 'Unit Kerja'], ['branch', 'Branch'], ['projectCode', 'ID Project'], ['date', 'Saat Penggunaan']] as const) if (!p[k]?.trim()) e.push(`${label} wajib diisi.`);
  if (p.date && !calendarDate(p.date)) e.push('Saat Penggunaan tidak valid.');
  if (s.projects.some(v => v.no.trim().toLowerCase() === p.no.trim().toLowerCase() && v.id !== p.id)) e.push('No PP sudah digunakan.');
  if (!Number.isFinite(p.budget) || p.budget < 0 || (!allowZeroBudget&&p.budget===0)) e.push('Total Nilai harus lebih dari nol.');
  if (p.schedule.some(v => !Number.isFinite(v.days) || v.days < 0 || (v.start && v.end && v.start > v.end))) e.push('HK dan rentang jadwal tidak valid.');
  return e;
}
export function saveProject(s: State, input: Project, attest = false) {
  recordCommand('saveProject', [input, attest]);
  if (s.schema >= 2) return saveProjectV2(s, input, attest);
  requireAdmin(s); const p = structuredClone(input); const existing = s.projects.find(v => v.id === p.id);
  if (existing?.status === 'Sah') throw new Error('PP yang sudah sah tidak dapat diubah melalui form draft.');
  const errors = projectErrors(s, p); if (errors.length) throw new Error(errors.join('\n'));
  if (p.parentId && !existing) throw new Error('PP lanjutan harus dibuat dari pelepasan BA PP.');
  if (existing) { p.rootId = existing.rootId; p.parentId = existing.parentId; p.sourceBapp = existing.sourceBapp; p.allocations = existing.allocations; p.boq = existing.boq; p.boqStatus = existing.boqStatus; if (existing.parentId) p.budget = existing.budget; }
  if (attest && (!p.intro.trim() || !p.team.length || p.team.some(t => !t.name.trim() || !t.job.trim()) || !p.risk.trim() || !p.communication.trim() || !p.quality.trim() || p.schedule.some(v => !v.start || !v.end))) throw new Error('Lengkapi pendahuluan, tim, tanggal jadwal, risiko, komunikasi dan kualitas sebelum pengesahan.');
  p.no = p.no.trim(); p.status = attest ? 'Sah' : 'Draft';
  if (existing) s.projects[s.projects.indexOf(existing)] = p; else s.projects.unshift(p);
  log(s, attest ? 'PP disahkan' : existing ? 'Draft PP disimpan' : 'PP dibuat', p.no, `/project-plan/${p.id}`); return p.id;
}
export function importDemo(s: State, projectId: string) {
  recordCommand('importDemo', [projectId]);
  requireAdmin(s); const p = getProject(s, projectId); if (p.boqStatus === 'Final' || p.parentId) throw new Error('BOQ final atau alokasi lanjutan tidak dapat diimpor ulang.');
  p.boq = s.khs.filter(k => k.active).slice(0, 6).map((k, i) => ({ id: `${p.id}-row-${i}`, khsId: k.id, qty: [1200, 800, 12, 4, 8, 6][i], excelM: k.m === null ? null : k.m + (i === 1 ? 500 : 0), excelS: k.s, m: k.m, s: k.s, version: k.version, reviewed: i !== 1, note: '' })); p.boqStatus = 'Review'; log(s, 'Simulasi BOQ dimuat', p.no, `/boq/${p.id}`);
}
export function reviewBoq(s: State, projectId: string, rowId: string, note: string) {
  recordCommand('reviewBoq', [projectId, rowId, note]); requireAdmin(s); const p = getProject(s, projectId); if (p.boqStatus !== 'Review') throw new Error('BOQ bukan draft review.'); const r = p.boq.find(r => r.id === rowId)!; const k = s.khs.find(k => k.id === r.khsId); if (!k?.active) throw new Error('Designator aktif tidak ditemukan.'); if (!note.trim()) throw new Error('Catatan review wajib diisi.'); Object.assign(r, { reviewed: true, note: note.trim(), m: k.m, s: k.s, version: k.version }); log(s, 'Selisih BOQ direview', `${p.no} · ${k.code}`, `/boq/${p.id}`); }
export function finalizeBoq(s: State, projectId: string) {
  recordCommand('finalizeBoq', [projectId]); requireAdmin(s); const p = getProject(s, projectId); if (p.boqStatus !== 'Review' || !p.boq.length) throw new Error('Muat BOQ terlebih dahulu.'); if (p.boq.some(r => { const k = s.khs.find(k => k.id === r.khsId); return !k?.active || !r.reviewed || r.version !== k.version || !validVolume(r.qty) || r.qty <= 0; })) throw new Error('Finalisasi diblokir: selesaikan seluruh review dan revalidasi Master KHS.'); p.boqStatus = 'Final'; log(s, 'BOQ difinalisasi', `${p.no} · ${money(boqTotal(p))}`, `/boq/${p.id}`); }
export function blankDeal(s: State, projectId: string): Deal {
  const p = getProject(s, projectId); const root = getProject(s, p.rootId); const period=bakhPeriod(p);
  return syncBakhSigner(s,{ moneyPolicy:s.schema>=3?WHOLE_RUPIAH:undefined, id: uid('bakh'), projectId, no: contractNumber(p.no,'01'), mandor: '', status: 'Draft', rows: root.boq.map(r => { const mandorM=p.planBudget?mandorSphThreshold(p,r.id,'m')??0:null,mandorS=p.planBudget?mandorSphThreshold(p,r.id,'s')??0:null;return { rowId: r.id, m: false, s: false, qm: 0, qs: 0, pm: mandorM??(s.schema>=3?wholeRupiah:round)((r.m??0)*.85), ps: mandorS??(s.schema>=3?wholeRupiah:round)((r.s??0)*.85), sphM: mandorM??(s.schema>=3?wholeRupiah:round)((r.m??0)*.8), sphS: mandorS??(s.schema>=3?wholeRupiah:round)((r.s??0)*.8), offerM: (s.schema>=3?wholeRupiah:round)((r.m??0)*.9), offerS: (s.schema>=3?wholeRupiah:round)((r.s??0)*.9), capM:r.m,capS:r.s };}), documentDatePolicy:DOCUMENT_DATE_POLICY,signingPlace: projectSigningPlace(p), place: '', location: '', witel: '', date: issueDateSuggestion(p,'bakh'), start: period?.start ?? '', end: period?.end ?? '', signer: '', fo: '', jointer: '', evidence: '' });
}
export function dealErrors(s: State, d: Deal, formal = false, wholeVolumes = true) {
  const e: string[] = [], p = getProject(s, d.projectId);
  const checkMandor=sphThresholdApplies(s,d),sourceRows=new Map(getProject(s,p.rootId).boq.map(row=>[row.id,row])),catalog=new Map(s.khs.map(k=>[k.id,k])),mandorRows=new Map(p.planBudget?.mandor.map(row=>[row.rowId,row])??[]);
  if (!usesContractBundle(p)&&(p.boqStatus !== 'Final' || p.status !== 'Sah' || ((p.workflowVersion ?? 1) >= 2 && p.approvals?.length !== approvalRoles(p, true).length))) e.push('PP harus sah dan BOQ harus final.');
  if (!d.no.trim() || !d.mandor.trim()) e.push('Nomor BA KH dan Mandor wajib diisi.');
  if (s.deals.some(v => v.id !== d.id && v.no === d.no.trim())) e.push('Nomor BA KH sudah digunakan.');
  if (!d.rows.some(r => r.m || r.s)) e.push('Pilih minimal satu komponen pekerjaan.');
  if(wholeVolumes&&d.rows.some(r=>!validVolume(r.qm)||!validVolume(r.qs)))e.push(VOLUME_MESSAGE);
  for (const r of d.rows) for (const c of ['m', 's'] as Component[]) if (r[c]) {
    const q = c === 'm' ? r.qm : r.qs, price = c === 'm' ? r.pm : r.ps, cap = c === 'm' ? r.capM : r.capS;
    if (cap === null || !(wholeVolumes?validVolume:isHistoricalVolume)(q) || q <= 0 || q > capacity(s, p, r.rowId, c, d.id)) e.push(`${catalog.get(sourceRows.get(r.rowId)?.khsId??'')?.code??r.rowId} · Volume ${c === 'm' ? 'Material' : 'Jasa'} melebihi ketersediaan atau tidak valid.`);
    if (!Number.isFinite(price) || price < 0 || price > (cap ?? 0)) e.push(`Harga ${c === 'm' ? 'Material' : 'Jasa'} harus 0 sampai harga KHS komponen tersebut.`);
    for (const proposal of c === 'm' ? [r.sphM, r.offerM] : [r.sphS, r.offerS]) if (!Number.isFinite(proposal) || proposal < 0) e.push('Harga SPH/penawaran harus angka nonnegatif.');
    if(checkMandor) {
      const candidate=c==='m'?mandorRows.get(r.rowId)?.priceM:mandorRows.get(r.rowId)?.priceS,threshold=typeof candidate==='number'&&Number.isFinite(candidate)&&candidate>=0?candidate:null,sph=c==='m'?r.sphM:r.sphS,component=c==='m'?'Material':'Jasa';
      const code=catalog.get(sourceRows.get(r.rowId)?.khsId??'')?.code??r.rowId;
      if(threshold===null)e.push(`Referensi BOQ TA - Mandor ${component} ${code} belum tersedia.`);
      else if(sph>threshold)e.push(`SPH ${component} ${code} melebihi threshold BOQ TA - Mandor (maksimal ${money(threshold)} per satuan).`);
      if(threshold!==null&&price>threshold)e.push(`Harga kesepakatan ${component} ${code} melebihi threshold BOQ TA - Mandor (maksimal ${money(threshold)} per satuan).`);
    }
  }
  if (formal) {
    if (!d.location || !d.witel || !d.date || !d.start || !d.end || !d.signer || !d.fo || !d.jointer) e.push('Lengkapi informasi dokumen, periode, penandatangan serta tim FO/Jointer.');
    const dates = p.schedule.flatMap(v => [v.start, v.end]).filter(Boolean).sort(); const duration = p.schedule.reduce((n, v) => n + v.days, 0);
    const workDays = (Date.parse(d.end) - Date.parse(d.start)) / 86400000 + 1;
    if (d.start > d.end || workDays > duration || !dates.length || d.start < dates[0] || d.end > dates.at(-1)!) e.push('Periode mandor harus di dalam jadwal PP dan tidak melebihi total HK.');
  }
  const issueError=bakhIssueError(p,d,formal);if(issueError)e.push(issueError);
  return [...new Set(e)];
}
export function saveDeal(s: State, input: Deal, action: 'save' | 'generate' | 'attest' = 'save') {
  recordCommand('saveDeal', [input, action]);
  requireAdmin(s);const parent=getProject(s,input.projectId);if(draftSyncPending(s,parent))throw Error(DRAFT_SYNC_REQUIRED);if(!s.deals.some(v=>v.id===input.id)&&usesContractBundle(parent)&&s.deals.some(v=>v.projectId===parent.id))throw Error('PP sudah memiliki BA KH. Buka kembali dokumen yang tersimpan.');assertBundleEditable(parent,action); const old = s.deals.find(v => v.id === input.id); if (old?.status === 'Sah') throw new Error('Snapshot BA KH sah tidak dapat diedit.'); const d = syncBakhSigner(s,syncDealNumber(s,syncBakhPeriod(s,structuredClone(input)))); d.evidence = old?.evidence ?? '';delete d.signingPlace;
  if(old?.status!=='Terbit'&&!bakhPeriod(getProject(s,d.projectId)))throw new Error('Jadwal PP belum lengkap atau total HK belum valid untuk periode BA KH otomatis.');
  if(input.mandorSelection){d.masterMandor={...input.mandorSelection};}else if(old?.masterMandor){d.masterMandor={...old.masterMandor};d.mandor=old.mandor;}else delete d.masterMandor;
  delete d.mandorSelection;
  d.moneyPolicy=old?.status==='Terbit'?old.moneyPolicy:s.schema>=3?WHOLE_RUPIAH:undefined;
  if(d.moneyPolicy===WHOLE_RUPIAH){const rawErrors=dealErrors(s,d,false,old?.status!=='Terbit');if(rawErrors.length)throw new Error(rawErrors.join('\n'));}
  if(d.moneyPolicy===WHOLE_RUPIAH)d.rows=d.rows.map(r=>{const next={...r};for(const key of ['pm','ps','sphM','sphS','offerM','offerS'] as const){if(!Number.isFinite(r[key])||r[key]<0)throw new Error('Harga rupiah harus nonnegatif.');next[key]=wholeRupiah(r[key]);}return next;});
  if (old?.status === 'Terbit') { if (action !== 'attest') throw new Error('BA KH terbit terkunci; hanya pengesahan dokumen tersedia.'); Object.assign(d, structuredClone(old)); } else { d.documentDatePolicy=DOCUMENT_DATE_POLICY;d.signingPlace=projectSigningPlace(getProject(s,d.projectId));d.place=old?.place??input.place??''; }
  const e = dealErrors(s, d, action !== 'save', old?.status!=='Terbit'); if (e.length) throw new Error(e.join('\n'));
  d.status = action === 'attest' ? 'Sah' : action === 'generate' ? 'Terbit' : 'Draft';
  if(parent.contractBundle?.draftReview?.[d.id])parent.contractBundle.draftReview[d.id]=[];
  if (old) s.deals[s.deals.indexOf(old)] = d; else s.deals.push(d); log(s, action === 'attest' ? 'BA KH disahkan' : action === 'generate' ? 'BA KH diterbitkan' : 'Negosiasi disimpan', d.no, `/ba-kh/${d.id}`); return d.id;
}
export function blankSpk(s: State, dealId: string): Spk { const d = getDeal(s, dealId),p=getProject(s,d.projectId); return syncSpkSigner(s,syncSpkIssuance({ documentDatePolicy:DOCUMENT_DATE_POLICY,id: uid('spk'), dealId, no: contractNumber(p.no,'02'), status: 'Draft', date: issueDateSuggestion(p,'spk'), start: d.start, end: d.end, place: d.place, address: '', supervisor: '', phone: '', signer: d.signer, position: '', evidence: '' },p)); }
export function saveSpk(s: State, input: Spk, action: 'save' | 'generate' | 'attest' = 'save') {
  recordCommand('saveSpk', [input, action]);return applySpk(s,input,action);
}
export function applySpk(s:State,input:Spk,action:'save'|'generate'|'attest'='save'){
  requireAdmin(s); const v = syncSpkSigner(s,syncSpkNumber(s,structuredClone(input))); const old = s.spks.find(x => x.id === v.id); delete v.draftSyncBase; v.evidence = old?.evidence ?? '';
  if (old?.status === 'Sah') throw new Error('SPK sah tidak dapat diubah.'); if (old?.status === 'Terbit') { if (action !== 'attest') throw new Error('SPK terbit terkunci; hanya pengesahan dokumen tersedia.'); Object.assign(v, structuredClone(old)); } const d = getDeal(s, v.dealId);const bundleProject=getProject(s,d.projectId);if(old?.status!=='Terbit')Object.assign(v,syncSpkIssuance({...v,documentDatePolicy:DOCUMENT_DATE_POLICY},bundleProject));assertBundleEditable(bundleProject,action);if (d.status !== 'Sah'&&!usesContractBundle(bundleProject)) throw new Error('SPK hanya dari BA KH sah.');
  if (s.spks.some(x => x.id !== v.id && (x.dealId === v.dealId || x.no === v.no.trim()))) throw new Error('BA KH sudah memiliki SPK atau nomor SPK duplikat.');
  if (!v.no.trim()) throw new Error('Nomor SPK wajib diisi.');
  if (action !== 'save' && v.signerSource === 'pp-head-pmo' && (!v.signerUserId || !v.signer)) throw new Error('Head of PMO terpilih pada PP belum memiliki identitas penandatangan yang valid.');
  if (action !== 'save' && (!v.place || !v.date || !v.start || !v.end || !v.address || !v.supervisor || !v.phone || !v.signer || !v.position)) throw new Error('Lengkapi seluruh informasi SPK sebelum penerbitan.');
  const periodError=spkPeriodError(v,d);if(periodError)throw new Error(periodError);const issueError=spkIssuanceError(bundleProject,d,v,action!=='save');if(issueError)throw new Error(issueError);
  const errs = dealErrors(s, d, true, false); if (errs.length) throw new Error(errs.join('\n'));
  v.status = action === 'attest' ? 'Sah' : action === 'generate' ? 'Terbit' : 'Draft'; if (old) s.spks[s.spks.indexOf(old)] = v; else s.spks.push(v);
  log(s, action === 'attest' ? 'SPK disahkan · volume committed' : action === 'generate' ? 'SPK diterbitkan' : 'Draft SPK disimpan', v.no, `/spk/${v.id}`); return v.id;
}
export function createTerm(s: State, spkId: string) {
  recordCommand('createTerm', [spkId]); return applyCreateTerm(s,spkId); }
export function createSettlementTerm(s:State,spkId:string){recordCommand('createSettlementTerm',[spkId]);const id=applyCreateTerm(s,spkId),t=getTerm(s,id);if(t.workflowVersion===3){t.paymentFlow='kasbon-settlement-v2';t.completionFlow='bapp-each-payment-v2';t.barpFlow='attest-before-bapp-v1';}return id;}
function applyCreateTerm(s:State,spkId:string){ requireAdmin(s); const reason = nextTermReason(s, spkId); if (reason) throw new Error(reason); const number = s.terms.filter(t => t.spkId === spkId && t.status !== 'Cancel').length + 1; const t: Term = { id: uid('termin'), spkId, number, type: number === 3 ? 'Final' : 'Parsial', status: 'Draft', actuals: {}, approvals: [], history: [], apm: '', apmStatus: 'Belum Terbit', paid: 0, paymentHistory: [] }; if (s.schema >= 2) { const p = projectForSpk(s, getSpk(s, spkId)); const version = s.schema >= 3 ? 3 : 2; const chain = validateAssignments(s, { ...p, workflowVersion: version, approvalScheme:p.unit==='Operation'?'operation-v1':'project-support-first', approverUserIds: (p.workflowVersion ?? 1) >= 3&&!usesBusinessSupport(p)&&(p.unit!=='Operation'||isOperation(p)) ? p.approverUserIds : p.paymentApproverUserIds }); Object.assign(t, { workflowVersion: version, unit:p.unit, approvalScheme:version>=3?(p.unit==='Operation'?'operation-v1':'project-support-first'):undefined, pmUserId: chain[p.unit==='Operation'?'Officer 1 Operation':'PM Konstruksi'], ...(version >= 3 ? { moneyPolicy:WHOLE_RUPIAH, approverUserIds: structuredClone(chain), financeHistory: [], paymentFlow:'kasbon-v1',financePayment:{status:'Menunggu Approval'} } : { managerUserId: chain['Manager Konstruksi'] }) }); } t.barp=blankBarp(s,t); s.terms.push(t); log(s, 'Draft termin dibuat', `${getSpk(s, spkId).no} · Termin ${number}`, `/termin/${t.id}`); return t.id; }
export function termErrors(s: State, t: Term) {
  const d = getDeal(s, getSpk(s, t.spkId).dealId), e: string[] = [];
  if(Object.values(t.actuals).some(q=>!validVolume(q.m??0)||!validVolume(q.s??0)))e.push(VOLUME_MESSAGE);
  if (t.number === 3 && t.type !== 'Final') e.push('Termin ketiga wajib Final.');
  if (t.number > 3) e.push('Maksimal tiga termin.');
  for (const r of d.rows) for (const c of ['m', 's'] as Component[]) { const q = t.actuals[r.rowId]?.[c] ?? 0; if (!validVolume(q) || (!r[c] && q !== 0) || q > remaining(s, t.spkId, r, c)) e.push(`Volume aktual ${c === 'm' ? 'Material' : 'Jasa'} melebihi sisa komitmen atau tidak valid.`); }
  if (termTotal(s, t) <= 0) e.push('Masukkan minimal satu volume aktual dengan nilai tagihan positif.'); return [...new Set(e)];
}
export function saveTerm(s: State, input: Term, submit = false) {
  recordCommand('saveTerm', [input, submit]);return applyTermSave(s,input,submit);
}
export function applyTermSave(s:State,input:Term,submit=false){
  requireAdmin(s); const old = getTerm(s, input.id); if (!canReviseSubmission(old)) throw new Error('Termin terkunci pada status ini.');
  let t = structuredClone(old); if((t.workflowVersion??1)>=3)t.moneyPolicy=WHOLE_RUPIAH; t.type = input.type; t.actuals = structuredClone(input.actuals);
  t = saveBarp(s,t,input,submit);
  if(submit&&old.paymentFlow==='kasbon-settlement-v2')throw new Error('Isi dan ajukan kasbon untuk memulai tujuh approval pembayaran.');
  const e = termErrors(s, t); if (e.length) throw new Error(e.join('\n'));
  if (old.status === 'Ditolak') { t.status = 'Draft'; t.approvals = []; }
  if (submit) { t.status = 'Diajukan'; t.approvals = []; t.submitted = now(); if(t.barp)(t.barpHistory??=[]).push({at:t.submitted,document:structuredClone(t.barp)}); }
  invalidateBarp(s,t);
  if(t.completionFlow==='bapp-each-payment-v2'){if(!requiresBarp(t)||s.bapps.some(b=>b.termId===t.id))ensureBapp(s,t,true);if(submit)assertBappBeforePayment(s,t);}
  else if((t.paymentFlow==='kasbon-settlement-v2'||t.completionFlow==='bapp-before-payment-v1')&&t.type==='Final'){const b=ensureBapp(s,t,true);if(b.completionPolicy==='barp-before-approval-v1'){t.completionFlow='bapp-before-payment-v1';if(submit)assertBappBeforePayment(s,t);}}
  if(t.type!=='Final'&&s.bapps.some(b=>b.termId===t.id&&b.completionPolicy==='barp-before-approval-v1'))ensureBapp(s,t);
  s.terms[s.terms.indexOf(old)] = t; log(s, submit ? 'Termin diajukan ke PM Konstruksi' : 'Draft termin disimpan', `${getSpk(s, t.spkId).no} · Termin ${t.number} · ${money(termTotal(s, t))}`, `/termin/${t.id}`);
}
export function removeTermWorkEvidence(s:State,termId:string,fileId:string) {
  recordCommand('removeTermWorkEvidence',[termId,fileId]); requireAdmin(s);
  const t=getTerm(s,termId);
  if(!canReviseSubmission(t))throw new Error('Lampiran terkunci selama approval atau setelah pengajuan selesai.');
  const file=t.workEvidence?.find(f=>f.id===fileId&&!f.removedAt);
  if(!file)throw new Error('Lampiran eviden pekerjaan aktif tidak ditemukan.');
  file.removedAt=now();file.removedBy=s.actorUserId;
  log(s,'Eviden pekerjaan dikeluarkan dari pengajuan','Termin '+t.number,'/termin/'+termId);
}
export function decide(s: State, termId: string, decision: Approval['decision'], note: string) {
  recordCommand('decide', [termId, decision, note]);applyTermDecision(s,termId,decision,note);
}
export function applyTermDecision(s:State,termId:string,decision:Approval['decision'],note:string){
  const t = getTerm(s, termId); if (approvalRole(t) !== s.role) throw new Error('Approval harus berurutan oleh role yang ditugaskan. Superadmin tidak menggantikan approver.'); if ((t.workflowVersion ?? 1) >= 2) assertAssigned(s, t, s.role);
  if (decision !== 'Setujui' && !note.trim()) throw new Error('Alasan wajib untuk pengembalian atau penolakan.');
  const approval: Approval = { role: s.role, decision, note: note.trim(), at: now() }; if ((t.workflowVersion ?? 1) >= 2) { approval.userId = s.actorUserId; approval.actorName = s.users.find(u => u.id === s.actorUserId)?.name; approval.actorJob = s.users.find(u => u.id === s.actorUserId)?.jabatan?.trim()??''; } if(t.paymentFlow==='kasbon-settlement-v2'){if(!t.kasbon)throw new Error('Kasbon wajib tersedia sebelum approval.');if(s.role==='Finance'&&decision==='Setujui'&&t.scan&&t.scan.status!=='Valid')throw new Error('Verifikasi scan yang tersedia sebelum approval Finance.');approval.kasbonId=t.kasbon.id;if(s.role==='Finance'){t.approverUserIds!.Finance=s.actorUserId;(t.financePaymentHistory??=[]).push(approval as Approval&{kasbonId:string});t.financePayment={status:decision==='Setujui'?'Diverifikasi':'Dikembalikan',decision:approval as Approval&{kasbonId:string}};}} t.history.push(approval);
  if (decision === 'Setujui') { t.approvals.push(approval); if (t.approvals.length === approvalCount(t)) { t.status = 'Disetujui'; if (t.type === 'Final') ensureBapp(s,t); } }
  else { t.status = decision === 'Kembalikan' ? 'Dikembalikan' : 'Ditolak'; t.approvals = []; }
  log(s, decision === 'Setujui' ? `Approval ${s.role} selesai` : `Termin ${decision.toLowerCase()}`, `${getSpk(s, t.spkId).no} · Termin ${t.number}${note ? ` · ${note}` : ''}`, `/termin/${t.id}`);
}
export function payPartialPayment(s:State,termId:string,apm:string) {
  recordCommand('payPartialPayment',[termId,apm]);requireFinance(s);if(!usesPartialPayment(getTerm(s,termId)))throw new Error('Admin harus mengajukan Payment Parsial terlebih dahulu.');settleApm(s,termId,apm,true);
}
export function recordApm(s: State, termId: string, apm: string, valid = true) {
  recordCommand('recordApm', [termId, apm, valid]);settleApm(s,termId,apm,valid);
}
function settleApm(s:State,termId:string,apm:string,valid:boolean) {
  requireFinance(s); const t = getTerm(s, termId); if ((t.workflowVersion ?? 1) >= 2) apm = apm.trim().toUpperCase();
  if (t.status !== 'Disetujui' || t.approvals.length !== approvalCount(t)) throw new Error('Approval lengkap wajib selesai.');
  const financePayment=usesFinancePayment(t);if(financePayment)assertFinanceApmReady(s,t);
  const partial=usesPartialPayment(t);if(partial)assertPartialApmReady(t,termTotal(s,t));
  if ((t.workflowVersion ?? 1) >= 2 && ((!partial&&!financePayment&&t.scan?.status !== 'Valid') || t.apmStatus === 'Valid' || !valid)) throw new Error('APM memerlukan scan yang diverifikasi Finance dan belum dibayar.');
  if (!partial && !financePayment && (t.workflowVersion ?? 1) >= 3 && (t.financeApproval?.decision !== 'Setujui' || t.financeApproval.scanId !== t.scan?.id || t.financeApproval.userId !== t.scan?.verifiedBy)) throw new Error('Approval Finance harus sesuai scan terbaru sebelum APM dicatat.');
  if (!/^[A-Za-z0-9][A-Za-z0-9/._-]{4,59}$/.test(apm.trim())) throw new Error('Nomor APM 5–60 karakter: huruf, angka, / . _ atau -.');
  if (valid && s.terms.some(x => x.id !== t.id && x.apmStatus === 'Valid' && x.apm.toUpperCase() === apm.trim().toUpperCase())) throw new Error('Nomor APM sudah digunakan.');
  if (!valid && s.terms.some(x => x.spkId === t.spkId && x.number > t.number)) throw new Error('APM tidak dapat dibatalkan setelah termin berikutnya dibuat.');
  if ((t.workflowVersion ?? 1) >= 2) { const amount = round(paymentDue(t,termTotal(s,t)) - t.paid); if (amount <= 0) throw new Error('Tagihan sudah lunas.'); t.paid = paymentDue(t,termTotal(s,t)); t.paymentHistory.push({ amount, ref: apm.trim(), at: now() }); }
  if(partial){t.paymentRequest!.status='Dibayar';t.paymentRequest!.apm=apm.trim();t.paymentRequest!.paidAt=now();t.paymentRequest!.paidBy=s.actorUserId;t.paymentRequest!.documentsAtPayment=documentStatus(t);}
  if(financePayment){t.financePayment!.status='Dibayar';t.financePayment!.documentsAtPayment=documentStatus(t);t.financePayment!.kasbonId=t.kasbon!.id;t.financePayment!.transferFileId=t.transferProof!.id;}
  t.apm = apm.trim(); t.apmStatus = valid ? 'Valid' : 'Perlu Koreksi'; log(s, 'APM dicatat', t.apm, '/termin/' + t.id);
}
export function recordPayment(s: State, termId: string, amount: number, ref: string) {
  recordCommand('recordPayment', [termId, amount, ref]); requireFinance(s); const t = getTerm(s, termId); if (t.status !== 'Disetujui' || t.apmStatus !== 'Valid') throw new Error('Pembayaran membutuhkan termin approved dan APM valid.'); if (!Number.isFinite(amount) || round(amount) <= 0 || Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001 || round(t.paid + amount) > paymentDue(t,termTotal(s,t)) || !ref.trim()) throw new Error('Nilai pembayaran harus positif, tidak melebihi outstanding, dan memiliki referensi.'); t.paid = round(t.paid + amount); t.paymentHistory.push({ amount: round(amount), ref: ref.trim(), at: now() }); log(s, 'Pembayaran dicatat', `${ref} · ${money(amount)}`, `/termin/${t.id}`); }
export function attestBarp(s:State,input:Term){
  recordCommand('attestBarp',[input]);requireAdmin(s);const old=getTerm(s,input.id);
  if((old.workflowVersion??1)<3||!canReviseSubmission(old)||(old.kasbon&&!barpKasbonReturned(old))||old.approvals.length||settlementRecorded(old)||old.paid>0)throw new Error('BA RP hanya dapat disahkan Admin sebelum pengajuan atau setelah dikembalikan/ditolak dan belum dibayar.');
  const v=getSpk(s,old.spkId),d=getDeal(s,v.dealId),p=getProject(s,d.projectId);if(v.status!=='Sah'||d.status!=='Sah'||p.status!=='Sah')throw new Error('PP, BA KH dan SPK harus Sah sebelum pengesahan BA RP.');
  old.barpFlow='attest-before-bapp-v1';old.completionFlow='bapp-each-payment-v2';applyTermSave(s,input,false);const t=getTerm(s,input.id);saveBarp(s,t,t,true);
  if(barpCurrent(t))throw new Error('BA RP sudah Sah sesuai data tersimpan.');
  t.barpAttestation={status:'Sah',source:structuredClone(bappBasis(t)),at:now(),by:s.actorUserId??''};log(s,'BA RP disahkan',`BA RP pengajuan ${t.number}`,'/ba-rp/'+t.id);
}
export function prepareBapp(s:State,id:string){
  recordCommand('prepareBapp',[id]);requireAdmin(s);const t=getTerm(s,id);
  if((t.workflowVersion??1)<3||!bappStatusAllowed(t)||termTotal(s,t)<=0||!t.barp||settlementRecorded(t)||t.paid>0)throw new Error('Simpan BA RP dengan volume positif sebelum menyiapkan BA PP.');
  if(requiresBarp(t)&&!barpCurrent(t))throw new Error('Sahkan BA RP sebelum membuat BA PP.');
  const candidate={...t,completionFlow:'bapp-each-payment-v2' as const},b=ensureBapp(s,candidate,true);if(earlyBapp(b))t.completionFlow='bapp-each-payment-v2';log(s,'BA PP disiapkan dari BA RP',b.no,'/ba-pp/'+b.id);return b.id;
}
export function attestBapp(s: State, id: string, no: string, _legacyEvidence?: string, date?:string) {
  recordCommand('attestBapp',date===undefined?[id,no]:[id,no,'',date]);requireAdmin(s);const b=s.bapps.find(b=>b.id===id)!;
  if(b.status==='Sah')throw new Error('BA PP sudah disahkan.');const t=getTerm(s,b.termId),early=earlyBapp(b);
  if(requiresBarp(t)&&!barpCurrent(t))throw new Error('Sahkan BA RP sesuai data tersimpan sebelum mengesahkan BA PP.');
  if(t.type!=='Final'&&b.completionPolicy!=='barp-each-payment-v2'||(early?!bappStatusAllowed(t):t.status!=='Disetujui'||t.approvals.length!==approvalCount(t)))throw new Error('BA RP belum siap.');
  if(date!==undefined||requiresBarp(t)){const selected=date??b.date??'';if(!calendarDate(selected))throw new Error('Isi tanggal dokumen BA PP yang valid.');b.date=selected;}
  if(!no.trim())throw new Error('Nomor BA PP wajib diisi.');
  if(early){const v=getSpk(s,t.spkId),d=getDeal(s,v.dealId),p=getProject(s,d.projectId);if(v.status!=='Sah'||d.status!=='Sah'||p.status!=='Sah'||!t.barp||termTotal(s,t)<=0)throw new Error('PP, BA KH, SPK Sah dan BA RP tersimpan wajib sebelum pengesahan BA PP.');saveBarp(s,t,t,true);b.source=structuredClone(bappBasis(t));b.attestedBy=s.actorUserId??'';b.attestedAt=now();}
  b.no=no.trim();b.evidence??='';b.status='Sah';log(s,'BA PP difinalisasi',b.no,'/ba-pp/'+b.id);
}
export function releaseVolume(s: State, id: string, quantities: Record<string, { m: number; s: number }>) {
  recordCommand('releaseVolume', [id, quantities]);
  requireAdmin(s); const b = s.bapps.find(b => b.id === id)!; const t = getTerm(s, b.termId); if (b.status !== 'Sah' || t.type !== 'Final' || t.status !== 'Disetujui' || t.approvals.length !== approvalCount(t)) throw new Error('BA PP sah dan approval Final lengkap wajib sebelum pelepasan.');
  const d = getDeal(s, getSpk(s, t.spkId).dealId); let total = 0;
  for (const [rowId, q] of Object.entries(quantities)) { const r = d.rows.find(r => r.rowId === rowId); if (!r) throw new Error('Item pelepasan tidak dikenal.'); for (const c of ['m', 's'] as Component[]) { if (!validVolume(q[c])) throw new Error(VOLUME_MESSAGE); if (q[c] > remaining(s, t.spkId, r, c)) throw new Error('Pelepasan melebihi sisa volume yang belum accepted.'); total += q[c]; } }
  if (total <= 0) throw new Error('Pilih volume positif untuk dilepas.');
  for (const [rowId, q] of Object.entries(quantities)) { const old = b.released[rowId] ?? { m: 0, s: 0 }; b.released[rowId] = { m: volumeRound(old.m + q.m), s: volumeRound(old.s + q.s) }; } b.releaseHistory.push({ quantities: structuredClone(quantities), at: now(), actor: s.role }); log(s, 'Volume dilepas oleh Admin', b.no, `/ba-pp/${b.id}`);
}
export function continuationAvailable(s: State, b: Bapp, rowId: string, c: Component) { const allocated = s.projects.filter(p => p.sourceBapp === b.id).reduce((n, p) => n + (p.allocations[rowId]?.[c] ?? 0), 0); return volumeRound((b.released[rowId]?.[c] ?? 0) - allocated); }
export function createContinuation(s: State, bappId: string, no: string, allocations: Project['allocations'], notes: string) {
  recordCommand('createContinuation', [bappId, no, allocations, notes]);
  requireAdmin(s); const b = s.bapps.find(b => b.id === bappId)!; const t = getTerm(s, b.termId); if (b.status !== 'Sah' || t.type !== 'Final' || t.status !== 'Disetujui' || t.approvals.length !== approvalCount(t) || !b.releaseHistory.length) throw new Error('BA PP sah, Final approved dan otorisasi pelepasan wajib.');
  if (s.schema < 2 && (!no.trim() || s.projects.some(p => p.no.toLowerCase() === no.trim().toLowerCase()))) throw new Error('No PP Baru wajib unik dan diisi manual.');
  const parent = projectForSpk(s, getSpk(s, t.spkId)), root = getProject(s, parent.rootId); let budget = 0, qTotal = 0;
  for (const [id, q] of Object.entries(allocations)) { const row = root.boq.find(r => r.id === id); if (!row) throw new Error('Item alokasi tidak dikenal.'); for (const c of ['m', 's'] as Component[]) { if (!validVolume(q[c])) throw new Error(VOLUME_MESSAGE); if (q[c] > continuationAvailable(s, b, id, c) || q[c] > ledger(s, root.id, id, c).available) throw new Error('Volume lanjutan melebihi volume dilepas yang masih tersedia.'); qTotal += q[c]; budget += s.schema>=3?moneyLine(q[c],row[c]??0,0,0,{moneyPolicy:WHOLE_RUPIAH}):q[c]*(row[c]??0); } }
  if (qTotal <= 0) throw new Error('Pilih minimal satu volume untuk PP lanjutan.');
  const p = blankProject(); Object.assign(p, { no: no.trim(), name: `${parent.name} — Lanjutan`, unit: parent.unit, branch: parent.branch, projectCode: parent.projectCode, moneyPolicy:s.schema>=3?WHOLE_RUPIAH:undefined,budget:s.schema>=3?wholeRupiah(budget):round(budget), date: today(), rootId: root.id, parentId: parent.id, sourceBapp: b.id, allocations: structuredClone(allocations), intro: notes, boqStatus: 'Final', boq: [], schedule: structuredClone(parent.schedule) }); if (s.schema >= 2) { const number = previewProjectNumber(s, { ...parent, unit: parent.unit === 'Operation' ? 'Operation' : 'Konstruksi' }); p.no = number.value; p.unit = parent.unit === 'Operation' ? 'Operation' : 'Konstruksi'; p.workflowVersion = s.schema >= 3 ? 3 : 2; p.approvalScheme=parent.unit==='Operation'?'operation-v1':'project-support-first'; if (s.schema >= 3) p.approverUserIds = structuredClone(parent.approverUserIds ?? parent.paymentApproverUserIds ?? {}); p.pmUserId = parent.pmUserId; p.managerUserId = parent.managerUserId; p.approvals = []; p.approvalHistory = []; rememberProjectNumber(s,p,number); s.settings!.nextPpSequence = number.nextSequence; } if (s.schema >= 3) { Object.assign(p,{issueDate:today(),workStartDate:'',documentDatePolicy:DOCUMENT_DATE_POLICY}); p.contractBundle={version:1,submissions:[]}; Object.assign(p, applyBudgetPlan(s, applyPlanTemplate({ ...p, schedule: blankProject().schedule, continuationNotes: notes }, true, false), false, true)); const actor=s.users.find(u=>u.id===s.actorUserId);p.preparedBy={userId:actor?.id??'',name:actor?.name??'',nik:actor?.nik??'',role:s.role,at:now(),job:actor?.jabatan?.trim()??''}; } s.projects.push(p); log(s, 'PP lanjutan dibuat · volume reserved', `${p.no} ← ${parent.no}`, `/project-plan/${p.id}`); return p.id;
}
export function updateKhs(s: State, input: Khs, remove = false) {
  recordCommand('updateKhs', [input, remove]);
  requireAdmin(s); const old = s.khs.find(k => k.id === input.id);
  if ((remove || !old) && s.role !== 'Superadmin') throw new Error('Tambah/hapus Master KHS hanya Superadmin.');
  if (remove) { if (s.projects.some(p => p.boq.some(r => r.khsId === input.id))) throw new Error('KHS sudah digunakan; nonaktifkan agar snapshot tetap utuh.'); s.khs = s.khs.filter(k => k.id !== input.id); return; }
  if (!input.code.trim() || !input.name.trim() || !input.unit.trim() || !input.package.trim()) throw new Error('Identitas KHS wajib lengkap.');
  if (s.khs.some(k => k.id !== input.id && k.code === input.code && k.package === input.package)) throw new Error('Designator/paket sudah ada.');
  if ([input.m, input.s].some(n => n !== null && (!Number.isFinite(n) || n < 0)) || (input.m === null && input.s === null)) throw new Error('Minimal satu harga komponen nonnegatif wajib tersedia.');
  const k = structuredClone(input); k.version = (old?.version ?? 0) + 1; k.history = [...(old?.history ?? []), { at: now(), actor: s.role, m: k.m, s: k.s }];
  if (old) s.khs[s.khs.indexOf(old)] = k; else s.khs.push(k);
  for (const p of s.projects.filter(p => p.boqStatus === 'Review')) for (const r of p.boq.filter(r => r.khsId === k.id)) { r.reviewed = false; r.m = k.m; r.s = k.s; r.version = k.version; }
  log(s, 'Master KHS diperbarui', `${k.code} · versi ${k.version}; snapshot terbit tetap`, '/master-khs');
}
export function saveUser(s: State, user: User, remove = false) {
  recordCommand('saveUser', [user, remove]);
  if (s.role !== 'Superadmin') throw new Error('Manajemen pengguna hanya Superadmin.');
  if (!user.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user.email) || !ROLES.includes(user.role)) throw new Error('Nama, email valid, dan role wajib diisi.');
  if (s.users.some(u => u.id !== user.id && u.email.toLowerCase() === user.email.toLowerCase())) throw new Error('Email pengguna sudah digunakan.');
  if (s.projects.some(p => (p.pmUserId === user.id && (remove || !user.active || user.role !== 'PM Konstruksi')) || (p.managerUserId === user.id && (remove || !user.active || user.role !== 'Manager Konstruksi')))) throw new Error('Pengguna masih ditugaskan pada PP; penugasan tidak boleh diputus.');
  if (remove) s.users = s.users.filter(u => u.id !== user.id); else { const i = s.users.findIndex(u => u.id === user.id); if (i < 0) s.users.push(structuredClone(user)); else s.users[i] = structuredClone(user); }
  log(s, remove ? 'Pengguna demo dihapus' : 'Pengguna demo disimpan', user.name, '/pengaturan?tab=users');
}
export function saveProfile(s: State, name: string, email: string) {
  recordCommand('saveProfile', [name, email]); if (!name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Nama dan email profil wajib valid.'); s.profile = { name: name.trim(), email: email.trim() }; log(s, 'Profil diperbarui', name, '/pengaturan'); }
