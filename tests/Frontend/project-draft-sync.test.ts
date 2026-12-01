import {APPROVERS_V3} from '../../resources/js/area3/workflow';
import {applyPlanTemplate} from '../../resources/js/area3/plan-template';
import {applyBudgetPlan} from '../../resources/js/area3/plan-budget';
import {setCommandRecorder} from '../../resources/js/area3/commands';
import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../../resources/js/area3/seed';
import {type Project,saveDeal,blankDeal} from '../../resources/js/area3/domain';
import {planDraftSync,applyDraftSync,draftSyncPending,rememberDraftSources,draftSyncGuard,alignDraftPlanVolumes,draftFormChanged} from '../../resources/js/area3/project-draft-sync';
import {saveProjectBundle,submitProjectBundle} from '../../resources/js/area3/project-bundle';
function fixture(operation=false){
 const s=seed('D'),p=s.projects[0],d=s.deals[0],v=s.spks[0],k=s.khs[0];s.schema=3;s.role=operation?'Admin Operation':'Admin Konstruksi';s.terms=[];s.bapps=[];s.events=[];s.actorUserId='admin-sync';
 s.branches=[{id:'branch',name:'Surabaya',active:true,code:'R501'}];
 Object.assign(p,{status:'Draft',unit:operation?'Operation':'Konstruksi',branch:'Surabaya',workflowVersion:3,approvalScheme:operation?'operation-v1':'project-support-first',approvals:[],approvalHistory:[],contractBundle:{version:1,submissions:[]},date:'2026-11-01',workStartDate:'2026-11-04'});
 const head=operation?'General Manager Operation':'Head of PMO';p.approverUserIds={[head]:'head-sync'};s.users.push({id:'head-sync',name:'Head Sync',email:'head@example.test',role:head,active:true,branches:['Surabaya'],workUnits:[p.unit],accessScope:'REGION'},{id:'admin-sync',name:'Admin',email:'admin@example.test',role:s.role,active:true,branches:['Surabaya'],workUnits:[p.unit]});
 k.m=100;k.s=100;p.boq=[{...p.boq[0],id:'sync-row',khsId:k.id,qty:10,m:100,s:100,reviewed:true,version:k.version}];
 p.schedule=[{name:'Pelaksanaan',days:10,start:'2026-11-04',end:'2026-11-13'}];
 p.planBudget={version:2,mandor:[{rowId:'sync-row',qtyM:10,qtyS:10,priceM:70,priceS:70}],materials:[],bop:[],permit:0,usage:[]};
 Object.assign(d,{status:'Draft',projectId:p.id,start:'2026-11-04',end:'2026-11-13',rows:[{rowId:'sync-row',m:true,s:true,qm:10,qs:10,pm:50,ps:50,sphM:50,sphS:50,offerM:90,offerS:90,capM:100,capS:100}]});
 Object.assign(v,{status:'Draft',dealId:d.id,start:d.start,end:d.end,address:'Existing address',payeeVersion:7});return {s,p,d,v};
}
test('full quantities follow new plan, manual quantities/prices and identities are preserved in both units',()=>{
 for(const operation of [false,true]){const {s,p,d,v}=fixture(operation),next=structuredClone(p);next.boq[0].qty=8;next.planBudget!.mandor[0].qtyM=8;next.planBudget!.mandor[0].qtyS=8;const before=JSON.stringify(s),plan=planDraftSync(s,p,next);
 assert.equal(plan.deal.rows[0].qm,8);assert.equal(plan.deal.rows[0].qs,8);assert.equal(plan.deal.rows[0].pm,50);assert.equal(plan.deal.rows[0].offerM,90);assert.equal(plan.deal.id,d.id);assert.equal(plan.deal.no,d.no);assert.equal(plan.spks[0].id,v.id);assert.equal(plan.spks[0].payeeVersion,7);assert.equal(plan.spks[0].address,'Existing address');assert.equal(JSON.stringify(s),before);
 d.rows[0].qm=3;assert.equal(planDraftSync(s,p,next).deal.rows[0].qm,3);}
});
test('saved PP changes are pending until explicit sync, audit records old/new rows without modifying other PP',()=>{
 const {s,p,d}=fixture(),next=structuredClone(p);next.name+=' changed';next.boq[0].qty=8;next.planBudget!.mandor[0].qtyM=8;next.planBudget!.mandor[0].qtyS=8;
 const other={...structuredClone(p),id:'sibling',rootId:'sibling'};s.projects.push(other);const sibling=JSON.stringify(other);
 rememberDraftSources(s,p,next);s.projects[0]=next;assert(draftSyncPending(s,next));applyDraftSync(s,next,next);assert(!draftSyncPending(s,next));assert.equal(s.deals[0].rows[0].qm,8);assert.equal(next.contractBundle!.draftSync!.changes[0].before!.qm,10);assert.equal(next.contractBundle!.draftSync!.changes[0].after!.qm,8);assert.equal(next.contractBundle!.draftSync!.dealId,d.id);assert.equal(JSON.stringify(s.projects[1]),sibling);
});
test('lower price cap and custom excess quantity require review; normal BA KH save acknowledges after real validation',()=>{
 const {s,p,d}=fixture(),next=structuredClone(p);d.rows[0].qm=9;next.boq[0].qty=8;next.planBudget!.mandor[0].qtyM=8;next.planBudget!.mandor[0].qtyS=8;next.planBudget!.mandor[0].priceM=30;next.planBudget!.mandor[0].priceS=30;
 const plan=applyDraftSync(s,p,next);s.projects[0]=next;assert(plan.review.length>0);assert.equal(s.deals[0].rows[0].pm,30);assert.equal(s.deals[0].rows[0].qm,8);assert.equal(s.deals[0].rows[0].offerM,90);
 assert.throws(()=>submitProjectBundle(s,next.id),/Periksa penyesuaian/);saveDeal(s,s.deals[0],'save');assert.deepEqual(next.contractBundle!.draftReview![d.id],[]);
});
test('draft guards refuse locked, submitted, multiple, downstream, descendants and fractions without fake reset',()=>{
 for(const change of [(x:ReturnType<typeof fixture>)=>{x.p.status='Diajukan';},(x:ReturnType<typeof fixture>)=>{x.d.status='Sah';},(x:ReturnType<typeof fixture>)=>{x.v.status='Terbit';},(x:ReturnType<typeof fixture>)=>{x.s.deals.push({...x.d,id:'duplicate'});},(x:ReturnType<typeof fixture>)=>{x.s.terms.push({...seed('E').terms[0],spkId:x.v.id});},(x:ReturnType<typeof fixture>)=>{x.s.projects.push({...x.p,id:'child',parentId:x.p.id});}]){
 const x=fixture();change(x);const before=JSON.stringify(x.s);assert(draftSyncGuard(x.s,x.p));assert.throws(()=>planDraftSync(x.s,x.p,structuredClone(x.p)));assert.equal(JSON.stringify(x.s),before);}
 const x=fixture();x.d.rows[0].qm=.5;assert.throws(()=>planDraftSync(x.s,x.p,x.p),/bilangan bulat/);
});
test('source additions follow newly selected Mandor scope, removal updates only draft proposal and caps stay independent',()=>{
 const {s,p,d}=fixture(),next=structuredClone(p),row={...next.boq[0],id:'new-row'};next.boq.push(row);next.planBudget!.mandor.push({rowId:row.id,qtyM:0,qtyS:10,priceM:0,priceS:60});
 const plan=planDraftSync(s,p,next);assert.equal(plan.deal.rows.length,2);assert.equal(plan.deal.rows[1].m,false);assert.equal(plan.deal.rows[1].s,true);assert.equal(plan.deal.rows[1].qs,10);assert.equal(plan.deal.rows[1].ps,60);assert.equal(d.rows.length,1);
});
test('one normalized source works for 500 rows and plans remain read-only',()=>{
 const {s,p,d}=fixture();p.boq=Array.from({length:500},(_,i)=>({...p.boq[0],id:'row-'+i}));p.planBudget!.mandor=p.boq.map(r=>({rowId:r.id,qtyM:10,qtyS:10,priceM:70,priceS:70}));d.rows=p.boq.map(r=>({...d.rows[0],rowId:r.id}));const next=structuredClone(p);next.planBudget!.mandor.forEach(r=>r.priceS=40);const before=JSON.stringify(s),plan=planDraftSync(s,p,next);assert.equal(plan.deal.rows.length,500);assert(plan.deal.rows.every(r=>r.ps===40&&r.pm===50));assert.equal(JSON.stringify(s),before);
});
test('an existing draft cannot be recreated with a different ID and unchanged document number',()=>{
 const {s,p}=fixture(),input=blankDeal(s,p.id);input.mandor='New';assert.throws(()=>saveDeal(s,input,'save'),/sudah memiliki BA KH/);
});

