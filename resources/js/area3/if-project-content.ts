import {bakhDocumentDate} from './bakh-content';
import {paymentSigner} from './barp-signers';
import {type Project,type Role,type State,type Term} from './domain';
import {evpSignatory} from './evp-signatory';
import type {KasbonData,KasbonRow} from './kasbon-content';

export const ifSignerSlots=['support','pm','maker','evp','head','finance'] as const;
export const ifSignerLabels={support:'Mgr Project Support',pm:'Pemilik Anggaran (PM)',maker:'Pembuat / Pengaju',evp:'EVP',head:'Head of PMO',finance:'Pengelola IF'};
type SignerSlot=typeof ifSignerSlots[number];
export interface IfProjectForm {
  kasbonId:string;
  unit:string;
  costCenter:string;
  project:string;
  place:string;
  date:string;
  number:string;
  received:string;
  completed:string;
  docId:string;
  signers:Record<SignerSlot,{name:string;title:string}>;
}
export type IfKasbon=Pick<KasbonData,'unit'|'costCenter'|'project'|'projectCode'|'wbs'|'place'|'date'|'amount'|'settlement'|'rows'|'signers'|'issuer'|'issuerJob'|'printSigner'>;
const text=(s?:string)=>s?.trim()??'';
export const ifDate=(value:string)=>bakhDocumentDate(value)?.full??'';
export const ifCanEdit=(s:Pick<State,'role'>)=>['Admin Konstruksi','Admin Operation','Superadmin','Finance'].includes(s.role);

export function ifProjectDefaults(s:State,p:Project,t:Term,kasbonId:string,k:IfKasbon):IfProjectForm {
  const person=(role:Role,title:string)=>{
    const saved=k.signers?.[role],fallback=paymentSigner(s,p,t,role,true);
    return {name:text(saved?.name)||fallback.name,title:text(saved?.job)||fallback.job||title};
  };
  const evp=evpSignatory(s);
  const pm=person('PM Konstruksi','PROJECT MANAGER');
  const pmId=t.approverUserIds?.['PM Konstruksi']||p.approverUserIds?.['PM Konstruksi']||t.pmUserId||p.pmUserId;
  const pmUser=s.users.find(u=>u.id===pmId&&u.role==='PM Konstruksi');
  if(!pm.name&&pmUser){pm.name=pmUser.name;pm.title=text(pmUser.jabatan)||pm.title;}
  return {kasbonId,unit:k.unit,costCenter:k.costCenter,project:k.project||p.name,place:k.place||p.branch,date:k.date,
    number:'',received:'',completed:'',docId:'',
    signers:{
      support:person('Mgr Project Support','MGR PROJECT SUPPORT AREA JAWA BALI'),
      pm,maker:{name:k.issuer,title:text(k.issuerJob)||'PENGAJU KASBON'},
      evp:{name:evp.name,title:evp.job},
      head:person('Head of PMO','HEAD OF PMO AREA JAWA BALI'),
      finance:k.printSigner?{name:k.printSigner.name,title:k.printSigner.job}:person('Mgr Finance & Settlement','MGR FINANCE & SETTLEMENT AREA JAWA BALI'),
    }};
}

export function validIfProject(form:IfProjectForm) {
  return [form.unit,form.costCenter,form.project,form.place].every(value=>!!value.trim())&&!!ifDate(form.date)
    &&(!form.received||!!ifDate(form.received))&&(!form.completed||!!ifDate(form.completed));
}

const cents=(value:number|string)=>Math.round(Number(value)*100);
const fmt=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
export const ifMoney=(cents:number)=>fmt.format(cents/100);

export function ifProjectLines(k:IfKasbon,t:Term,p:Project) {
  const saved=k.settlement??t.kasbon?.settlement;
  const tax=saved?cents(saved.withheld):0,net=cents(k.amount);
  const rows=k.rows.map(row=>({row,net:cents(row.amount)}));
  if(!rows.length||rows.some(item=>!Number.isSafeInteger(item.net)||item.net<=0)||!Number.isSafeInteger(tax)||tax<0
    ||rows.reduce((sum,item)=>sum+item.net,0)!==net||(saved&&cents(saved.net)!==net)){
    throw Error('Rincian IF Project belum dapat dibentuk karena nilai baris kasbon dan total pengajuan tidak sesuai.');
  }
  let serviceIndex=rows.findIndex(item=>item.row.component==='service');
  if(tax&&serviceIndex<0){
    const serviceNet=cents(saved!.service)-tax,material=cents(saved!.material);
    const exact=rows.map((item,i)=>item.net===serviceNet&&!item.row.component?i:-1).filter(i=>i>=0);
    if(exact.length===1)serviceIndex=exact[0];
    else if(rows.every(item=>!item.row.component)&&serviceNet>0&&material>=0&&serviceNet+material===net){
      const legacy=(component:KasbonRow['component'],amount:number)=>({row:{component,accountCode:'',accountName:'',text:'',amount:String(amount/100)},net:amount});
      rows.splice(0,rows.length,legacy('service',serviceNet),...(material>0?[legacy('material',material)]:[]));
      serviceIndex=0;
    }else throw Error('Komponen jasa untuk PPh pada kasbon tersimpan belum dapat dikenali.');
  }
  const projectId=text(k.projectCode)||text(k.wbs)||p.projectCode;
  const lines=rows.map(({row,net},i)=>{
    const pph=i===serviceIndex?tax:0,label=row.component==='service'?'Jasa':row.component==='material'?'Material':row.componentName;
    const detail=text(row.text);
    const description=label
      ?(detail?(detail.toLowerCase().startsWith(label.toLowerCase())?detail:label+' · '+detail):label+' swakelola pekerjaan '+(k.project||p.name))
      :detail||text(row.accountName)||'Pengajuan kasbon';
    const dateValue=t.receipt?.date||k.date;
    const category=row.component==='service'||pph?'Jasa Swakelola':row.component==='material'?'Material Swakelola':row.componentName||text(row.accountName)||'Swakelola';
    return {date:ifDate(dateValue),dateValue,category,number:t.receipt?.number??'',description,projectId,account:text(row.accountCode),gross:net+pph,pph,net};
  });
  const accounts=[...new Set(lines.map(row=>row.account).filter(Boolean))];
  return {lines,projectId,account:accounts.length===1?accounts[0]:'',gross:net+tax,tax,net,knownTax:!!saved};
}
