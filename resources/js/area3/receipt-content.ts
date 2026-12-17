import {bakhDocumentDate} from './bakh-content';
import {historicalBarp} from './barp-content';
import {projectSigningPlace} from './document-place';
import {termTotalForDeal,today,type Deal,type Project,type Spk,type Term} from './domain';
import {kasbonTerbilang} from './kasbon-content';
import {appUrl} from './laravel';

export interface ReceiptForm {
  number:string;
  payer:string;
  amount:number;
  words:string;
  purpose:string;
  place:string;
  date:string;
  mandor:string;
  approver:string;
  approverTitle:string;
}

export interface ReceiptEvidenceSelection {
  mandorId:string;
  bankFileId:string;
  ktpFileId:string;
}

export function receiptDefaults(p:Project,d:Deal,v:Spk,t:Term):ReceiptForm {
  const barp=t.barp??historicalBarp(d,v);
  const head=t.barm?.signatures?.head;
  return {
    number:'',payer:'PT Telkom Akses',amount:t.kasbon?.amount??t.paymentRequest?.amount??termTotalForDeal(d,t),words:'',
    purpose:`Pembayaran Swakelola ${p.name}`,place:projectSigningPlace(p),date:bakhDocumentDate(barp.date)?barp.date:today(),
    mandor:d.mandor,approver:head?.name||barp.headName||v.signer,approverTitle:head?.title||barp.headJob||v.signerJob||'HEAD OF PMO AREA JAWA BALI',
  };
}

const receiptCurrency=new Intl.NumberFormat('id-ID',{maximumFractionDigits:2});
export const receiptAmount=(amount:number)=>receiptCurrency.format(amount);
export const receiptWords=(amount:number)=>Number.isFinite(amount)&&amount>=0&&amount<=1e12?kasbonTerbilang(amount):'';
export const receiptWrittenAmount=(form:ReceiptForm)=>form.words.trim()||receiptWords(form.amount);
export const receiptApprovalLabel='Mengetahui / Menyetujui';
export const receiptEvidenceTitles=['Halaman Depan Buku Tabungan','KTP Mandor'] as const;
export const receiptEvidencePages=[
  {key:'bankFileId',kind:'master-bank',title:receiptEvidenceTitles[0],upload:'Foto Buku Tabungan'},
  {key:'ktpFileId',kind:'master-ktp',title:receiptEvidenceTitles[1],upload:'Foto KTP Mandor'},
] as const;
export const receiptEvidenceImageUrl=(id:string)=>appUrl('/api/mandors/files/'+encodeURIComponent(id));
export const receiptPlaceDate=(form:ReceiptForm)=>[form.place,bakhDocumentDate(form.date)?.full].filter(Boolean).join(', ');

export function validReceipt(form:ReceiptForm) {
  return Number.isFinite(form.amount)&&form.amount>0&&form.amount<=1e12&&Math.round(form.amount*100)/100===form.amount
    &&[form.payer,form.purpose,form.place,form.mandor].every(value=>!!value.trim())&&!!bakhDocumentDate(form.date);
}
