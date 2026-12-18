import {bappPhysicalReady,earlyBapp} from './bapp-workflow';
import {canPrintBarp,barpParentReady} from './barp-content';
import {canUseBarm} from './barm-content';
import type {Bapp,Deal,Project,Spk,State,Term} from './domain';
import {packageSupport} from './document-package';

export const lopDocumentLabels={
  kasbon:'Form Kasbon',rekap:'Rekap Pertanggungan',pertanggungan:'Pertanggungan IF Project',nota:'Perincian Nota',
  kuitansi:'Kuitansi',mandor:'Eviden KTP dan Rekening Mandor',eviden:'BA Eviden Pekerjaan',
  'eviden-lampiran':'Lampiran BA Eviden Pekerjaan',bapp:'BAPP','bapp-lampiran':'Lampiran BAPP',
  barp:'BARP','barp-lampiran':'Lampiran BARP',bappm:'BAPPM',barm:'BARM',
  spk:'SPK','spk-lampiran':'Lampiran SPK',bakh:'BAKH','bakh-lampiran':'Lampiran BAKH',pp:'PP',
} as const;
export type LopDocumentKind=keyof typeof lopDocumentLabels;
type PaymentKind='kasbon'|'rekap'|'pertanggungan'|'nota'|'kuitansi'|'mandor'|'eviden'|'eviden-lampiran'|'bapp'|'bapp-lampiran'|'barp'|'barp-lampiran'|'bappm'|'barm';
export type LopDocumentPart=
  | {kind:'pp';p:Project}
  | {kind:'bakh'|'bakh-lampiran';p:Project;d:Deal}
  | {kind:'spk'|'spk-lampiran';p:Project;d:Deal;v:Spk}
  | {kind:PaymentKind;p:Project;d:Deal;v:Spk;t:Term;b?:Bapp;saved:ReturnType<typeof packageSupport>};

export function lopDocumentLabel(part:LopDocumentPart) {
  return [lopDocumentLabels[part.kind],part.p.no,'v' in part?part.v.no:'d' in part?part.d.no:'','t' in part?'Termin '+part.t.number:''].filter(Boolean).join(' · ');
}

export function lopRows(projects:Project[]) {
  const groups=new Map<string,Project[]>();
  const cancelled=new Set(projects.filter(p=>p.status==='Cancel').map(p=>p.id));
  for(const p of projects){
    const rootId=p.rootId||p.id;
    if(p.status==='Cancel'||cancelled.has(rootId))continue;
    const group=groups.get(rootId);
    if(group)group.push(p);
    else groups.set(rootId,[p]);
  }
  return Array.from(groups,([id,plans])=>{
    const root=plans.find(p=>p.id===id)??plans[0];
    return {id,root,plans:[root,...plans.filter(p=>p!==root)]};
  });
}

export function lopDocumentParts(s:State,plans:Project[]):LopDocumentPart[] {
  const byKind=new Map<LopDocumentKind,LopDocumentPart[]>();
  const planIds=new Set(plans.map(p=>p.id));
  const deals=s.deals.filter(d=>planIds.has(d.projectId));
  const dealIds=new Set(deals.map(d=>d.id));
  const orders=s.spks.filter(v=>dealIds.has(v.dealId));
  const orderIds=new Set(orders.map(v=>v.id));
  const terms=s.terms.filter(t=>orderIds.has(t.spkId)&&t.status!=='Cancel').sort((a,b)=>a.number-b.number);
  const completions=new Map(s.bapps.map(b=>[b.termId,b]));
  function index<T>(rows:T[],key:(row:T)=>string) {
    const result=new Map<string,T[]>();
    for(const row of rows){
      const id=key(row),group=result.get(id);
      if(group)group.push(row);
      else result.set(id,[row]);
    }
    return result;
  }
  const dealsByPlan=index(deals,d=>d.projectId),ordersByDeal=index(orders,v=>v.dealId),termsByOrder=index(terms,t=>t.spkId);
  function add(part:LopDocumentPart){
    const group=byKind.get(part.kind);
    if(group)group.push(part);
    else byKind.set(part.kind,[part]);
  }
  for(const p of plans){
    if(p.status==='Cancel')continue;
    if(p.no.trim()&&p.name.trim())add({kind:'pp',p});
    for(const d of dealsByPlan.get(p.id)??[]){
      if(d.rows.length&&d.no.trim()&&d.date){
        add({kind:'bakh',p,d});
        add({kind:'bakh-lampiran',p,d});
      }
      for(const v of ordersByDeal.get(d.id)??[]){
        if(v.no.trim()&&v.date){
          add({kind:'spk',p,d,v});
          if(d.rows.length)add({kind:'spk-lampiran',p,d,v});
        }
        for(const t of termsByOrder.get(v.id)??[]){
          if(!canUseBarm(p,d,v,t))continue;
          const b=completions.get(t.id),saved=packageSupport(s,t);
          const payment=(kind:PaymentKind)=>add({kind,p,d,v,t,b,saved});
          if(t.kasbon){
            payment('kasbon');
            if(t.ifProject?.kasbonId===t.kasbon.id){
              payment('rekap');
              if(t.ifProjectDetails?.pertanggungan?.kasbonId===t.kasbon.id)payment('pertanggungan');
              if(t.ifProjectDetails?.['perincian-nota']?.kasbonId===t.kasbon.id)payment('nota');
            }
          }
          if(saved.receipt)payment('kuitansi');
          if(saved.mandor?.bankFileId&&saved.mandor.ktpFileId)payment('mandor');
          if(saved.baEvidence)payment('eviden');
          if(saved.baFiles.length)payment('eviden-lampiran');
          const barpReady=barpParentReady(p,d,v,t)&&canPrintBarp(t);
          if(b?.status==='Sah'&&(earlyBapp(b)?barpParentReady(p,d,v,t)&&bappPhysicalReady(b,t):barpReady)){
            payment('bapp');payment('bapp-lampiran');
          }
          if(barpReady){payment('barp');payment('barp-lampiran');}
          if(saved.bappm)payment('bappm');
          if(saved.barm)payment('barm');
        }
      }
    }
  }
  return (Object.keys(lopDocumentLabels) as LopDocumentKind[]).flatMap(kind=>byKind.get(kind)??[]);
}
