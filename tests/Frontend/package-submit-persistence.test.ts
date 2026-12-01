import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../../resources/js/area3/seed';
import {recordCommand} from '../../resources/js/area3/commands';

test('a refused package/SPK save keeps the editor mounted and its unsaved cache, with no automatic POST retry',async()=>{
 const initial=seed('D'),keys=['window','fetch','localStorage'],originals=new Map(keys.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])),calls:any[]=[],cache=new Map<string,string>([['unsaved-spk','local Waspang']]);
 let redirects=0;const win=new EventTarget();win.addEventListener('area3:server-error',()=>redirects++);
 Object.assign(win,{__AREA3__:{state:initial,revision:2,csrf:'qa',basePath:'',scenarios:{},account:{id:'qa',role:initial.role,branches:[initial.projects[0].branch]}}});
 Object.defineProperty(globalThis,'window',{configurable:true,value:win});Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>cache.get(k)??null,setItem:(k:string,v:string)=>cache.set(k,v),removeItem:(k:string)=>cache.delete(k)}});
 Object.defineProperty(globalThis,'fetch',{configurable:true,value:async(url:string,options:RequestInit)=>{calls.push({url,options});return Response.json({state:initial,revision:3,message:'Versi paket berubah'},{status:options.method==='POST'?409:200});}});
 try{const store=await import('../../resources/js/area3/store');for(const command of ['submitProjectBundle','saveSpkFinance','saveSpk']){const count=calls.length;store.mutate(()=>recordCommand(command,command==='submitProjectBundle'?[initial.projects[0].id,{spk:initial.spks[0]}]:[initial.spks[0],'save']));await assert.rejects(store.waitForPersistence(),/Versi paket berubah/);assert.equal(calls.slice(count).filter(c=>c.options.method==='POST').length,1);assert.equal(store.persistencePending,false);assert.equal(cache.get('unsaved-spk'),'local Waspang');assert.equal(redirects,0);}}
 finally{for(const[key,descriptor]of originals){if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);}}
});
