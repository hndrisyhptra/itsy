import {evpSignatory} from './evp-signatory';
import {useEffect,useState,type ReactNode} from 'react';
import {BaEvidenceAttachment,BaEvidenceDocument} from './ba-evidence-document';
import {BakhAppendix} from './bakh-appendix';
import {BakhDocument} from './bakh-document';
import {BappAppendix} from './bapp-appendix';
import {BappDocument} from './bapp-document';
import {BappmDocument} from './bappm-document';
import {BarpAppendix} from './barp-appendix';
import {BarpDocument} from './barp-document';
import {bappmSource,barmSource} from './barm-content';
import {BarmDocument} from './barm-document';
import type {State,Term} from './domain';
import {ifProjectLines} from './if-project-content';
import {ifDetailValues} from './if-project-detail-content';
import {IfProjectDetailDocument} from './if-project-detail-document';
import {IfProjectDocument} from './if-project-document';
import type {KasbonData} from './kasbon-content';
import {KasbonDocument} from './kasbon-document';
import {lopDocumentLabel,type LopDocumentPart} from './lop-document-package';
import {lopKasbonSource} from './lop-document-sources';
import {receiptEvidencePages} from './receipt-content';
import {ReceiptDocument} from './receipt-document';
import {ReceiptEvidencePage} from './receipt-evidence-document';
import {SpkAppendix} from './spk-appendix';
import {SpkDocument} from './spk-document';
import {Empty,Notice,ProjectPlanPreviewContent} from './ui';

export default function LopDocumentPackagePreview({s,parts}:{s:State;parts:LopDocumentPart[]}) {
  const [kasbons,setKasbons]=useState(new Map<string,KasbonData>());
  const [loading,setLoading]=useState(parts.some(part=>part.kind==='kasbon'));
  useEffect(()=>{
    const controller=new AbortController(),read=lopKasbonSource(controller.signal);
    const terms=new Map<string,Term>();
    for(const part of parts)if(part.kind==='kasbon'&&'t' in part)terms.set(part.t.id,part.t);
    setLoading(terms.size>0);
    void (async()=>{
      const loaded=new Map<string,KasbonData>();
      for(const term of terms.values()){
        if(controller.signal.aborted)return;
        try{loaded.set(term.id,await read(term));}catch{/* Other documents remain available. */}
      }
      if(!controller.signal.aborted){setKasbons(loaded);setLoading(false);}
    })();
    return ()=>controller.abort();
  },[parts]);
  return <LopDocumentPreviewContents s={s} parts={parts} kasbons={kasbons} loading={loading}/>;
}

export function LopDocumentPreviewContents({s,parts,kasbons,loading=false}:{s:State;parts:LopDocumentPart[];kasbons:Map<string,KasbonData>;loading?:boolean}) {
  const [failed,setFailed]=useState(new Set<string>());
  function fail(key:string) {
    setFailed(old=>old.has(key)?old:new Set([...old,key]));
  }
  function render(part:LopDocumentPart):ReactNode {
    const {p,kind}=part;
    if(kind==='pp')return <div data-package-pp><ProjectPlanPreviewContent s={s} p={p}/></div>;
    if(kind==='bakh')return <BakhDocument project={p} deal={part.d}/>;
    if(kind==='bakh-lampiran')return <BakhAppendix state={s} project={p} deal={part.d}/>;
    if(kind==='spk')return <SpkDocument project={p} deal={part.d} spk={part.v}/>;
    if(kind==='spk-lampiran')return <SpkAppendix state={s} project={p} deal={part.d} spk={part.v}/>;
    if(!('t' in part))return null;
    const {d,v,t,b,saved}=part;
    switch(kind){
      case 'kasbon':{
        const data=kasbons.get(t.id);
        return data?<KasbonDocument evp={evpSignatory(s)} data={data} term={t} kasbonId={t.kasbon?.id}/>:null;
      }
      case 'rekap':
      case 'pertanggungan':
      case 'nota':{
        const data=kasbons.get(t.id),form=t.ifProject;
        if(!data||!form)return null;
        const report=ifProjectLines(data,t,p);
        if(kind==='rekap')return <IfProjectDocument form={form} data={report}/>;
        const detail=kind==='nota'?'perincian-nota':'pertanggungan';
        const draft=t.ifProjectDetails?.[detail];
        return draft?<IfProjectDetailDocument kind={detail} data={ifDetailValues(form,report,d.witel||p.branch,draft)}/>:null;
      }
      case 'kuitansi':return <ReceiptDocument form={saved.receipt!}/>;
      case 'mandor':{
        const key='mandor:'+t.id;
        return failed.has(key)?null:receiptEvidencePages.map(page=><ReceiptEvidencePage key={page.key} title={page.title}
          id={saved.mandor![page.key]} onImageError={()=>fail(key)}/>);
      }
      case 'eviden':return <BaEvidenceDocument form={saved.baEvidence!}/>;
      case 'eviden-lampiran':{
        const files=saved.baFiles.filter(file=>!failed.has(t.id+':'+file.id));
        return files.length?<BaEvidenceAttachment project={saved.baEvidence!.project} termId={t.id} files={files}
          onImageError={file=>fail(t.id+':'+file.id)}/>:null;
      }
      case 'bapp':return <BappDocument project={p} deal={d} spk={v} term={t} bapp={b}/>;
      case 'bapp-lampiran':return <BappAppendix state={s} project={p} deal={d} spk={v} term={t} bapp={b}/>;
      case 'barp':return <BarpDocument project={p} deal={d} spk={v} term={t}/>;
      case 'barp-lampiran':return <BarpAppendix state={s} project={p} deal={d} spk={v} term={t}/>;
      case 'bappm':return <BappmDocument source={bappmSource(barmSource(s,p,d,v,t),s,p,saved.barm)} draft={saved.bappm!}/>;
      case 'barm':return <BarmDocument source={barmSource(s,p,d,v,t)} draft={saved.barm!}/>;
    }
  }

  let unavailable=false;
  const sections=parts.flatMap((part,index)=>{
    const label=lopDocumentLabel(part);
    let content:ReactNode;
    try{content=render(part);}catch{content=null;}
    if(!content){unavailable=true;return [];}
    return [<section key={index} className="document-package-part" aria-label={label}>
      <h3 className="document-package-label">{label}</h3>{content}
    </section>];
  });
  return <>
    {loading&&<p role="status">Memuat Form Kasbon tersimpan…</p>}
    {((unavailable&&!loading)||failed.size>0)&&<Notice tone="warning">Sebagian berkas atau gambar tidak dapat dimuat dan dilewati.</Notice>}
    {sections.length>0&&<div className="document-package-content">{sections}</div>}
    {sections.length===0&&!loading&&<Empty title="Belum ada berkas yang bisa dipratinjau"/>}
  </>;
}
