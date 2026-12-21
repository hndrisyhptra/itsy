import {evpSignatory} from './evp-signatory';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ReactNode} from 'react';
import {baEvidenceFileUrl} from './ba-evidence-document';
import {createBaEvidenceAttachmentDocx,createBaEvidenceDocx} from './ba-evidence-docx';
import {createBakhDocx} from './bakh-docx';
import {createBappAppendixDocx} from './bapp-appendix-docx';
import {createBappDocx} from './bapp-docx';
import {createBarpAppendixDocx} from './barp-appendix-docx';
import {createBarpDocx} from './barp-docx';
import {bappmSource,barmSource} from './barm-content';
import {createBarmDocx} from './barm-docx';
import {mergeDocx} from './docx-merge';
import type {State} from './domain';
import {ifProjectLines} from './if-project-content';
import {ifDetailValues} from './if-project-detail-content';
import {createIfProjectDetailDocx,createIfProjectDocx} from './if-project-docx';
import {createKasbonDocx} from './kasbon-docx';
import {lopDocumentLabel,type LopDocumentPart} from './lop-document-package';
import {fetchLopDocumentSource,lopKasbonSource} from './lop-document-sources';
import {ooxmlZip} from './ooxml-zip';
import {captureProjectPlan,createProjectPlanDocx,PP_DOCX_MIME} from './pp-docx';
import {receiptEvidenceImageUrl,receiptEvidencePages} from './receipt-content';
import {fitReceiptArtwork,ReceiptDocument} from './receipt-document';
import {captureReceiptArtwork,createReceiptDocx,createReceiptEvidenceDocx} from './receipt-docx';
import {SPK_LOGO_URL} from './spk-assets';
import {createSpkAppendixDocx} from './spk-appendix-docx';
import {createSpkDocx} from './spk-docx';
import {ProjectPlanPreviewContent} from './ui';
import {loadWordImages,type WordImage} from './word-images';

const imageOptions={maxSide:1550,maxBytes:950000};

function markup(node:ReactNode) {
  const template=document.createElement('template');
  template.innerHTML=renderToStaticMarkup(node);
  return template.content;
}

function safeName(value:string) {
  return value.trim().replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').replace(/[. ]+$/g,'').slice(0,100)||'LOP';
}

type ExportedPart={label:string;bytes:Uint8Array<ArrayBuffer>};
export function packLopDocuments(no:string,files:ExportedPart[]) {
  const filename='Berkas-LOP_'+safeName(no);
  try{
    const bytes=files.length===1?files[0].bytes:mergeDocx(files.map(file=>file.bytes));
    return {filename:filename+'.docx',blob:new Blob([bytes],{type:PP_DOCX_MIME})};
  }catch{
    const digits=Math.max(2,String(files.length).length);
    const entries=Object.fromEntries(files.map(({label,bytes},index)=>[
      String(index+1).padStart(digits,'0')+'_'+safeName(label)+'.docx',bytes,
    ]));
    return {filename:filename+'.zip',blob:new Blob([ooxmlZip(entries)],{type:'application/zip'})};
  }
}

export async function exportLopDocuments(s:State,no:string,parts:LopDocumentPart[],signal:AbortSignal) {
  const kasbon=lopKasbonSource(signal);
  let logoRequest:Promise<Uint8Array>|undefined;
  const logo=()=>logoRequest??=fetchLopDocumentSource(SPK_LOGO_URL,signal).then(async response=>new Uint8Array(await response.arrayBuffer()));
  const skipped:string[]=[];
  async function render(part:LopDocumentPart,label:string) {
    const {kind,p}=part;
    if(kind==='pp'){
      const root=markup(<ProjectPlanPreviewContent s={s} p={p}/>).querySelector<HTMLElement>('[data-project-plan-export="true"]');
      if(!root)throw new Error('PP tidak tersedia.');
      return createProjectPlanDocx(captureProjectPlan(root));
    }
    if(kind==='bakh'||kind==='bakh-lampiran')return createBakhDocx(s,p,part.d,kind==='bakh'?'bakh':'appendix');
    if(kind==='spk')return createSpkDocx(p,part.d,part.v,await logo());
    if(kind==='spk-lampiran')return createSpkAppendixDocx(s,p,part.d,part.v);
    if(!('t' in part))throw new Error('Pembayaran tidak tersedia.');
    const {d,v,t,b,saved}=part;
    switch(kind){
      case 'kasbon':return createKasbonDocx(await kasbon(t),await logo(),t,t.kasbon?.id,evpSignatory(s));
      case 'rekap':
      case 'pertanggungan':
      case 'nota':{
        const form=t.ifProject!;
        const report=ifProjectLines(await kasbon(t),t,p);
        if(kind==='rekap')return createIfProjectDocx(form,report);
        const detail=kind==='nota'?'perincian-nota':'pertanggungan';
        return createIfProjectDetailDocx(detail,ifDetailValues(form,report,d.witel||p.branch,t.ifProjectDetails![detail]!));
      }
      case 'kuitansi':{
        const svg=markup(<ReceiptDocument form={saved.receipt!}/>).querySelector('svg');
        if(!svg)throw new Error('Kuitansi tidak tersedia.');
        const sample=document.createElement('div');
        sample.style.cssText='position:fixed;visibility:hidden;pointer-events:none';
        sample.append(svg);
        document.body.append(sample);
        try{fitReceiptArtwork(svg);}finally{sample.remove();}
        return createReceiptDocx(await captureReceiptArtwork(svg));
      }
      case 'mandor':{
        const selection=saved.mandor!;
        const [bank,ktp]=await loadWordImages(receiptEvidencePages.map(page=>({url:receiptEvidenceImageUrl(selection[page.key]),name:page.title})),imageOptions,signal);
        return createReceiptEvidenceDocx([bank,ktp]);
      }
      case 'eviden':return createBaEvidenceDocx(saved.baEvidence!);
      case 'eviden-lampiran':{
        const images:WordImage[]=[];
        for(const file of saved.baFiles){
          signal.throwIfAborted();
          try{
            images.push(...await loadWordImages([{url:baEvidenceFileUrl(t.id,file.id),name:file.name}],imageOptions,signal));
          }catch{
            signal.throwIfAborted();
            skipped.push(label+' · '+file.name);
          }
        }
        if(images.length)return createBaEvidenceAttachmentDocx(saved.baEvidence!.project,images);
        return undefined;
      }
      case 'bapp':return createBappDocx(p,d,v,t,b!);
      case 'bapp-lampiran':return createBappAppendixDocx(s,p,d,v,t,b!);
      case 'barp':return createBarpDocx(p,d,v,t);
      case 'barp-lampiran':return createBarpAppendixDocx(s,p,d,v,t);
      case 'bappm':return createBarmDocx(bappmSource(barmSource(s,p,d,v,t),s,p,saved.barm),saved.bappm!,'bappm');
      case 'barm':return createBarmDocx(barmSource(s,p,d,v,t),saved.barm!);
    }
  }

  const files:ExportedPart[]=[];
  for(const part of parts){
    signal.throwIfAborted();
    const label=lopDocumentLabel(part);
    try{
      const bytes=await render(part,label);
      if(bytes)files.push({bytes,label});
    }catch{
      signal.throwIfAborted();
      skipped.push(label);
    }
  }
  if(!files.length)throw new Error('Belum ada berkas yang dapat diunduh untuk LOP ini.');
  return {...packLopDocuments(no,files),count:files.length,skipped};
}
