import {isWholeVolume,VOLUME_MESSAGE} from './whole-volume';
import {type State,type Project,type Deal,type Spk,type DealRow,now,money} from './domain';
import {bakhPeriod} from './bakh-schedule';
import {syncBakhSigner} from './bakh-signer';
import {syncSpkSigner} from './spk-signer';
import {canReviseSubmission} from './workflow';
export interface DraftSource {boq:{id:string;khsId:string;qty:number;m:number|null;s:number|null}[];mandor:{rowId:string;qtyM:number;qtyS:number;priceM:number;priceS:number}[];period:{start:string;end:string}|null;name:string;branch:string;unit:string;date:string;head:string}
export interface DraftSyncRecord {id:string;at:string;actorUserId:string;dealId:string;changes:{rowId:string;before:DealRow|null;after:DealRow|null}[];period:{before:{start:string;end:string};after:{start:string;end:string}}}
export interface DraftSyncChange {code:string;detail:string}
export const DRAFT_SYNC_REQUIRED='Draf BA KH/SPK belum mengikuti PP terbaru. Buka Edit PP lalu pilih Sync Draf BA KH.';
/** Only quantities that followed the whole old Owner quantity continue following it. Manual subsets stay manual. */
export function alignDraftPlanVolumes(p:Project,old?:Project):Project{
 if(!old||p.parentId||!p.planBudget||!old.planBudget)return p;
 const owners=new Map(p.boq.map(r=>[r.id,r])),prior=new Map(old.boq.map(r=>[r.id,r])),plans=new Map(old.planBudget.mandor.map(r=>[r.rowId,r]));
 return {...p,planBudget:{...p.planBudget,mandor:p.planBudget.mandor.map(r=>{const source=owners.get(r.rowId),before=prior.get(r.rowId),plan=plans.get(r.rowId);if(!source||!before||!plan)return r;return {...r,...(before.m!==null&&source.m!==null&&r.qtyM===plan.qtyM&&plan.qtyM===before.qty?{qtyM:source.qty}:{}),...(before.s!==null&&source.s!==null&&r.qtyS===plan.qtyS&&plan.qtyS===before.qty?{qtyS:source.qty}:{})};})}};
}
export function draftSource(s:Pick<State,'projects'>,p:Project):DraftSource{
 const root=p.parentId?s.projects.find(v=>v.id===p.rootId):p,period=bakhPeriod(p),head=p.unit==='Operation'?'General Manager Operation':'Head of PMO';
 return {boq:(root?.boq??[]).filter(r=>!p.parentId||!!p.allocations[r.id]).map(r=>({id:r.id,khsId:r.khsId,qty:p.parentId?Math.max(p.allocations[r.id]?.m??0,p.allocations[r.id]?.s??0):r.qty,m:r.m,s:r.s})),mandor:(p.planBudget?.mandor??[]).map(r=>({rowId:r.rowId,qtyM:r.qtyM,qtyS:r.qtyS,priceM:r.priceM,priceS:r.priceS})),period:period?{start:period.start,end:period.end}:null,name:p.name,branch:p.branch,unit:p.unit,date:p.date,head:p.approverUserIds?.[head]??''};
}
/** JSON object key order is not content. Preserve array order and omit undefined object fields like JSON. */
export function sameDraftValue(a:unknown,b:unknown):boolean{
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
 if(Array.isArray(a)||Array.isArray(b))return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>sameDraftValue(v,b[i]));
 const x=a as Record<string,unknown>,y=b as Record<string,unknown>,keys=Object.keys(x).filter(k=>x[k]!==undefined),other=Object.keys(y).filter(k=>y[k]!==undefined);
 return keys.length===other.length&&keys.every(k=>Object.hasOwn(y,k)&&sameDraftValue(x[k],y[k]));
}
const same=sameDraftValue;
/** Compare editable inputs, including assignments; server receipts/audits are not unsaved form input. */
export function draftFormChanged(p:Project,old?:Project){
 return !old||(['name','unit','branch','projectCode','date','issueDate','documentDatePolicy','workStartDate','intro','team','teamText','durationDays','schedule','costs','risk','communication','quality','closing','planBudget','riskLevel','signatureRows','boq','boqUpload','approverUserIds','paymentApproverUserIds','pmUserId','managerUserId','allocations','continuationNotes','budgetPidSelection'] as const).some(field=>!same(p[field],old[field]));
}
export function draftSyncGuard(s:State,p:Project):string{
 if(p.contractBundle?.version!==1||!canReviseSubmission(p)||p.approvals?.length||p.headApprovalReopen)return 'Paket PP harus berupa draf/revisi yang boleh diedit tanpa approval aktif atau koreksi khusus.';
 const deals=s.deals.filter(d=>d.projectId===p.id),ids=new Set(deals.map(d=>d.id)),orders=s.spks.filter(v=>ids.has(v.dealId)),orderIds=new Set(orders.map(v=>v.id));
 if(deals.length!==1||orders.length>1)return 'Sinkronisasi memerlukan satu draf BA KH dan maksimal satu draf SPK pada PP yang tepat. Periksa daftar dokumen terkait.';
 if(deals.some(d=>d.status!=='Draft')||orders.some(v=>v.status!=='Draft'))return 'BA KH dan SPK Terbit/Sah tetap terkunci; sinkronisasi hanya untuk dokumen Draft.';
 if(s.terms.some(t=>t.status!=='Cancel'&&orderIds.has(t.spkId))||s.projects.some(v=>v.parentId===p.id))return 'Paket sudah mempunyai BA RP/pembayaran atau PP lanjutan; sinkronisasi draf ditahan.';
 return '';
}
export function planDraftSync(s:State,old:Project,p:Project){
 const reason=draftSyncGuard(s,old);if(reason)throw Error(reason);
 const d=s.deals.find(d=>d.projectId===p.id)!,source=draftSource(s,p),baseline=old.contractBundle?.draftSources?.[d.id]??draftSource(s,old),owners=new Map(source.boq.map(r=>[r.id,r])),prior=new Map(baseline.boq.map(r=>[r.id,r])),mandor=new Map(source.mandor.map(r=>[r.rowId,r])),oldPlan=new Map(baseline.mandor.map(r=>[r.rowId,r])),previous=new Map(d.rows.map(r=>[r.rowId,r]));
 const catalog=new Map(s.khs.map(k=>[k.id,k])),changes:DraftSyncChange[]=[],review:string[]=[];
 const rows=source.boq.map(row=>{
  const oldRow=previous.get(row.id),plan=mandor.get(row.id),beforePlan=oldPlan.get(row.id),code=catalog.get(row.khsId)?.code??row.khsId,isNew=!prior.has(row.id);
  const r:DealRow=oldRow?{...oldRow}:{rowId:row.id,m:false,s:false,qm:0,qs:0,pm:0,ps:0,sphM:0,sphS:0,offerM:0,offerS:0,capM:row.m,capS:row.s};
  r.capM=row.m;r.capS=row.s;
  for(const c of ['m','s'] as const){
   const q=c==='m'?'qm':'qs',price=c==='m'?'pm':'ps',sph=c==='m'?'sphM':'sphS',offer=c==='m'?'offerM':'offerS',quantity=c==='m'?'qtyM':'qtyS',planPrice=c==='m'?'priceM':'priceS';
   const limit=Math.max(0,Math.min(row.qty,plan?.[quantity]??row.qty)),oldLimit=beforePlan?.[quantity]??prior.get(row.id)?.qty??limit,ceiling=Math.max(0,Math.min(row[c]??0,plan?.[planPrice]??row[c]??0));
   if(!oldRow&&isNew&&plan&&plan[quantity]>0&&row[c]!==null){r[c]=true;r[q]=limit;r[price]=ceiling;r[sph]=ceiling;r[offer]=ceiling;}
   if(row[c]===null||limit===0){r[c]=false;r[q]=0;}
   else if(r[c]){
    const previousQty=r[q];r[q]=previousQty===oldLimit?limit:Math.min(previousQty,limit);
    if(previousQty>limit&&previousQty!==oldLimit)review.push(`${code} · volume ${c==='m'?'Material':'Jasa'} dibatasi ${limit}; periksa kembali.`);
   }
   for(const field of [price,sph] as const)if(r[c]&&r[field]>ceiling){const oldPrice=r[field];r[field]=ceiling;review.push(`${code} · ${field===sph?'SPH':'Harga Kesepakatan'} ${c==='m'?'Material':'Jasa'} ${money(oldPrice)} → ${money(ceiling)}; periksa kembali.`);}
  }
  if(!isWholeVolume(r.qm)||!isWholeVolume(r.qs))throw Error(VOLUME_MESSAGE);
  if(!oldRow||!same(oldRow,r))changes.push({code,detail:!oldRow?'Item ditambahkan / tersedia pada draf.':`Volume M ${oldRow.qm} → ${r.qm}, J ${oldRow.qs} → ${r.qs}; referensi/harga disesuaikan bila diperlukan.`});
  return r;
 });
 for(const r of d.rows)if(!owners.has(r.rowId))changes.push({code:catalog.get(prior.get(r.rowId)?.khsId??'')?.code??r.rowId,detail:'Item dihapus dari lingkup draf; referensi SQL bersejarah tetap dilindungi.'});
 const temp={...s,projects:s.projects.map(v=>v.id===p.id?p:v)},deal=syncBakhSigner(temp,{...d,rows,start:source.period?.start??'',end:source.period?.end??''});
 if(!source.period)throw Error('Lengkapi jadwal pekerjaan PP sebelum sinkronisasi draf.');
 if(d.start!==deal.start||d.end!==deal.end)changes.push({code:'Jadwal',detail:`Periode BA KH mengikuti ${deal.start} s.d. ${deal.end}.`});
 const spks=s.spks.filter(v=>v.dealId===d.id).map(v=>syncSpkSigner(temp,{...v,start:v.start===d.start||v.start<deal.start?deal.start:v.start,end:v.end===d.end||v.end>deal.end?deal.end:v.end}));
 if(spks.some(v=>v.start>v.end))throw Error('Periode SPK tidak sesuai jadwal baru. Periksa tanggal pada SPK.');
 return {deal,spks,source,changes,review,needed:!same(baseline,source)||changes.length>0};
}
export function rememberDraftSources(s:State,old:Project|undefined,p:Project){
 if(!old||!p.contractBundle||same(draftSource(s,old),draftSource(s,p)))return;
 const sources={...p.contractBundle.draftSources};for(const d of s.deals)if(d.projectId===p.id&&d.status==='Draft'&&!sources[d.id])sources[d.id]=draftSource(s,old);
 p.contractBundle={...p.contractBundle,draftSources:sources};
}
export function applyDraftSync(s:State,old:Project,p:Project){
 const plan=planDraftSync(s,old,p),original=s.deals.find(d=>d.id===plan.deal.id)!;s.deals=s.deals.map(d=>d.id===plan.deal.id?plan.deal:d);const orders=new Map(plan.spks.map(v=>[v.id,v]));s.spks=s.spks.map(v=>orders.get(v.id)??v);
 const originalRows=new Map(original.rows.map(r=>[r.rowId,r]));const beforeRows=new Map(plan.deal.rows.map(r=>[r.rowId,r]));
 p.contractBundle={...old.contractBundle!,draftSources:{...old.contractBundle?.draftSources,[plan.deal.id]:plan.source},draftReview:{...old.contractBundle?.draftReview,[plan.deal.id]:plan.review},draftSync:{id:crypto.randomUUID(),at:now(),actorUserId:s.actorUserId??'',dealId:plan.deal.id,changes:[...new Set([...original.rows.map(r=>r.rowId),...plan.deal.rows.map(r=>r.rowId)])].flatMap(rowId=>{const before=originalRows.get(rowId)??null,after=beforeRows.get(rowId)??null;return same(before,after)?[]:[{rowId,before,after}];}),period:{before:{start:original.start,end:original.end},after:{start:plan.deal.start,end:plan.deal.end}}}};
 return plan;
}
export function draftSyncPending(s:State,p:Project){
 if(p.contractBundle?.version!==1)return false;const sources=p.contractBundle.draftSources;if(!sources)return false;
 const source=draftSource(s,p);return s.deals.some(d=>d.projectId===p.id&&!!sources[d.id]&&!same(sources[d.id],source));
}
