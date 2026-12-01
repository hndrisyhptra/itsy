import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../../resources/js/area3/seed';
import {projectEditorValue} from '../../resources/js/area3/project-revision';

test('a refresh cannot silently replace the baseline of cached unsaved PP inputs',()=>{
 const s=seed('D'),p=s.projects[0];p.status='Draft';p.workflowVersion=3;p.draftSyncBase={version:1,revision:10,signature:'old-proof'};
 const raw=structuredClone(p);raw.name='Unsaved edit';const current={...structuredClone(p),name:'Changed on server',draftSyncBase:{version:1 as const,revision:12,signature:'new-proof'}};
 const rendered=projectEditorValue(raw,current);assert.equal(rendered.name,'Unsaved edit');assert.deepEqual(rendered.draftSyncBase,p.draftSyncBase);
 const reloaded=projectEditorValue(structuredClone(current),current);assert.equal(reloaded.name,'Changed on server');assert.deepEqual(reloaded.draftSyncBase,current.draftSyncBase);
});

test('explicit reload reads one authorized state and returns a separate saved PP without posting or clearing other form caches',async()=>{
 const initial=seed('D'),p=initial.projects[0];p.status='Draft';p.draftSyncBase={version:1,revision:2,signature:'base'};
 const keys=['window','fetch','localStorage'],originals=new Map(keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])),cache=new Map<string,string>([['unrelated','keep']]),calls:any[]=[];
 const win=new EventTarget();Object.assign(win,{__AREA3__:{state:initial,revision:2,csrf:'qa',basePath:'',scenarios:{},account:{id:'qa',role:initial.role,branches:[p.branch]}}});
 Object.defineProperty(globalThis,'window',{configurable:true,value:win});Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>cache.get(k)??null,setItem:(k:string,v:string)=>cache.set(k,v),removeItem:(k:string)=>cache.delete(k)}});
 Object.defineProperty(globalThis,'fetch',{configurable:true,value:async(url:string,options:RequestInit)=>{calls.push({url,options});return Response.json({state:initial,revision:2});}});
 try{const store=await import('../../resources/js/area3/store');const saved=await store.reloadProjectDraft(p.id);assert.deepEqual(saved.draftSyncBase,p.draftSyncBase);saved.name='Only local';assert.notEqual(saved.name,p.name);assert.equal(calls.length,1);assert.equal(calls[0].url,'/api/prototype/state');assert.notEqual(calls[0].options.method,'POST');assert.equal(cache.get('unrelated'),'keep');const spk=await store.reloadSpkDraft(initial.spks[0].id);assert.deepEqual(spk.draftSyncBase,p.draftSyncBase);assert.equal(calls.length,2);const fromResponse=store.confirmedSpkDraft(spk.id);fromResponse.address='Only local SPK';assert.notEqual(store.confirmedSpkDraft(spk.id).address,fromResponse.address);assert.equal(calls.length,2);await assert.rejects(store.reloadSpkDraft('missing'),/akses akun/);assert.equal(calls.length,3);assert(calls.every(c=>c.options.method!=='POST'));}
 finally{for(const [key,descriptor]of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}}
});
