import type {Term} from './domain';
import type {KasbonData} from './kasbon-content';
import {appUrl} from './laravel';

export async function fetchLopDocumentSource(url:string,signal:AbortSignal) {
  const response=await fetch(url,{credentials:'same-origin',cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
  if(!response.ok)throw new Error('Berkas sumber tidak tersedia.');
  return response;
}

export function lopKasbonSource(signal:AbortSignal) {
  const requests=new Map<string,Promise<KasbonData>>();
  return function kasbon(term:Term) {
    let request=requests.get(term.id);
    if(!request){
      request=(async()=>{
        const response=await fetchLopDocumentSource(appUrl('/api/finance/terms/'+encodeURIComponent(term.id)+'/kasbon?documents_only=1&current_only=1'),signal);
        const {documents}=await response.json() as {documents:{id:string;data:KasbonData}[]};
        const current=documents.find(doc=>doc.id===term.kasbon?.id);
        if(!current)throw new Error('Kasbon aktif tidak tersedia.');
        return current.data;
      })();
      requests.set(term.id,request);
    }
    return request;
  };
}