test('editing only Owner quantity automatically carries a previously full Mandor quantity but preserves manual subsets',()=>{
 const {p}=fixture(),input=structuredClone(p);input.boq[0].qty=8;const before=JSON.stringify(input),next=alignDraftPlanVolumes(input,p);assert.equal(next.planBudget!.mandor[0].qtyM,8);assert.equal(next.planBudget!.mandor[0].qtyS,8);assert.equal(JSON.stringify(input),before);input.planBudget!.mandor[0].qtyM=3;assert.equal(alignDraftPlanVolumes(input,p).planBudget!.mandor[0].qtyM,3);
});

test('continue cannot skip saving changed approver assignments even when BOQ and Head stay the same',()=>{
 const {p}=fixture(),input=structuredClone(p);assert.equal(draftFormChanged(input,p),false);input.approverUserIds!['PM Konstruksi']='new-pm';assert.equal(draftFormChanged(input,p),true);
 const operation=fixture(true).p,next=structuredClone(operation);next.approverUserIds!['Officer 1 Operation']='new-officer';assert.equal(draftFormChanged(next,operation),true);
});

test('database JSON object key order does not make a successfully synchronized source pending again',()=>{
 const {s,p,d}=fixture();applyDraftSync(s,p,p);
 const reorder=(v:any):any=>Array.isArray(v)?v.map(reorder):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).reverse().map(([k,x])=>[k,reorder(x)])):v;
 p.contractBundle!.draftSources![d.id]=reorder(p.contractBundle!.draftSources![d.id]);
 assert.equal(draftSyncPending(s,p),false);
 assert.equal(planDraftSync(s,p,p).needed,false);
 const changed=structuredClone(p);changed.planBudget!.mandor[0].priceS--;
 assert.equal(draftSyncPending({...s,projects:[changed]},changed),true);
});

