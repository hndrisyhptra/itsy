import {evpSignatory} from './evp-signatory';
import { useRef,useState,useEffect } from 'react';
import { Files,Download,Printer } from 'lucide-react';
import type { State,Bapp } from './domain';
import { documentPackage,documentPackageFilename,documentPackageAvailable,documentPackageLineage,packageSupport,type DocumentPackage,type PackageLineage } from './document-package';
import { ProjectPlanPreviewContent,Modal,Notice,Button,download,toast } from './ui';
import { BakhDocument } from './bakh-document';
import { BakhAppendix } from './bakh-appendix';
import { SpkDocument } from './spk-document';
import { SpkAppendix } from './spk-appendix';
import { BarpDocument } from './barp-document';
import { BarpAppendix } from './barp-appendix';
import { BappDocument } from './bapp-document';
import { BappAppendix } from './bapp-appendix';
import { KasbonDocument } from './kasbon-document';
import type { KasbonData } from './kasbon-content';
import { barpStageLabel } from './barp-labels';
import { SPK_LOGO_URL } from './spk-assets';
import { appUrl } from './laravel';
import {barmSource,bappmSource} from './barm-content';
import {BarmDocument} from './barm-document';
import {BappmDocument} from './bappm-document';
import {BaEvidenceAttachment,BaEvidenceDocument} from './ba-evidence-document';
import {ReceiptDocument} from './receipt-document';
import {ReceiptEvidencePage} from './receipt-evidence-document';
import {receiptEvidencePages} from './receipt-content';
import {canManageMandor} from './mandor-access';

