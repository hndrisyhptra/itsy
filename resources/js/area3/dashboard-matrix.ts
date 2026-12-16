import { settlementRecorded } from './payment-settlement';
import { paymentDue } from './kasbon-settlement';
import { type State, type Project, type Deal, type Spk, type Term, boqTotal, round, termTotalForDeal } from './domain';

export interface MatrixTotals { projects:number; open:number; closed:number; plans:number; requested:number; paid:number; total:number; missingCodes:number }
export interface MatrixBranch { id:string; name:string; regionId:string; regionName:string; totals:MatrixTotals }
export interface MatrixRegion { id:string; name:string; branches:MatrixBranch[]; totals:MatrixTotals }
export interface MatrixPlanDetail { id:string; no:string; name:string; code:string; branch:string; branchId:string; regionId:string; status:Project['status']; parentId?:string; closed:boolean; requested:number; paid:number; total:number }
export interface MatrixPaymentDetail { id:string; planId:string; spkNo:string; number:number; type:Term['type']; apm:string; status:Term['status']; requested:number; amount:number }
export interface DashboardMatrixData { regions:MatrixRegion[]; totals:MatrixTotals; plans:MatrixPlanDetail[]; payments:MatrixPaymentDetail[] }
const normalized=(value:string)=>value.trim().toUpperCase();
const empty=():MatrixTotals=>({projects:0,open:0,closed:0,plans:0,requested:0,paid:0,total:0,missingCodes:0});

/** Active gross submissions; a late scan correction never removes a fully paid bill. */
export function dashboardSubmittedPayment(t:Term,gross:number):boolean{
  if(!['Diajukan','Disetujui'].includes(t.status))return false;
  if(t.status==='Disetujui'&&settlementRecorded(t)&&t.paid>0&&t.paid>=paymentDue(t,gross))return true;
  return t.financePayment?.status!=='Dikembalikan'&&t.paymentRequest?.status!=='Dikembalikan'&&t.scan?.status!=='Perlu Koreksi';
}

