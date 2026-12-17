import {useMemo,useRef,useState} from 'react';
import {Download,Eye,Paperclip,Plus,Printer,Save,Trash2} from 'lucide-react';
import {recordCommand} from './commands';
import {operational,type Deal,type Project,type Spk,type State,type Term} from './domain';
import {baEvidenceDecisions,baEvidenceDefaults,completeBaEvidence,evidenceAttachmentTitle,evidenceSignerLabels,evidenceSignerSlots,type BaEvidenceForm} from './ba-evidence-content';
import {BaEvidenceAttachment,BaEvidenceDocument,baEvidenceFileUrl} from './ba-evidence-document';
import {BARP_DOCX_MIME} from './barp-file';
import {canUseBarm} from './barm-content';
import {mutate,persistencePending,uploadBaEvidence,waitForPersistence} from './store';
import {boot} from './laravel';
import {startingUpload,type UploadProgress} from './upload-progress';
import {UploadProgressView} from './upload-progress-view';
import {Button,Card,download,Empty,Field,Link,Modal,Notice,PageTitle,Table,toast} from './ui';

const PAGE_SIZE=20;
const MAX_FILES=10;
const MAX_FILE_BYTES=10*1024*1024;

function EvidenceWordButton({disabled,project,attachment=false,prepare}:{
  disabled:boolean;
  project:string;
  attachment?:boolean;
  prepare:(word:typeof import('./ba-evidence-docx'))=>Uint8Array<ArrayBuffer>|Promise<Uint8Array<ArrayBuffer>>;
}) {
  const active=useRef(false),[busy,setBusy]=useState(false);
  async function saveWord(){
    if(disabled||active.current)return;
    active.current=true;
    setBusy(true);
    try{
      const word=await import('./ba-evidence-docx');
      const bytes=await prepare(word);
      download(word.baEvidenceWordFilename(project,attachment),new Blob([bytes],{type:BARP_DOCX_MIME}));
    }catch(e){toast(e instanceof Error?e.message:'File Word belum berhasil dibuat.',true);}
    finally{active.current=false;setBusy(false);}
  }
  return <Button primary disabled={disabled||busy} aria-busy={busy} onClick={()=>void saveWord()}>
    <Download size={15}/> {busy?'Menyiapkan Word…':'Unduh Word (.docx)'}
  </Button>;
}

export function BaEvidence({s,id,attachment=false}:{s:State;id?:string;attachment?:boolean}) {
  if(!id)return <BaEvidenceList s={s}/>;
  const t=s.terms.find(term=>term.id===id),v=t&&s.spks.find(spk=>spk.id===t.spkId);
  const d=v&&s.deals.find(deal=>deal.id===v.dealId),p=d&&s.projects.find(project=>project.id===d.projectId);
  if(!t||!v||!d||!p||!canUseBarm(p,d,v,t))return <><PageTitle title="BA Eviden" back="/ba-eviden"/><Empty title="Sumber BA Eviden tidak tersedia" description="Pilih BA RP dari PP, BA KH, dan SPK yang Sah."/></>;
  if(attachment) {
    if(!t.baEvidence||!completeBaEvidence(t.baEvidence))return <><PageTitle title="Lampiran BA Eviden" back={'/ba-eviden/'+id}/><Empty title="Simpan BA Eviden yang lengkap terlebih dahulu"/></>;
    return <EvidenceFiles key={id+'-files'} t={t} project={t.baEvidence.project} editable={operational(s)}/>;
  }
  return <EvidenceEditor key={id+'-form'} s={s} p={p} d={d} v={v} t={t}/>;
}

function BaEvidenceList({s}:{s:State}) {
  const [query,setQuery]=useState(''),[page,setPage]=useState(1);
  const available=useMemo(()=>{
    const spks=new Map(s.spks.map(v=>[v.id,v])),deals=new Map(s.deals.map(d=>[d.id,d])),projects=new Map(s.projects.map(p=>[p.id,p]));
    return s.terms.flatMap(t=>{
      const v=spks.get(t.spkId),d=v&&deals.get(v.dealId),p=d&&projects.get(d.projectId);
      return v&&d&&p&&canUseBarm(p,d,v,t)?[{t,v,d,p}]:[];
    });
  },[s]);
  const q=query.trim().toLowerCase(),rows=available.filter(({p,v,d})=>[p.name,p.no,p.projectCode,v.no,d.mandor].some(value=>value.toLowerCase().includes(q)));
  const pages=Math.max(1,Math.ceil(rows.length/PAGE_SIZE)),current=Math.min(page,pages);
  return <><PageTitle title="BA Eviden" description="Pilih BA RP untuk membuat Berita Acara Kelengkapan Eviden Mandor."/>
    <Card className="no-padding">
      <div className="filters"><input aria-label="Cari BA RP untuk BA Eviden" placeholder="Cari PP, SPK, proyek atau Mandor…" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}/></div>
      {rows.length?<Table headers={['Proyek / PP / SPK','Mandor','Pembayaran','Hasil Pemeriksaan','Aksi']}>
        {rows.slice((current-1)*PAGE_SIZE,current*PAGE_SIZE).map(({t,v,d,p})=><tr key={t.id}>
          <td><b>{p.name}</b><small>{p.no} · {v.no}</small></td><td>{d.mandor}</td><td>{t.number===1&&t.type==='Final'?'Final langsung':`Termin ${t.number} · ${t.type}`}</td>
          <td>{t.baEvidence?.decision||'Belum dibuat'}</td>
          <td><Link className="btn" to={'/ba-eviden/'+t.id}>{t.baEvidence?'Buka BA Eviden':operational(s)?'Isi BA Eviden':'Lihat rancangan'}</Link></td>
        </tr>)}</Table>:<Empty title="BA RP tidak ditemukan"/>}
      {pages>1&&<div className="table-foot"><span>Halaman {current} dari {pages}</span><div className="actions">
        <Button disabled={current===1} onClick={()=>setPage(current-1)}>Sebelumnya</Button><Button disabled={current===pages} onClick={()=>setPage(current+1)}>Berikutnya</Button>
      </div></div>}
    </Card></>;
}

