import {useEffect,useState} from 'react';
import {Eye,Plus} from 'lucide-react';
import type {Spk,Term} from './domain';
import {PrivateUpload} from './finance-private-ui';
import {appUrl,boot} from './laravel';
import {MandorForm,readMandor} from './master-mandor';
import {receiptEvidenceTitles} from './receipt-content';
import {ReceiptWordButton} from './receipt-word-button';
import {Button,Card,Empty,Field,Link,Modal,Notice,PageTitle} from './ui';

type EvidenceMandor={id:string;name:string;bankFileId:string|null;ktpFileId:string|null};
const pages=[
  {key:'bankFileId',kind:'master-bank',title:receiptEvidenceTitles[0],upload:'Foto Buku Tabungan'},
  {key:'ktpFileId',kind:'master-ktp',title:receiptEvidenceTitles[1],upload:'Foto KTP Mandor'},
] as const;

export function ReceiptEvidence({term,spk,preferredMandor}:{term:Term;spk:Spk;preferredMandor?:string}) {
  const [result,setResult]=useState<EvidenceMandor[]>(),[error,setError]=useState(''),[reload,setReload]=useState(0);
  const [choice,setChoice]=useState(''),[preview,setPreview]=useState(false),[page,setPage]=useState(0),[create,setCreate]=useState(false);
  const name=term.receipt?.mandor??'';
  useEffect(()=>{
    if(!boot||!name)return;
    const request=new AbortController();
    const path=`/api/prototype/payments/${encodeURIComponent(term.id)}/receipt-evidence`;
    setError('');
    void readMandor<{matches:EvidenceMandor[]}>(path,request.signal).then(data=>{
      if(!request.signal.aborted)setResult(data.matches);
    }).catch(e=>{if(!request.signal.aborted)setError(e.message);});
    return()=>request.abort();
  },[term.id,name,reload]);
  const match=result?.find(item=>item.id===(choice||preferredMandor))??(result?.length===1?result[0]:undefined);
  const complete=!!match?.bankFileId&&!!match.ktpFileId;
  const slide=pages[page];
  const refresh=()=>setReload(value=>value+1);
  return <div className="stack">
    <PageTitle title="Eviden KTP dan Buku Tabungan" back={`/kuitansi/${term.id}`} description={name}>
      <Button disabled={!complete||!!error} onClick={()=>{setPage(0);setPreview(true);}}><Eye size={15}/> Preview Eviden</Button>
    </PageTitle>
    {!boot?<Empty title="Master Mandor tersedia setelah masuk ke workspace"/>:error?<Notice tone="error">{error} <Button onClick={refresh}>Muat ulang</Button></Notice>:!result?<p role="status">Memuat eviden Mandor…</p>:
      <Card title="Dokumen Master Mandor">
        {!result.length?<><Notice tone="warning">Nama {name} belum ditemukan di Master Mandor. Tambahkan identitas dan unggah kedua foto.</Notice><Button onClick={()=>setCreate(true)}><Plus size={15}/> Tambah dan unggah di sini</Button></>:<>
          {result.length>1&&<Field label="Pilih Mandor yang sesuai" hint="Beberapa entri memiliki nama yang sama. Cocokkan dengan data Master Mandor."><select value={match?.id??''} onChange={e=>setChoice(e.target.value)}>
            <option value="">Pilih entri Master Mandor</option>
            {result.map(item=><option key={item.id} value={item.id}>{item.name} · {item.id.slice(0,8)}</option>)}
          </select></Field>}
          {match&&<div className="stack">
            <Notice tone={complete?'success':'warning'}>{complete?'Kedua foto tersedia.':'Lengkapi kedua foto sebelum membuka preview.'} <Link to={`/master-mandor?mandor=${match.id}`}>Buka Master Mandor</Link></Notice>
            <div className="form-grid">{pages.map(item=><div key={`${match.id}-${item.key}`}>
              {match[item.key]?<p><strong>{item.title}</strong><br/>Tersedia di Master Mandor</p>:<PrivateUpload kind={item.kind} documentId={match.id} label={item.upload} onReady={refresh}/>}
            </div>)}</div>
          </div>}
        </>}
      </Card>}
    {create&&<MandorForm initialName={name} onClose={()=>{setCreate(false);refresh();}} onReady={item=>{setChoice(item.id);setCreate(false);refresh();}}/>}
    {preview&&complete&&match&&<Modal title="Preview · Eviden KTP dan Buku Tabungan" wide onClose={()=>setPreview(false)}>
      <div className="preview-toolbar"><span>Halaman {page+1} dari {pages.length}</span><div className="actions">
        <Button disabled={page===0} onClick={()=>setPage(0)}>Sebelumnya</Button><Button disabled={page===1} onClick={()=>setPage(1)}>Berikutnya</Button>
        <ReceiptWordButton confirm="Unduh kedua foto pribadi Mandor dalam satu dokumen Word?" prepare={async()=>{
          const [{createReceiptEvidenceDocx,receiptWordFilename},{loadWordImages}]=await Promise.all([import('./receipt-docx'),import('./word-images')]);
          const [bank,ktp]=await loadWordImages(pages.map(item=>({url:appUrl('/api/mandors/files/'+match[item.key]),name:item.title})));
          return {filename:receiptWordFilename(spk,term,true),bytes:createReceiptEvidenceDocx([bank,ktp])};
        }}/>
      </div></div>
      <article className="document receipt-evidence-document"><h2>{slide.title}</h2>
        <img key={match[slide.key]} src={appUrl('/api/mandors/files/'+match[slide.key])} alt={slide.title}/>
      </article>
    </Modal>}
  </div>;
}