/** Read model of authorized saved rows only. Classification sees all visible PP, even when a Branch is selected. */
export function dashboardMatrix(s:State,branch=''):DashboardMatrixData {
  const branches=new Map<string,MatrixBranch>();
  for(const b of s.branches??[]){
    const key=normalized(b.name);if(!key)continue;
    branches.set(key,{id:b.id,name:b.name,regionId:b.regionId||'unassigned',regionName:b.regionName?.trim()||'Region belum ditetapkan',totals:empty()});
  }
  const plans=new Map<string,{project:Project;deals:Deal[];requested:number;paid:number;closed:boolean}>();
  const codes=new Map<string,{closed:boolean}>();
  for(const p of s.projects){
    if(p.status==='Cancel')continue;
    plans.set(p.id,{project:p,deals:[],requested:0,paid:0,closed:false});
    const code=normalized(p.projectCode);if(code)codes.set(code,{closed:true});
    const key=normalized(p.branch);
    if(!branches.has(key))branches.set(key,{id:`legacy:${key}`,name:p.branch,regionId:'unassigned',regionName:'Region belum ditetapkan',totals:empty()});
  }
  const deals=new Map<string,{deal:Deal;spks:Spk[]}>();
  for(const d of s.deals){const p=plans.get(d.projectId);if(!p)continue;p.deals.push(d);deals.set(d.id,{deal:d,spks:[]});}
  const orders=new Map<string,{spk:Spk;terms:Term[];closed:boolean}>();
  for(const v of s.spks){const d=deals.get(v.dealId);if(!d)continue;d.spks.push(v);orders.set(v.id,{spk:v,terms:[],closed:false});}
  const settled=new Map<string,boolean>(),payments:MatrixPaymentDetail[]=[];
  for(const t of s.terms){
    if(t.status==='Cancel')continue;
    const order=orders.get(t.spkId);if(!order)continue;
    order.terms.push(t);const d=deals.get(order.spk.dealId)!.deal;
    const amount=termTotalForDeal(d,t),paid=Number.isFinite(t.paid)?Math.max(0,round(t.paid)):0;
    settled.set(t.id,t.status==='Disetujui'&&settlementRecorded(t)&&amount>0&&paid>=paymentDue(t,amount));
    if(order.spk.status==='Sah'&&['Diajukan','Disetujui'].includes(t.status)){
      const requested=dashboardSubmittedPayment(t,amount)?amount:0,actualPaid=t.status==='Disetujui'?paid:0;
      const plan=plans.get(d.projectId)!;plan.requested+=requested;plan.paid+=actualPaid;
      payments.push({id:t.id,planId:d.projectId,spkNo:order.spk.no,number:t.number,type:t.type,apm:t.apm,status:t.status,requested,amount:actualPaid});
    }
  }
  for(const order of orders.values()){
    const last=order.terms.reduce<Term|undefined>((previous,t)=>!previous||t.number>previous.number?t:previous,undefined);
    order.closed=order.spk.status==='Sah'&&!!last&&last.type==='Final'&&order.terms.every(t=>settled.get(t.id)===true);
  }
  for(const p of plans.values()){
    p.closed=p.project.status==='Sah'&&p.deals.length>0&&p.deals.every(d=>{
      const record=deals.get(d.id)!;return d.status==='Sah'&&record.spks.length>0&&record.spks.every(v=>orders.get(v.id)!.closed);
    });
    const code=normalized(p.project.projectCode);if(code&&!p.closed)codes.get(code)!.closed=false;
  }
  const regions=new Map<string,MatrixRegion>();
  const branchCodes=new Map<string,Set<string>>(),regionCodes=new Map<string,Set<string>>(),allCodes=new Set<string>();
  const totals=empty(),details:MatrixPlanDetail[]=[];
  for(const [key,b] of branches){
    if(branch&&key!==normalized(branch))continue;
    let region=regions.get(b.regionId);
    if(!region){region={id:b.regionId,name:b.regionName,branches:[],totals:empty()};regions.set(b.regionId,region);regionCodes.set(b.regionId,new Set());}
    region.branches.push(b);branchCodes.set(key,new Set());
  }
  for(const {project:p,requested,paid} of plans.values()){
    const key=normalized(p.branch);if(!branchCodes.has(key))continue;
    const b=branches.get(key)!,r=regions.get(b.regionId)!;
    const code=normalized(p.projectCode);
    if(code){branchCodes.get(key)!.add(code);regionCodes.get(r.id)!.add(code);allCodes.add(code);}
    const boq=p.parentId?0:boqTotal(p);
    details.push({id:p.id,no:p.no,name:p.name,code,branch:p.branch,branchId:b.id,regionId:r.id,status:p.status,parentId:p.parentId,closed:!!code&&codes.get(code)!.closed,requested:round(requested),paid:round(paid),total:boq});
    for(const sum of [b.totals,r.totals,totals]){sum.plans++;sum.requested+=requested;sum.paid+=paid;sum.total+=boq;if(!code)sum.missingCodes++;}
  }
  function finish(sum:MatrixTotals,ids:Set<string>){sum.projects=ids.size;sum.closed=[...ids].filter(code=>codes.get(code)!.closed).length;sum.open=sum.projects-sum.closed;sum.requested=round(sum.requested);sum.paid=round(sum.paid);sum.total=round(sum.total);}
  for(const [key,b] of branches)if(branchCodes.has(key))finish(b.totals,branchCodes.get(key)!);
  for(const r of regions.values()){finish(r.totals,regionCodes.get(r.id)!);r.branches.sort((a,b)=>a.name.localeCompare(b.name,'id'));}
  finish(totals,allCodes);
  return {regions:[...regions.values()].sort((a,b)=>a.id==='unassigned'?1:b.id==='unassigned'?-1:a.name.localeCompare(b.name,'id')),totals,plans:details,payments:payments.filter(t=>branchCodes.has(normalized(plans.get(t.planId)!.project.branch)))};
}