function EvidenceEditor({s,p,d,v,t}:{s:State;p:Project;d:Deal;v:Spk;t:Term}) {
  const [form,setForm]=useState(()=>t.baEvidence??baEvidenceDefaults(s,p,d,v,t));
  const [show,setShow]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const editable=operational(s),complete=completeBaEvidence(form);
  const canOpenAttachment=completeBaEvidence(t.baEvidence)&&!persistencePending&&!busy;
  async function save() {
    if(!editable||!complete||busy||persistencePending)return;
    setBusy(true);setError('');
    try{
      mutate(state=>{
        if(!boot){
          const target=state.terms.find(term=>term.id===t.id);
          if(target)target.baEvidence=form;
        }
        recordCommand('saveBaEvidence',[t.id,form]);
      });
      await waitForPersistence();
      toast('BA Eviden tersimpan.');
    }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
  }
  return <div className="stack">
    <PageTitle title="BA Kelengkapan Eviden Mandor" back="/ba-eviden" description={`${p.no} · ${v.no}`}>
      <Button onClick={()=>setShow(true)}><Eye size={15}/> Preview BA Eviden</Button>
      {editable&&<Button primary disabled={!complete||busy||persistencePending} confirm="Simpan hasil pemeriksaan BA Eviden?" onClick={()=>void save()}><Save size={15}/> Simpan BA Eviden</Button>}
      {canOpenAttachment&&<Link className="btn" to={`/ba-eviden/${t.id}/lampiran`}><Paperclip size={15}/> Lampiran BA Eviden</Link>}
    </PageTitle>
    {error&&<Notice tone="error">{error}</Notice>}
    <Card title="Nama Proyek, Tempat dan Tanggal"><div className="form-grid">
      {([['project','Nama Proyek',300],['place','Tempat',150],['date','Tanggal',10]] as const).map(([key,label,max])=>
        <Field key={key} label={label}><input type={key==='date'?'date':'text'} maxLength={max} readOnly={!editable} disabled={busy} value={form[key]}
          onChange={e=>setForm(old=>({...old,[key]:e.target.value}))}/></Field>)}
    </div></Card>
    <Card title="Hasil Pemeriksaan">
      <fieldset className="ba-evidence-check" disabled={!editable||busy}>
        <legend>Pilih satu hasil</legend>
        {baEvidenceDecisions.map(decision=><label key={decision}><input type="radio" name="ba-evidence-decision" checked={form.decision===decision} onChange={()=>setForm(old=>({...old,decision}))}/> {decision}</label>)}
      </fieldset>
    </Card>
    <Card title="Tanda Tangan"><div className="form-grid">
      {evidenceSignerSlots.map(slot=><fieldset className="barm-signer-fields" key={slot}>
        <legend>{evidenceSignerLabels[slot]}</legend>
        {(['name','title'] as const).map(key=>{
          const label=key==='name'?'Nama':'Jabatan';
          return <Field key={key} label={label}><input aria-label={`${label} ${evidenceSignerLabels[slot]}`} maxLength={150}
            readOnly={!editable} disabled={busy} value={form.signatures[slot][key]}
            onChange={e=>setForm(old=>({...old,signatures:{...old.signatures,[slot]:{...old.signatures[slot],[key]:e.target.value}}}))}/></Field>;
        })}
      </fieldset>)}
    </div></Card>
    {show&&<Modal title="Preview · BA Eviden" wide onClose={()=>setShow(false)}>
      <div className="preview-toolbar"><span>BA Kelengkapan Eviden Mandor · A4</span>
        <EvidenceWordButton disabled={!complete} project={form.project} prepare={word=>word.createBaEvidenceDocx(form)}/>
        <Button confirm="Cetak BA Eviden sesuai preview?" disabled={!complete} onClick={()=>window.print()}><Printer size={15}/> Cetak / Simpan PDF</Button></div>
      <BaEvidenceDocument form={form}/>
    </Modal>}
  </div>;
}

