import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../../resources/js/area3/seed';
import {recordCommand,type Command} from '../../resources/js/area3/commands';
import {commandTarget,confirmsCommand,commandResponseMs} from '../../resources/js/area3/pp-save-confirmation';

test('workflow recovery requires exact request, command, target, collection and committed revisions',()=>{
 const s=seed('D'),c={command:'decideProject',args:[s.projects[0].id,'Setujui','']},proof={requestId:'uuid',command:c.command,documentId:s.projects[0].id,collection:'projects',expectedRevision:4,resultingRevision:5},data={state:s,revision:7,confirmation:proof};
 assert(confirmsCommand(data,c,'uuid',4));
 for(const patch of [{requestId:'other'},{command:'submitProjectBundle'},{documentId:'other'},{collection:'terms'},{expectedRevision:3},{resultingRevision:4},{resultingRevision:8}])assert(!confirmsCommand({...data,confirmation:{...proof,...patch}},c,'uuid',4));
 assert(!confirmsCommand({...data,confirmation:null},c,'uuid',4));assert(!confirmsCommand({...data,state:{...s,projects:[]}},c,'uuid',4));
 assert.equal(commandTarget({command:'setNumberFormat',args:['{SEQ}']}),null);assert.equal(commandResponseMs(c),60000);assert.equal(commandResponseMs({command:'setNumberFormat',args:['{SEQ}']}),20000);
});

test('late approval, submission, save and payment responses use one exact receipt GET without POST retry; no proof keeps local inputs',async()=>{
 const initial=seed('E'),keys=['window','fetch','localStorage','setTimeout'],originals=new Map(keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])),cache=new Map<string,string>(),calls:any[]=[],timers:number[]=[];
 let body:any,revision=0,mode='timeout',store:any,events=0;const realTimer=globalThis.setTimeout,win=new EventTarget();win.addEventListener('area3:server-error',()=>events++);
 Object.assign(win,{__AREA3__:{state:initial,revision:0,csrf:'qa',basePath:'',scenarios:{},account:{id:'qa',role:initial.role,branches:[initial.projects[0].branch]}}});
 Object.defineProperty(globalThis,'window',{configurable:true,value:win});Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>cache.get(k)??null,setItem:(k:string,v:string)=>cache.set(k,v),removeItem:(k:string)=>cache.delete(k)}});
 Object.defineProperty(globalThis,'setTimeout',{configurable:true,value:(fn:()=>void,ms:number,...args:unknown[])=>{timers.push(ms);return realTimer(fn,mode==='timeout'&&ms===60000?0:ms,...args);}});
 Object.defineProperty(globalThis,'fetch',{configurable:true,value:async(url:string,options:RequestInit)=>{
  calls.push({url,options});if(options.method==='POST'){
   body=JSON.parse(options.body as string);revision++;if(mode==='network')throw new TypeError('Failed to fetch');
   if(mode==='timeout')return new Promise<Response>((_,reject)=>options.signal!.addEventListener('abort',()=>reject(new DOMException('Timeout','AbortError')),{once:true}));
   if(mode==='invalid-json')return new Response('Invalid JSON',{status:200});
   return Response.json({message:'upstream timeout'},{status:mode==='known-409'?409:504});
  }
  assert.equal(options.cache,'no-store');const u=new URL(url,'https://qa.test'),target=commandTarget(body)!;
  if(mode==='known-409'){assert(!u.searchParams.has('request_id'));return Response.json({state:initial,revision});}
  assert.equal(store.persistenceChecking,true);assert.equal(u.searchParams.get('request_id'),body.request_id);assert.equal(u.searchParams.get('command'),body.command);assert.equal(u.searchParams.get('document_id'),target.documentId);assert.equal(u.searchParams.get('expected_revision'),String(body.revision));
  return Response.json({state:initial,revision,confirmation:mode==='missing-proof'?null:{requestId:body.request_id,command:body.command,...target,expectedRevision:body.revision,resultingRevision:revision}});
 }});
 try{
  store=await import('../../resources/js/area3/store');
  const cases:[string,Command][]=[['timeout',{command:'decideProject',args:[initial.projects[0].id,'Setujui','']}],['network',{command:'submitProjectBundle',args:[initial.projects[0].id,{spk:initial.spks[0]}]}],['504',{command:'saveSpkFinance',args:[initial.spks[0],'save']}],['invalid-json',{command:'decide',args:[initial.terms[0].id,'Setujui','']}],['504',{command:'settleFinancePayment',args:[initial.terms[0].id,'']}],['missing-proof',{command:'decideProject',args:[initial.projects[0].id,'Setujui','']}],['known-409',{command:'decideProject',args:[initial.projects[0].id,'Setujui','']}]];
  for(const [testMode,command]of cases){mode=testMode;calls.length=0;store.saveDraft('pending-input',{note:'Keep unsaved note'});store.mutate(()=>recordCommand(command.command,command.args));store.clearDraft('pending-input');
   if(['missing-proof','known-409'].includes(mode)){await assert.rejects(store.waitForPersistence(),/Perubahan belum dikonfirmasi/);assert(cache.has('area3-laravel-draft-qa-pending-input'));}
   else{await store.waitForPersistence();assert.equal(store.persistenceError,'');assert(!cache.has('area3-laravel-draft-qa-pending-input'));}
   assert.equal(calls.filter(c=>c.options.method==='POST').length,1);assert.equal(calls.filter(c=>c.options.method!=='POST').length,1);assert.equal(store.persistencePending,false);assert.equal(store.persistenceChecking,false);
  }
  assert(timers.includes(60000));assert.equal(events,0);
 }finally{for(const[key,descriptor]of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}}
});
