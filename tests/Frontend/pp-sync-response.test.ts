import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../../resources/js/area3/seed';
import {saveProjectBundle} from '../../resources/js/area3/project-bundle';
import {commandResponseMs,isProjectDraftSync} from '../../resources/js/area3/pp-save-confirmation';

test('only explicit Draft bundle synchronization gets 120 seconds; draft and approvals keep their limits',()=>{
 const c={command:'saveProjectBundle',args:[{id:'pp'},false,true]};assert.equal(isProjectDraftSync(c),true);assert.equal(commandResponseMs(c),120000);
 assert.equal(commandResponseMs({...c,args:[{id:'pp'},false]}),60000);assert.equal(commandResponseMs({command:'saveProject',args:[{id:'pp'},false]}),60000);
 assert.equal(commandResponseMs({...c,args:[{id:'pp'},true,true]}),20000);assert.equal(commandResponseMs({command:'decideProject',args:['pp','Setujui']}),20000);
});

test('lost Sync response recovers exact committed canonical children once, never retries POST or assumes success from existence',async()=>{
 const initial=seed('D'),p=initial.projects[0],d=initial.deals[0],v=initial.spks[0];initial.schema=3;initial.role='Admin Konstruksi';p.unit='Konstruksi';initial.terms=[];initial.bapps=[];initial.events=[];
 p.workflowVersion=3;p.approvalScheme='project-support-first';p.status='Draft';p.contractBundle={version:1,submissions:[]};p.approvals=[];p.approvalHistory=[];p.documentDatePolicy=undefined;p.issueDate=undefined;
 p.planBudget=undefined;p.planTemplateVersion=undefined;p.workStartDate=undefined;
 d.status='Draft';v.status='Draft';d.rows=d.rows.filter(r=>p.boq.some(b=>b.id===r.rowId));
 const keys=['window','localStorage','fetch','setTimeout'],originals=new Map(keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])),cache=new Map<string,string>(),timers:number[]=[],calls:any[]=[];
 const win=new EventTarget();Object.assign(win,{__AREA3__:{state:initial,revision:0,csrf:'qa',basePath:'/its',scenarios:{},account:{id:'qa',role:initial.role,branches:[p.branch]}}});
 const realTimer=globalThis.setTimeout;let body:any,server=structuredClone(initial),revision=0,mode='committed';
 Object.defineProperty(globalThis,'window',{configurable:true,value:win});Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>cache.get(k)??null,setItem:(k:string,v:string)=>cache.set(k,v),removeItem:(k:string)=>cache.delete(k)}});
 Object.defineProperty(globalThis,'setTimeout',{configurable:true,value:(fn:()=>void,ms:number,...args:unknown[])=>{timers.push(ms);return realTimer(fn,ms===120000?0:ms,...args);}});
 Object.defineProperty(globalThis,'fetch',{configurable:true,value:async(url:string,options:RequestInit)=>{
  calls.push({url,options});if(options.method==='POST'){
   body=JSON.parse(options.body as string);assert.equal(body.args[2],true);saveProjectBundle(server,body.args[0],false,true);revision++;
   return new Promise<Response>((_,reject)=>options.signal!.addEventListener('abort',()=>reject(new DOMException('Timed out','AbortError')),{once:true}));
  }
  assert.equal(options.cache,'no-store');const u=new URL(url,'https://qa.test');assert.equal(u.searchParams.get('request_id'),body.request_id);assert.equal(u.searchParams.get('project_id'),p.id);
  return Response.json({state:server,revision,...(mode==='committed'?{confirmation:{requestId:body.request_id,projectId:p.id,command:body.command,expectedRevision:body.revision,resultingRevision:revision}}:{})});
 }});
 try{
  const store=await import('../../resources/js/area3/store');
  for(const testMode of ['committed','no-proof']){
   mode=testMode;calls.length=0;const input=structuredClone(server.projects[0]);input.name+=' changed';store.saveDraft('sync',input);store.mutate(s=>saveProjectBundle(s,input,false,true));store.clearDraft('sync');
   if(mode==='committed'){await store.waitForPersistence();assert.equal(store.persistenceError,'');assert(!cache.has('area3-laravel-draft-qa-sync'));assert(server.projects[0].contractBundle?.draftSync?.id);assert.equal(server.deals[0].id,d.id);assert.equal(server.spks[0].id,v.id);}
   else {await assert.rejects(store.waitForPersistence(),/Perubahan belum dikonfirmasi/);assert(cache.has('area3-laravel-draft-qa-sync'));}
   assert.equal(calls.filter(c=>c.options.method==='POST').length,1);assert.equal(calls.filter(c=>c.options.method!=='POST').length,1);assert(timers.includes(120000));assert(!store.persistencePending);
  }
 }finally{for(const [key,descriptor]of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}}
});