test('atomic submission captures only one command and refuses a SPK from a different package',()=>{
 const {s,p,v}=fixture();const commands:any[]=[];setCommandRecorder(c=>commands.push(c));
 try{assert.throws(()=>submitProjectBundle(s,p.id,{...v,dealId:'wrong-deal'}),/tidak sesuai paket/);assert.equal(commands.length,1);assert.equal(commands[0].command,'submitProjectBundle');assert.equal(commands[0].args[1].spk.dealId,'wrong-deal');}
 finally{setCommandRecorder();}
});

test('successful atomic package submission uses edited SPK in the same single command for both work units',()=>{
 for(const operation of [false,true]){
  const {s,p,d,v}=fixture(operation),roles=operation?['Officer 1 Operation','Manager Branch Operation','Officer 1 SS','Manager SS','General Manager Operation'] as const:APPROVERS_V3;
  p.documentDatePolicy='pre-work-issue-v1';p.issueDate='2026-11-01';p.durationDays=10;p.costs.permit=0;p.riskLevel='SEDANG';
  p.approverUserIds={};for(const [i,role]of roles.entries()){const id='approved-user-'+i;s.users.push({id,name:role,email:i+'@example.test',role,active:true,branches:['Surabaya'],workUnits:[p.unit],accessScope:'REGION'});p.approverUserIds[role]=id;}
  s.projects[0]=applyBudgetPlan(s,applyPlanTemplate(p,true,false));const saved=s.projects[0];
  Object.assign(d,{date:'2026-11-02'});Object.assign(v,{date:'2026-11-03',address:'Address',supervisor:'Old Waspang',phone:'08123',signer:'Valid signer',position:'Valid job'});
  applyDraftSync(s,saved,saved);saved.draftSyncBase={version:1,revision:12,signature:'a'.repeat(64)};
  const edited={...v,supervisor:'Edited Waspang',draftSyncBase:saved.draftSyncBase},commands:any[]=[];setCommandRecorder(c=>{commands.push(c);if(commands.length>1)throw Error('Duplicate command');});
  try{submitProjectBundle(s,saved.id,edited);}finally{setCommandRecorder();}
  assert.equal(commands.length,1);assert.equal(commands[0].command,'submitProjectBundle');assert.deepEqual(commands[0].args[1].draftSyncBase,edited.draftSyncBase);assert.equal(commands[0].args[1].spk.supervisor,'Edited Waspang');assert.equal(s.spks[0].supervisor,'Edited Waspang');assert.equal(s.spks[0].draftSyncBase,undefined);assert.equal(s.projects[0].status,'Diajukan');
 }
});
