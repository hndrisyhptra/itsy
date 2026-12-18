import {lazy,Suspense,useEffect,useMemo,useRef,useState} from 'react';
import {Download,Eye} from 'lucide-react';
import type {State} from './domain';
import {lopDocumentParts,lopRows} from './lop-document-package';
import {Button,Card,download,Empty,Modal,Notice,PageTitle,Table} from './ui';

const pageSize=20;
const LopDocumentPackagePreview=lazy(()=>import('./lop-document-package-preview'));

export function LopDocumentDownload({s}:{s:State}) {
  const rows=useMemo(()=>lopRows(s.projects),[s.projects]);
  const [query,setQuery]=useState(''),[page,setPage]=useState(1);
  const [previewId,setPreviewId]=useState('');
  const [busy,setBusy]=useState(''),[result,setResult]=useState<{text:string;skipped?:string[];error?:boolean}>();
  const running=useRef<AbortController>(null);
  useEffect(()=>()=>running.current?.abort(),[]);
  const q=query.trim().toLowerCase();
  const preview=rows.find(row=>row.id===previewId);
  const previewParts=useMemo(()=>preview?lopDocumentParts(s,preview.plans):[],[preview,s]);
  const previewKey=previewParts.map(part=>part.kind+':'+('t' in part?part.t.id+':'+(part.t.kasbon?.id??''):part.p.id)).join('|');
  const matched=q?rows.filter(({plans})=>plans.some(p=>[p.name,p.projectCode,p.no,p.branch,p.unit].some(value=>value.toLowerCase().includes(q)))):rows;
  const pages=Math.max(1,Math.ceil(matched.length/pageSize)),current=Math.min(page,pages);

  async function exportRow({id,root,plans}:ReturnType<typeof lopRows>[number]) {
    if(running.current)return;
    const controller=new AbortController();
    running.current=controller;
    setBusy(id);
    setResult(undefined);
    try{
      const parts=lopDocumentParts(s,plans);
      const {exportLopDocuments}=await import('./lop-document-package-export');
      const output=await exportLopDocuments(s,root.no,parts,controller.signal);
      controller.signal.throwIfAborted();
      download(output.filename,output.blob);
      setResult({text:`${output.count} berkas LOP ${root.no} disiapkan dalam ${output.blob.type==='application/zip'?'ZIP berurutan':'satu dokumen Word'}.`,skipped:output.skipped});
    }catch(error){
      if(!controller.signal.aborted)setResult({text:error instanceof Error?error.message:'Paket berkas belum bisa dibuat.',error:true});
    }finally{
      running.current=null;
      if(!controller.signal.aborted)setBusy('');
    }
  }

  return <>
    <PageTitle title="Unduh Berkas" description="Unduh semua berkas yang tersedia untuk satu LOP. Berkas yang belum lengkap dilewati otomatis."/>
    <Card className="no-padding">
      <div className="filters">
        <input aria-label="Cari LOP" placeholder="Cari nama proyek, PID, nomor PP, atau Branch…" value={query}
          onChange={event=>{setQuery(event.target.value);setPage(1);}}/>
      </div>
      {result&&<Notice tone={result.error?'error':result.skipped?.length?'warning':undefined}>
        {result.text}
        {!!result.skipped?.length&&<details><summary>{result.skipped.length} berkas tidak tersedia saat unduh</summary>
          <ul>{result.skipped.map((label,index)=><li key={index}>{label}</li>)}</ul>
        </details>}
      </Notice>}
      {matched.length?<Table headers={['Nama LOP / ID Project','No. PP','Branch / Unit Kerja','Aksi']}>
        {matched.slice((current-1)*pageSize,current*pageSize).map(row=><tr key={row.id}>
          <td><b>{row.root.name}</b><small>{row.root.projectCode}</small></td>
          <td>{row.root.no}{row.plans.length>1&&<small>{row.plans.length} PP dalam LOP</small>}</td>
          <td>{row.root.branch}<small>{row.root.unit}</small></td>
          <td><div className="actions"><Button onClick={()=>setPreviewId(row.id)}><Eye size={15}/> Preview Semua Dokumen</Button>
          <Button primary disabled={!!busy} aria-busy={busy===row.id}
            confirm="Unduh semua berkas yang tersedia untuk LOP ini?" onClick={()=>void exportRow(row)}>
            <Download size={15}/> {busy===row.id?'Menyiapkan berkas…':'Unduh Semua Berkas'}
          </Button></div></td>
        </tr>)}
      </Table>:<Empty title={q?'LOP tidak ditemukan':'Belum ada LOP'}/>}
      {pages>1&&<div className="table-foot"><span>Halaman {current} dari {pages}</span><div className="actions">
        <Button disabled={current===1} onClick={()=>setPage(current-1)}>Sebelumnya</Button>
        <Button disabled={current===pages} onClick={()=>setPage(current+1)}>Berikutnya</Button>
      </div></div>}
    </Card>
    {preview&&<Modal title={`Preview Semua Dokumen · ${preview.root.no}`} wide onClose={()=>setPreviewId('')}>
      <div className="document-package-info"><strong>{preview.root.name}</strong><span>{preview.root.projectCode} · {preview.root.branch}</span></div>
      <Suspense fallback={<p role="status">Menyiapkan pratinjau berkas…</p>}>
        <LopDocumentPackagePreview key={previewKey} s={s} parts={previewParts}/>
      </Suspense>
    </Modal>}
  </>;
}
