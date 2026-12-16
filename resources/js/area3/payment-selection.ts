import { paymentDescription } from './payment-labels';
import { settlementRecorded } from './payment-settlement';
import { usesFinancePayment, financePaymentLabel } from './finance-payment';
import { usesPartialPayment } from './partial-payment';
import { canReviseSubmission, nextTermReason, operational, type State, type Term } from './domain';

export interface PaymentLatest { id:string;number:number;type:string;status:string;version:number;apmStatus:string;scanStatus:string;financeApproved:boolean;partialPaymentStatus?:string;financePaymentStatus?:string;settled?:boolean }
export interface PaymentAction { action:'create'|'open'|'blocked';label:string;termId:string;nextNumber:number|null;reason:string }

export function paymentAction(terms:PaymentLatest[],ppApproved:boolean):PaymentAction {
  const ordered=terms.filter(t=>t.status!=='Cancel').sort((a,b)=>a.number-b.number),latest=ordered.at(-1);
  if(latest&&(latest.status!=='Disetujui'||(latest.apmStatus!=='Valid'&&!latest.settled))) {
    const editable=canReviseSubmission({status:latest.status,workflowVersion:latest.version} as Term);
    return {action:'open',label:editable?(latest.status==='Draft'?'Lanjutkan Draf':'Perbaiki Pengajuan'):'Buka Pengajuan',termId:latest.id,nextNumber:null,reason:''};
  }
  if(ordered.length>=3||ordered.some(t=>t.type==='Final')) return {action:'open',label:'Buka Pengajuan',termId:latest!.id,nextNumber:null,reason:'Pembayaran Final sudah dibuat atau batas tiga pembayaran tercapai.'};
  return {action:ppApproved?'create':'blocked',label:'Pilih SPK',termId:'',nextNumber:ordered.length+1,reason:ppApproved?'':'PP belum Sah.'};
}
export const paymentLatest=(t:Term):PaymentLatest=>({id:t.id,number:t.number,type:t.type,status:t.status,version:t.workflowVersion??1,apmStatus:t.apmStatus,settled:settlementRecorded(t),scanStatus:t.scan?.status??'',financeApproved:!!t.financeApproval,...(usesFinancePayment(t)?{financePaymentStatus:financePaymentLabel(t)}:{}),...(usesPartialPayment(t)?{partialPaymentStatus:t.paymentRequest?.status}:{} )});
export function paymentStage(latest:PaymentLatest|null):string {
  if(!latest)return 'Belum ada pengajuan';
  if(latest.financePaymentStatus)return `${paymentDescription(latest)} · ${latest.apmStatus==='Valid'?'APM valid':latest.financePaymentStatus}`;
  if(latest.partialPaymentStatus&&latest.apmStatus!=='Valid')return `${paymentDescription(latest)} · ${latest.partialPaymentStatus==='Diajukan'?'Menunggu verifikasi Payment Finance':latest.partialPaymentStatus==='Diverifikasi'?'Menunggu APM':'Payment dikembalikan'}`;
  if(latest.version===3&&latest.type==='Parsial'&&latest.status==='Disetujui'&&latest.apmStatus!=='Valid'&&!latest.scanStatus&&!latest.financeApproved)return `${paymentDescription(latest)} · Menunggu Admin Ajukan Payment` ;
  const verified=latest.version>=3?latest.financeApproved:latest.scanStatus==='Valid';
  const stage=latest.status!=='Disetujui'?latest.status==='Diajukan'?'Menunggu approval':latest.status:latest.apmStatus==='Valid'?'APM valid':latest.version>=2&&!verified?(latest.scanStatus==='Perlu Koreksi'?'Scan perlu koreksi':latest.scanStatus==='Menunggu Verifikasi'?'Menunggu Finance':'Menunggu scan TTD'):'Menunggu APM';
  return `${paymentDescription(latest)} · ${stage}`;
}
export function paymentStartAction(s:State,spkId:string):PaymentAction {
  if(!operational(s))throw new Error('Pengajuan pembayaran hanya untuk Admin Konstruksi atau Superadmin.');
  const v=s.spks.find(v=>v.id===spkId);if(!v||v.status!=='Sah')throw new Error('SPK Sah tidak tersedia dalam akses Anda. Muat ulang daftar.');
  const d=s.deals.find(d=>d.id===v.dealId),p=s.projects.find(p=>p.id===d?.projectId);
  if(!p)throw new Error('PP terkait tidak tersedia dalam akses Anda.');
  const action=paymentAction(s.terms.filter(t=>t.spkId===v.id).map(paymentLatest),p.status==='Sah');
  if(action.action==='open')return action;
  const reason=nextTermReason(s,spkId);if(reason)throw new Error(reason);
  return action;
}
