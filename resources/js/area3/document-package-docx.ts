import {evpSignatory} from './evp-signatory';
import type { State } from './domain';
import type { DocumentPackage } from './document-package';
import type { PpWordBlock } from './pp-docx';
import type { KasbonData } from './kasbon-content';
import { createProjectPlanDocx } from './pp-docx';
import { createBakhDocx } from './bakh-docx';
import { createSpkDocx } from './spk-docx';
import { createSpkAppendixDocx } from './spk-appendix-docx';
import { createBarpDocx } from './barp-docx';
import { createBarpAppendixDocx } from './barp-appendix-docx';
import { createBappDocx } from './bapp-docx';
import { createBappAppendixDocx } from './bapp-appendix-docx';
import { createKasbonDocx } from './kasbon-docx';
import { mergeDocx } from './docx-merge';
import {packageSupport} from './document-package';
import {bappmSource,barmSource} from './barm-content';
import {createBarmDocx} from './barm-docx';
import {createBaEvidenceAttachmentDocx,createBaEvidenceDocx} from './ba-evidence-docx';
import {captureReceiptArtwork,createReceiptDocx,createReceiptEvidenceDocx} from './receipt-docx';
import {loadWordImages,type WordImage} from './word-images';
import {baEvidenceFileUrl} from './ba-evidence-document';
import {receiptEvidenceImageUrl,receiptEvidencePages} from './receipt-content';

interface SupportAssets {
  receipt?:WordImage;
  baFiles?:WordImage[];
  mandor?:[WordImage,WordImage];
}

export async function loadPackageSupportAssets(s:State,c:DocumentPackage,content:HTMLElement){
  const assets=new Map<string,SupportAssets>();
  const options={maxSide:1550,maxBytes:950000};
  const artwork=new Map([...content.querySelectorAll<HTMLElement>('[data-package-receipt]')].map(node=>[node.dataset.packageReceipt,node.querySelector('svg')]));
  for(const t of c.terms){
    const saved=packageSupport(s,t),item:SupportAssets={};
    if(saved.receipt){
      const svg=artwork.get(t.id);
      if(!svg)throw new Error('Preview kuitansi belum siap. Buka ulang paket dokumen.');
      item.receipt=await captureReceiptArtwork(svg);
    }
    if(saved.baFiles.length)item.baFiles=await loadWordImages(saved.baFiles.map(file=>({url:baEvidenceFileUrl(t.id,file.id),name:file.name})),options);
    if(saved.mandor){
      const selection=saved.mandor;
      const [bank,ktp]=await loadWordImages(receiptEvidencePages.map(page=>({url:receiptEvidenceImageUrl(selection[page.key]),name:page.title})),options);
      item.mandor=[bank,ktp];
    }
    assets.set(t.id,item);
  }
  return assets;
}

/** Fixed order; never includes other SPKs, historical rejected cycles or unrelated PP. */
export function createDocumentPackageDocx(s:State,c:DocumentPackage,pp:PpWordBlock[],logo:Uint8Array,kasbons:Map<string,KasbonData>=new Map(),assets=new Map<string,SupportAssets>()){
  if(c.terms.some(t=>t.kasbon&&!kasbons.has(t.id)))throw new Error('Kasbon aktif belum lengkap. Muat ulang paket dokumen.');
  const {project:p,deal:d,spk:v,current}=c;
  const docs=[createProjectPlanDocx(pp),createBakhDocx(s,p,d,'bakh'),createBakhDocx(s,p,d,'appendix'),createSpkDocx(p,d,v,logo),createSpkAppendixDocx(s,p,d,v)];
  for(const t of c.terms){
    docs.push(createBarpDocx(p,d,v,t),createBarpAppendixDocx(s,p,d,v,t));
    const b=c.completions.get(t.id),data=kasbons.get(t.id);
    if(t.id!==current.id&&b)docs.push(createBappDocx(p,d,v,t,b),createBappAppendixDocx(s,p,d,v,t,b));
    if(data)docs.push(createKasbonDocx(data,logo,t,t.kasbon?.id,evpSignatory(s)));
    const saved=packageSupport(s,t),images=assets.get(t.id);
    if(saved.barm||saved.bappm){
      const source=barmSource(s,p,d,v,t);
      if(saved.barm)docs.push(createBarmDocx(source,saved.barm));
      if(saved.bappm)docs.push(createBarmDocx(bappmSource(source,s,p,saved.barm),saved.bappm,'bappm'));
    }
    if(saved.baEvidence){
      docs.push(createBaEvidenceDocx(saved.baEvidence));
      if(saved.baFiles.length){
        if(images?.baFiles?.length!==saved.baFiles.length)throw new Error('Lampiran BA Eviden belum lengkap. Muat ulang paket dokumen.');
        docs.push(createBaEvidenceAttachmentDocx(saved.baEvidence.project,images.baFiles));
      }
    }
    if(saved.receipt){
      if(!images?.receipt)throw new Error('Kuitansi belum dapat disiapkan. Muat ulang paket dokumen.');
      docs.push(createReceiptDocx(images.receipt));
    }
    if(saved.mandor){
      if(!images?.mandor)throw new Error('Foto Eviden Mandor belum lengkap. Muat ulang paket dokumen.');
      docs.push(createReceiptEvidenceDocx(images.mandor));
    }
  }
  docs.push(createBappDocx(p,d,v,current,c.bapp),createBappAppendixDocx(s,p,d,v,current,c.bapp));
  return mergeDocx(docs);
}