export function DocumentPackageButton({s,bappId,bapp,lineage}:{s:State;bappId:string;bapp?:Bapp;lineage?:PackageLineage}){
  const [open,setOpen]=useState(false);
  const selected=bapp??s.bapps.find(b=>b.id===bappId);
  if(!selected||selected.id!==bappId||!documentPackageAvailable(selected,lineage??documentPackageLineage(s,selected)))return null;
  return <><Button className="icon-action" aria-label="Unduh semua dokumen PP sampai Lampiran BA PP" title="Unduh semua dokumen · Word / PDF" onClick={()=>setOpen(true)}><Download size={16}/></Button>{open&&<DocumentPackageModal s={s} bappId={bappId} onClose={()=>setOpen(false)}/>}</>;
}
export function DocumentPackageContents({s,c,kasbons=new Map()}:{s:State;c:DocumentPackage;kasbons?:Map<string,KasbonData>}){
  const {project:p,deal:d,spk:v,current}=c;
  const section=(key:string,label:string,content:React.ReactNode)=><section key={key} className="document-package-part" aria-label={label}><h3 className="document-package-label">{label}</h3>{content}</section>;
  return <div className="document-package-content">
    {section('pp','Project Plan',<div data-package-pp><ProjectPlanPreviewContent s={s} p={p}/></div>)}
    {section('bakh','BA Kesepakatan Harga',<BakhDocument project={p} deal={d}/>)}
    {section('bakh-appendix','Lampiran BA KH',<BakhAppendix state={s} project={p} deal={d}/>)}
    {section('spk','Surat Perintah Kerja',<SpkDocument project={p} deal={d} spk={v}/>)}
    {section('spk-appendix','Lampiran SPK',<SpkAppendix state={s} project={p} deal={d} spk={v}/>)}
    {c.terms.map(t=>{
      const saved=packageSupport(s,t),source=saved.barm||saved.bappm?barmSource(s,p,d,v,t):undefined;
      const stage=barpStageLabel(t),mandor=saved.mandor;
      return <div key={t.id}>
      {section('barp','BA Rekonsiliasi Pekerjaan '+barpStageLabel(t),<BarpDocument project={p} deal={d} spk={v} term={t}/>)}
      {section('barp-appendix','Lampiran Rekonsiliasi '+barpStageLabel(t),<BarpAppendix state={s} project={p} deal={d} spk={v} term={t}/>)}
      {t.id!==current.id&&c.completions.has(t.id)&&<>{section('bapp-stage','BA PP '+barpStageLabel(t),<BappDocument project={p} deal={d} spk={v} term={t} bapp={c.completions.get(t.id)}/>)}{section('bapp-stage-appendix','Lampiran BA PP '+barpStageLabel(t),<BappAppendix state={s} project={p} deal={d} spk={v} term={t} bapp={c.completions.get(t.id)}/>)}</>}
      {kasbons.has(t.id)&&section('kasbon','Form Kasbon '+barpStageLabel(t),<KasbonDocument evp={evpSignatory(s)} data={kasbons.get(t.id)!} term={t} kasbonId={t.kasbon?.id}/>)}
      {source&&saved.barm&&section('barm','BARM '+stage,<BarmDocument source={source} draft={saved.barm}/>)}
      {source&&saved.bappm&&section('bappm','BAPPM '+stage,<BappmDocument source={bappmSource(source,s,p,saved.barm)} draft={saved.bappm}/>)}
      {saved.baEvidence&&section('ba-eviden','BA Eviden '+stage,<BaEvidenceDocument form={saved.baEvidence}/>)}
      {saved.baEvidence&&saved.baFiles.length>0&&section('ba-eviden-lampiran','Lampiran BA Eviden '+stage,<BaEvidenceAttachment termId={t.id} project={saved.baEvidence.project} files={saved.baFiles}/>)}
      {saved.receipt&&section('kuitansi','Kuitansi '+stage,<div data-package-receipt={t.id}><ReceiptDocument form={saved.receipt}/></div>)}
      {mandor&&section('eviden-mandor','Eviden Mandor '+stage,receiptEvidencePages.map(page=><ReceiptEvidencePage key={page.key} title={page.title} id={mandor[page.key]}/>))}
    </div>;})}
    {section('bapp','BA Penyelesaian Pekerjaan',<BappDocument project={p} deal={d} spk={v} term={current} bapp={c.bapp}/>)}
    {section('bapp-appendix','Lampiran BA PP',<BappAppendix state={s} project={p} deal={d} spk={v} term={current} bapp={c.bapp}/>)}
  </div>;
}
export function DocumentPackageModal({s,bappId,onClose}:{s:State;bappId:string;onClose:()=>void}){
  const content=useRef<HTMLDivElement>(null),running=useRef(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[includeKasbon]=useState(true),[kasbons,setKasbons]=useState(new Map<string,KasbonData>()),[loadedIdentity,setLoadedIdentity]=useState(''),[loading,setLoading]=useState(false),[retry,setRetry]=useState(0);
  let c:DocumentPackage|undefined,invalid='';try{c=documentPackage(s,bappId);}catch(e){invalid=(e as Error).message;}
  const saved=c&&packageSupport(s,c.current);
  const missing=saved?[
    !saved.barm&&'BARM',!saved.bappm&&'BAPPM',!saved.baEvidence&&'BA Eviden',!saved.receipt&&'Kuitansi',canManageMandor(s)&&!saved.mandor&&'Eviden Mandor',
  ].filter(Boolean):[];
  const identity=c?.terms.map(t=>t.id+':'+(t.kasbon?.id??'')).join('|')??'';
  useEffect(()=>{
    setKasbons(new Map());setLoadedIdentity('');setError('');if(!includeKasbon||!c)return;
    const a=new AbortController();setLoading(true);
    void (async()=>{const result=new Map<string,KasbonData>();for(const t of c!.terms){if(!t.kasbon)continue;
      const r=await fetch(appUrl('/api/finance/terms/'+t.id+'/kasbon?documents_only=1&current_only=1'),{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'},signal:AbortSignal.any([a.signal,AbortSignal.timeout(15000)])});
      if(!r.ok)throw new Error('Kasbon tidak dapat dimuat dengan akses akun ini. Paket belum dapat diunduh bersama kasbon.');
      const response=await r.json() as {documents:{id:string;data:KasbonData}[]},current=response.documents.find(d=>d.id===t.kasbon!.id);
      if(!current)throw new Error('Versi kasbon berubah. Muat ulang data sebelum mengunduh.');result.set(t.id,current.data);
    }if(!a.signal.aborted){setKasbons(result);setLoadedIdentity(identity);}})().catch(e=>{if(!a.signal.aborted)setError(e.message);}).finally(()=>{if(!a.signal.aborted)setLoading(false);});
    return()=>a.abort();
  },[includeKasbon,identity,retry]);
  const ready=!!c&&!busy&&!loading&&!error&&(!includeKasbon||loadedIdentity===identity&&c.terms.every(t=>!t.kasbon||kasbons.has(t.id)));
  async function word(){
    if(running.current||!ready||!content.current||!c)return;running.current=true;setBusy(true);
    try{
      const pp=content.current.querySelector<HTMLElement>('[data-project-plan-export="true"]');if(!pp)throw new Error('Isi PP belum siap.');
      const snapshot=pp.cloneNode(true) as HTMLElement,state=structuredClone(s),context=documentPackage(state,bappId),privateData=structuredClone(kasbons);
      const [{captureProjectPlan,PP_DOCX_MIME},{createDocumentPackageDocx,loadPackageSupportAssets}]=await Promise.all([import('./pp-docx'),import('./document-package-docx')]);
      const [logo,assets]=await Promise.all([fetch(SPK_LOGO_URL,{credentials:'same-origin',signal:AbortSignal.timeout(15000)}),loadPackageSupportAssets(state,context,content.current)]);
      if(!logo.ok)throw new Error('Logo belum dapat dimuat. Coba kembali.');
      const bytes=createDocumentPackageDocx(state,context,captureProjectPlan(snapshot),new Uint8Array(await logo.arrayBuffer()),privateData,assets);
      download(documentPackageFilename(context.project.no,'docx',context.current),new Blob([bytes],{type:PP_DOCX_MIME}));
    }catch(e){toast(e instanceof Error?e.message:'Paket Word belum berhasil dibuat.',true);}finally{running.current=false;setBusy(false);}
  }
  async function print(){if(!ready||!content.current||!c)return;const title=document.title;setBusy(true);try{await document.fonts.ready;await Promise.all([...content.current.querySelectorAll('img')].map(img=>img.decode()));document.title=documentPackageFilename(c.project.no,'pdf',c.current).replace(/\.pdf$/,'');window.print();}catch{toast('Gambar dokumen belum selesai dimuat. Coba cetak kembali.',true);}finally{document.title=title;setBusy(false);}}
  return <Modal title="Paket Dokumen · PP sampai Lampiran BA PP" wide onClose={()=>{if(!busy)onClose();}}>
    <div className="preview-toolbar"><span><Files size={15}/> Satu berkas gabungan</span><div className="actions"><Button primary confirm="Unduh seluruh dokumen terkait sebagai satu file Word dengan ruang tanda tangan kosong?" disabled={!ready} aria-busy={busy} onClick={()=>void word()}><Download size={14}/>{busy?'Menyiapkan…':'Unduh Semua · Word (.docx)'}</Button><Button confirm="Cetak seluruh paket menjadi satu PDF dengan ruang tanda tangan kosong?" disabled={!ready} onClick={()=>void print()}><Printer size={14}/> Cetak / Simpan PDF</Button></div></div>
    {invalid?<Notice tone="warning">{invalid}</Notice>:c&&<><div className="document-package-info"><strong>{c.project.no}</strong><span>{c.project.name} · {c.spk.no}{c.current.type==='Parsial'?` · Hingga Termin ${c.current.number}`:''}</span>
      <span>BARM, BAPPM, BA Eviden, Kuitansi, dan Eviden Mandor masuk ke paket setelah masing-masing disimpan.</span>
      {missing.length>0&&<small>Belum tersimpan untuk pembayaran ini: {missing.join(', ')}.</small>}
      {!canManageMandor(s)&&<small>Eviden KTP dan Buku Tabungan tersedia untuk akun dengan akses Master Mandor.</small>}
      <small>Paket tersedia sejak BA PP Sah. Kasbon aktif disertakan setelah tersimpan.</small></div>{loading&&<Notice>Memuat kasbon tersimpan…</Notice>}{error&&<Notice tone="error">{error} <Button disabled={loading} onClick={()=>setRetry(n=>n+1)}>Coba Lagi</Button></Notice>}<div ref={content}><DocumentPackageContents s={s} c={c} kasbons={includeKasbon&&loadedIdentity===identity?kasbons:undefined}/></div></>}
  </Modal>;
}