function EvidenceFiles({t,project,editable}:{t:Term;project:string;editable:boolean}) {
  const [rows,setRows]=useState<{id:number;file?:File}[]>([{id:1}]),nextId=useRef(2);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[show,setShow]=useState(false);
  const [progress,setProgress]=useState<{name:string;value:UploadProgress}>();
  const preview=useRef<HTMLDivElement>(null),files=(t.baEvidenceFiles??[]).filter(file=>!file.removedAt);
  const selected=rows.filter((row):row is {id:number;file:File}=>!!row.file);
  const locked=busy||persistencePending;
  async function saveAttachment() {
    if(!editable||!boot||locked||!selected.length||selected.length+files.length>MAX_FILES)return;
    if(selected.some(({file})=>!/\.(jpe?g|png|webp)$/i.test(file.name)||!file.size||file.size>MAX_FILE_BYTES)){
      setError('Gunakan gambar JPG, PNG, atau WebP, maksimal 10 MB per file.');return;
    }
    setBusy(true);setError('');
    try{
      for(const {id,file} of selected){
        setProgress({name:file.name,value:startingUpload()});
        await uploadBaEvidence(t.id,file,value=>setProgress({name:file.name,value}));
        setRows(old=>old.filter(row=>row.id!==id));
      }
      toast('Lampiran BA Eviden tersimpan.');
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);}
  }
  async function remove(fileId:string) {
    if(!editable||locked)return;
    setBusy(true);setError('');
    try{
      mutate(()=>recordCommand('removeBaEvidenceFile',[t.id,fileId]));
      await waitForPersistence();
      toast('Gambar dikeluarkan dari lampiran.');
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);}
  }
  async function print() {
    try{
      await Promise.all([...preview.current?.querySelectorAll('img')??[]].map(img=>img.decode()));
      window.print();
    }catch{toast('Gambar belum siap dicetak. Buka ulang preview lalu coba lagi.',true);}
  }
  return <div className="stack"><PageTitle title={evidenceAttachmentTitle(project)} back={'/ba-eviden/'+t.id}>
    <Button disabled={!files.length||locked} onClick={()=>setShow(true)}><Eye size={15}/> Preview Lampiran</Button>
  </PageTitle>
    {error&&<Notice tone="error">{error}</Notice>}
    {editable&&<Card title="Upload Eviden" subtitle="JPG, PNG, atau WebP. Maksimal 10 gambar aktif, masing-masing 10 MB.">
      <div className="stack">{rows.map((row,i)=><div className="ba-evidence-file-input" key={row.id}>
        <Field label={`Gambar eviden ${i+1}`}><input type="file" accept=".jpg,.jpeg,.png,.webp" disabled={!boot||locked}
          onChange={e=>{const file=e.target.files?.[0];setRows(items=>items.map(entry=>entry.id===row.id?{...entry,file}:entry));}}/></Field>
        <Button disabled={locked} aria-label={`Hapus isian gambar ${i+1}`} onClick={()=>setRows(old=>old.filter(entry=>entry.id!==row.id))}><Trash2 size={15}/> Hapus isian</Button>
      </div>)}</div>
      <div className="actions">
        <Button disabled={!boot||locked||files.length+rows.length>=MAX_FILES} onClick={()=>{const id=nextId.current++;setRows(old=>[...old,{id}]);}}><Plus size={15}/> Tambah isian</Button>
        <Button primary disabled={!boot||locked||!selected.length||files.length+selected.length>MAX_FILES} confirm="Simpan gambar yang dipilih ke Lampiran BA Eviden ini?" onClick={()=>void saveAttachment()}><Save size={15}/> Simpan Lampiran</Button>
      </div>
      {progress&&<UploadProgressView name={progress.name} progress={progress.value}/>}
    </Card>}
    <Card title="Gambar Lampiran">
      {files.length?<Table headers={['Urutan','File','Aksi']}>{files.map((file,i)=><tr key={file.id}><td>{i+1}</td><td>{file.name}</td><td><div className="actions">
        <a href={baEvidenceFileUrl(t.id,file.id)} className="btn" target="_blank" rel="noopener noreferrer">Buka gambar</a>
        {editable&&<Button danger disabled={locked} confirm="Keluarkan gambar ini dari Lampiran BA Eviden?" onClick={()=>void remove(file.id)}><Trash2 size={15}/> Hapus</Button>}
      </div></td></tr>)}</Table>:<Empty title="Belum ada gambar eviden"/>}
    </Card>
    {show&&<Modal wide title="Preview · Lampiran BA Eviden" onClose={()=>setShow(false)}>
      <div className="preview-toolbar"><span>Gambar ditampilkan sesuai urutan unggah</span>
        <EvidenceWordButton disabled={!files.length||locked} project={project} attachment prepare={async word=>{
          const images=await word.loadBaEvidenceWordImages(files.map(file=>({url:baEvidenceFileUrl(t.id,file.id),name:file.name})));
          return word.createBaEvidenceAttachmentDocx(project,images);
        }}/>
        <Button confirm="Cetak lampiran sesuai preview?" onClick={()=>void print()}><Printer size={15}/> Cetak / Simpan PDF</Button></div>
      <div ref={preview}><BaEvidenceAttachment project={project} termId={t.id} files={files}/></div>
    </Modal>}
  </div>;
}
