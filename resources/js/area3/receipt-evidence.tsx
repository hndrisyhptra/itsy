import {useEffect,useState} from 'react';
import {Eye,Plus,Save} from 'lucide-react';
import {recordCommand} from './commands';
import type {Spk,Term} from './domain';
import {PrivateUpload} from './finance-private-ui';
import {boot} from './laravel';
import {MandorForm,readMandor} from './master-mandor';
import {receiptEvidenceImageUrl,receiptEvidencePages as pages} from './receipt-content';
import {ReceiptEvidencePage} from './receipt-evidence-document';
import {ReceiptWordButton} from './receipt-word-button';
import {mutate,persistencePending,waitForPersistence} from './store';
import {Button,Card,Empty,Field,Link,Modal,Notice,PageTitle,toast} from './ui';

type EvidenceMandor={id:string;name:string;bankFileId:string|null;ktpFileId:string|null};

export function ReceiptEvidence({term,spk,preferredMandor}:{term:Term;spk:Spk;preferredMandor?:string}) {
  const [result,setResult]=useState<EvidenceMandor[]>(),[error,setError]=useState(''),[reload,setReload]=useState(0);
  const [choice,setChoice]=useState(''),[preview,setPreview]=useState(false),[page,setPage]=useState(0),[create,setCreate]=useState(false);
  const [saving,setSaving]=useState(false);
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
  const match=result?.find(item=>item.id===(choice||term.receiptEvidence?.mandorId||preferredMandor))??(result?.length===1?result[0]:undefined);
  const complete=!!match?.bankFileId&&!!match.ktpFileId;
  const saved=complete&&term.receiptEvidence?.mandorId===match.id&&term.receiptEvidence.bankFileId===match.bankFileId&&term.receiptEvidence.ktpFileId===match.ktpFileId;
  const slide=pages[page];
  const refresh=()=>setReload(value=>value+1);
  async function save(){
    if(!match?.bankFileId||!match.ktpFileId||saving||persistencePending||saved)return;
    setSaving(true);
    try{
      mutate(()=>recordCommand('saveReceiptEvidence',[term.id,{mandorId:match.id,bankFileId:match.bankFileId,ktpFileId:match.ktpFileId}]));
      await waitForPersistence();toast('Eviden Mandor tersimpan untuk paket dokumen BAPP.');
    }catch(e){toast(e instanceof Error?e.message:String(e),true);}
    finally{setSaving(false);}
  }
  return <div className="stack">
    <PageTitle title="Eviden KTP dan Buku Tabungan" back={`/kuitansi/${term.id}`} description={name}>
      <Button disabled={!complete||!!error} onClick={()=>{setPage(0);setPreview(true);}}><Eye size={15}/> Preview Eviden</Button>
      <Button primary disabled={!complete||!!error||saving||persistencePending||saved} confirm="Simpan foto terpilih sebagai Eviden Mandor untuk paket BAPP?" onClick={()=>void save()}><Save size={15}/> Simpan Eviden Mandor</Button>
    </PageTitle>
    {!boot?<Empty title="Master Mandor tersedia setelah masuk ke workspace"/>:error?<Notice tone="error">{error} <Button onClick={refresh}>Muat ulang</Button></Notice>:!result?<p role="status">Memuat eviden Mandor…</p>:
      <Card title="Dokumen Master Mandor">
        {!result.length?<><Notice tone="warning">Nama {name} belum ditemukan di Master Mandor. Tambahkan identitas dan unggah kedua foto.</Notice><Button onClick={()=>setCreate(true)}><Plus size={15}/> Tambah dan unggah di sini</Button></>:<>
          {result.length>1&&<Field label="Pilih Mandor yang sesuai" hint="Beberapa entri memiliki nama yang sama. Cocokkan dengan data Master Mandor."><select value={match?.id??''} onChange={e=>setChoice(e.target.value)}>
            <option value="">Pilih entri Master Mandor</option>
            {result.map(item=><option key={item.id} value={item.id}>{item.name} · {item.id.slice(0,8)}</option>)}
          </select></Field>}
          {match&&<div className="stack">
            <Notice tone={saved?'success':'warning'}>{saved?'Eviden Mandor sudah tersimpan untuk paket BAPP.':complete?'Kedua foto tersedia. Klik Simpan Eviden Mandor untuk memasukkannya ke paket BAPP.':'Lengkapi kedua foto sebelum menyimpan eviden.'} <Link to={`/master-mandor?mandor=${match.id}`}>Buka Master Mandor</Link></Notice>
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
          const [bank,ktp]=await loadWordImages(pages.map(item=>({url:receiptEvidenceImageUrl(match[item.key]!),name:item.title})));
          return {filename:receiptWordFilename(spk,term,true),bytes:createReceiptEvidenceDocx([bank,ktp])};
        }}/>
      </div></div>
      <ReceiptEvidencePage title={slide.title} id={match[slide.key]!}/>
    </Modal>}
  </div>;
}
