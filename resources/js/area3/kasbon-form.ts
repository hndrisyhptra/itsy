import { today } from './domain';
import type { KasbonData } from './kasbon-document';
import type { KasbonRow } from './kasbon-content';
import {kasbonWithAdditional,type KasbonSettlement } from './kasbon-settlement';
import {EVP_SIGNATORY} from './evp-signatory';

export const KASBON_DEFAULTS={place:'Surabaya',evp:EVP_SIGNATORY.name,businessSupport:"ARIZA ARBA'ATUS S"};
export type KasbonInput={settlementUserId?:string;costCenter:string;wbs:string;activity:string;place:string;date:string;evp:string;businessSupport:string;rows:KasbonRow[]};
/** Frozen legacy input remains available to historical callers; the submission form passes a canonical quote. */
export function kasbonInput(value:number|KasbonSettlement,previous?:KasbonData,projectCode?:string):KasbonInput {
  const amount=typeof value==='number'?value:value.net;
  const rows:KasbonRow[]=typeof value==='number'
    ?previous?.rows.reduce((n,r)=>n+Number(r.amount),0)===amount?previous.rows.map(r=>({...r,amount:String(r.amount)})):[{accountCode:'',accountName:'',text:'',amount:String(amount)}]
    :kasbonComponentRows(value,previous);
  return {settlementUserId:previous?.settlementUserId??'',costCenter:previous?.costCenter??'',wbs:projectCode??previous?.wbs??'',activity:previous?.activity??'',place:previous?.place??KASBON_DEFAULTS.place,date:today(),
    evp:KASBON_DEFAULTS.evp,businessSupport:previous?.businessSupport??KASBON_DEFAULTS.businessSupport,
    rows};
}

/** Jasa is net of the existing frozen quote tax; Material stays intact. No per-row tax rounding. */
export function kasbonComponentRows(quote:KasbonSettlement,previous?:KasbonData):KasbonRow[]{
  const serviceCents=BigInt(Math.round(quote.net*100))-BigInt(Math.round((quote.additional?.amount??0)*100))-BigInt(Math.round(quote.material*100));
  const parts=[{component:'service' as const,amount:Number(serviceCents)/100},{component:'material' as const,amount:quote.material}].filter(r=>r.amount>0);
  const base=parts.map(part=>{
    const matches=previous?.rows.filter(r=>r.component===part.component)??[];
    // A historical untyped row is reusable only when the old/new bill have one identical component.
    const old=matches.length===1?matches[0]:previous?.rows.length===1&&!previous.rows[0].component&&parts.length===1&&previous.settlement&&
      (part.component==='service'?previous.settlement.material===0:previous.settlement.service===0)?previous.rows[0]:undefined;
    return {component:part.component,accountCode:old?.accountCode??'',accountName:old?.accountName??'',text:old?.text??'',amount:String(part.amount)};
  });
  return [...base,...(previous?.rows.filter(r=>r.component==='additional').map(r=>({...r,amount:String(r.amount)}))??[])];
}

export const KASBON_MAX_ROWS=20;
/** One bounded pass over supplemental input, with exact integer-rupiah addition. */
export function kasbonAdditionalRows(rows:KasbonRow[],quote:KasbonSettlement){
 let total=0n,count=0,error='';
 for(const r of rows){if(r.component!=='additional')continue;count++;
  if(!r.componentName?.trim()||!r.accountCode.trim()||!r.accountName.trim()||!r.text.trim())error='Lengkapi komponen, No Akun, Nama Akun dan Teks / Keperluan biaya tambahan.';
  if(!/^\d{1,12}$/.test(r.amount)||BigInt(r.amount)<=0n){error='Isi nilai biaya tambahan dengan rupiah utuh positif.';continue;}
  total+=BigInt(r.amount);
 }
 if(rows.length>KASBON_MAX_ROWS)error='Maksimal 20 baris rincian kasbon.';
 if(count&&total+BigInt(Math.ceil(quote.net))>999999999999n)error='Total kasbon melebihi batas nominal yang didukung.';
 return {amount:Number(total),count,error,quote:count&&total>0n?kasbonWithAdditional(quote,Number(total),count):quote};
}
