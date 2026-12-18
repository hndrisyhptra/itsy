import {useEffect,useMemo,useState} from 'react';
import {Eye,Save} from 'lucide-react';
import {canUseBarm} from './barm-content';
import {recordCommand} from './commands';
import type {Project,State,Term} from './domain';
import {ifCanEdit,ifMoney,ifProjectDefaults,ifProjectLines,ifSignerLabels,ifSignerSlots,validIfProject,type IfKasbon,type IfProjectForm} from './if-project-content';
import {IfProjectDocument} from './if-project-document';
import {IfProjectDetail} from './if-project-detail';
import {IfProjectPreviewToolbar} from './if-project-preview-toolbar';
import {type IfDetailKind} from './if-project-detail-content';
import {appUrl,boot} from './laravel';
import {paymentDescription} from './payment-labels';
import {mutate,persistencePending,waitForPersistence} from './store';
import {Button,Card,Empty,Field,Link,Modal,Notice,PageTitle,Table,toast} from './ui';

const pageSize=20;

export function IfProject({s,id,kind}:{s:State;id?:string;kind?:IfDetailKind}) {
  if(!id)return <IfProjectList s={s}/>;
  const t=s.terms.find(row=>row.id===id),v=t&&s.spks.find(row=>row.id===t.spkId);
  const d=v&&s.deals.find(row=>row.id===v.dealId),p=d&&s.projects.find(row=>row.id===d.projectId);
  if(!t?.kasbon||!v||!d||!p||!canUseBarm(p,d,v,t)){
    return <><PageTitle title="IF Project" back="/if-project"/><Empty title="Kasbon aktif tidak tersedia" description="Pilih pembayaran yang memiliki Form Kasbon tersimpan."/></>;
  }
  if(kind&&t.ifProject?.kasbonId!==t.kasbon.id){
    return <><PageTitle title="IF Project" back={'/if-project/'+t.id}/><Empty title="Simpan Rekap Pertanggungan terlebih dahulu"/></>;
  }
  return <IfProjectSource key={t.id+':'+t.kasbon.id} s={s} p={p} t={t} kasbonId={t.kasbon.id} kind={kind} witel={d.witel||p.branch}/>;
}

function IfProjectList({s}:{s:State}) {
  const [query,setQuery]=useState(''),[page,setPage]=useState(1);
  const entries=useMemo(()=>{
    const projects=new Map(s.projects.map(p=>[p.id,p])),deals=new Map(s.deals.map(d=>[d.id,d])),spks=new Map(s.spks.map(v=>[v.id,v]));
    return s.terms.flatMap(t=>{
      const v=spks.get(t.spkId),d=v&&deals.get(v.dealId),p=d&&projects.get(d.projectId);
      return t.kasbon&&p&&v&&d&&canUseBarm(p,d,v,t)?[{t,p,v,d,kasbon:t.kasbon}]:[];
    });
  },[s]);
  const q=query.trim().toLowerCase(),matched=entries.filter(({p,v,d})=>[p.name,p.no,p.projectCode,v.no,d.mandor].some(value=>value.toLowerCase().includes(q)));
  const pages=Math.max(1,Math.ceil(matched.length/pageSize)),current=Math.min(page,pages);
  return <><PageTitle title="IF Project" description="Rekap pertanggungan dari Form Kasbon aktif per pembayaran."/>
    <Card className="no-padding">
      <div className="filters"><input aria-label="Cari pembayaran IF Project" placeholder="Cari proyek, PP, SPK, atau Mandor…" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}/></div>
      {matched.length?<Table headers={['Proyek / PP / SPK','Mandor','Pembayaran','Nilai Kasbon','IF Project']}>
        {matched.slice((current-1)*pageSize,current*pageSize).map(({t,p,v,d,kasbon})=><tr key={t.id}>
          <td><b>{p.name}</b><small>{p.no} · {v.no}</small></td><td>{d.mandor}</td><td>{paymentDescription(t)}</td>
          <td className="numeric">Rp {ifMoney(Math.round(kasbon.amount*100))}</td>
          <td><Link className="btn" to={'/if-project/'+t.id}>{t.ifProject?.kasbonId===kasbon.id?'Buka IF Project':ifCanEdit(s)?'Isi IF Project':'Preview IF Project'}</Link></td>
        </tr>)}
      </Table>:<Empty title="Kasbon tersimpan belum ditemukan"/>}
      {pages>1&&<div className="table-foot"><span>Halaman {current} dari {pages}</span><div className="actions">
        <Button disabled={current===1} onClick={()=>setPage(current-1)}>Sebelumnya</Button><Button disabled={current===pages} onClick={()=>setPage(current+1)}>Berikutnya</Button>
      </div></div>}
    </Card>
  </>;
}

function IfProjectSource({s,p,t,kasbonId,kind,witel}:{s:State;p:Project;t:Term;kasbonId:string;kind?:IfDetailKind;witel:string}) {
  const [kasbon,setKasbon]=useState<IfKasbon>(),[error,setError]=useState(''),[retry,setRetry]=useState(0);
  useEffect(()=>{
    if(!boot)return;
    const request=new AbortController();
    setError('');
    void (async()=>{
      const response=await fetch(appUrl('/api/finance/terms/'+encodeURIComponent(t.id)+'/kasbon?if_project=1'),{
        credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'},signal:AbortSignal.any([request.signal,AbortSignal.timeout(15000)]),
      });
      const payload=await response.json() as {message?:string;documents?:{id:string;data:IfKasbon}[]};
      if(!response.ok)throw Error(payload.message||'Form Kasbon belum dapat dimuat.');
      const current=payload.documents?.find(doc=>doc.id===kasbonId);
      if(!current)throw Error('Kasbon aktif berubah atau belum tersedia. Muat ulang data pembayaran.');
      if(!request.signal.aborted)setKasbon(current.data);
    })().catch(e=>{if(!request.signal.aborted)setError(e instanceof Error?e.message:String(e));});
    return ()=>request.abort();
  },[t.id,kasbonId,retry]);
  let detailError='';
  if(kasbon){
    if(!kind)return <IfProjectEditor s={s} p={p} t={t} k={kasbon} kasbonId={kasbonId}/>;
    if(t.ifProject){
      try{return <IfProjectDetail s={s} t={t} kind={kind} witel={witel} rekap={t.ifProject} report={ifProjectLines(kasbon,t,p)}/>;}
      catch(e){detailError=e instanceof Error?e.message:String(e);}
    }
  }
  if(detailError)return <><PageTitle title="IF Project" back={'/if-project/'+t.id}/><Notice tone="error">{detailError}</Notice></>;
  return <><PageTitle title="IF Project" back="/if-project"/>{error?<Notice tone="error">{error} <Button onClick={()=>setRetry(value=>value+1)}>Coba Lagi</Button></Notice>:boot?<p role="status">Memuat Form Kasbon…</p>:<Empty title="Masuk ke workspace untuk memuat Form Kasbon"/>}</>;
}

const fields=[['unit','Unit Kerja',150],['costCenter','Cost Center',150],['project','Nama Project',300],['number','No. Dokumen',100],
  ['place','Tempat pengajuan',150],['date','Tanggal pengajuan',10],['received','Berkas diterima tanggal',10],['completed','Berkas lengkap tanggal',10],['docId','DOC ID',100]] as const;
const dateFields=new Set(['date','received','completed']);

function IfProjectEditor({s,p,t,k,kasbonId}:{s:State;p:Project;t:Term;k:IfKasbon;kasbonId:string}) {
  const [form,setForm]=useState<IfProjectForm>(()=>t.ifProject?.kasbonId===kasbonId?t.ifProject:ifProjectDefaults(s,p,t,kasbonId,k));
  const [show,setShow]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const editable=ifCanEdit(s),locked=busy||persistencePending;
  const report=useMemo(()=>{
    try{return {data:ifProjectLines(k,t,p)};}catch(e){return {error:e instanceof Error?e.message:String(e)};}
  },[k,t,p]);
  const submittable=!!report.data&&validIfProject(form);
  async function save(){
    if(!editable||!submittable||locked)return;
    setBusy(true);setError('');
    try{
      const next={...form};
      for(const [key] of fields)next[key]=next[key].trim();
      mutate(()=>recordCommand('saveIfProject',[t.id,next]));
      await waitForPersistence();setForm(next);toast('Draf IF Project tersimpan.');
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);}
  }
  return <div className="stack">
    <PageTitle title="IF Project" description={`${p.no} · ${paymentDescription(t)}`} back="/if-project">
      <Button disabled={!report.data} onClick={()=>setShow(true)}><Eye size={15}/> Preview IF Project</Button>
      {editable&&<Button primary disabled={!submittable||locked} confirm="Simpan draf IF Project untuk kasbon aktif ini?" onClick={()=>void save()}><Save size={15}/> Simpan Draf</Button>}
      {t.ifProject?.kasbonId===kasbonId&&!locked&&<IfProjectDetailLinks id={t.id}/>}
    </PageTitle>
    {error&&<Notice tone="error">{error}</Notice>}
    {report.error&&<Notice tone="error">{report.error}</Notice>}
    {report.data&&<Notice>Bayar ke Mitra Rp {ifMoney(report.data.net)} · {report.data.knownTax?`PPh Rp ${ifMoney(report.data.tax)}`:'PPh tidak tercatat pada kasbon ini.'}</Notice>}
    <Card title="Header dan Identitas Dokumen"><div className="form-grid">
      {fields.map(([key,label,max])=><Field key={key} label={label}><input type={dateFields.has(key)?'date':'text'} maxLength={max} value={form[key]}
        readOnly={!editable} disabled={locked} onChange={e=>setForm(old=>({...old,[key]:e.target.value}))}/></Field>)}
    </div></Card>
    <Card title="Tanda Tangan"><div className="form-grid">
      {ifSignerSlots.map(slot=><fieldset className="barm-signer-fields" key={slot}><legend>{ifSignerLabels[slot]}</legend>
        {(['name','title'] as const).map(key=><Field key={key} label={key==='name'?'Nama':'Jabatan'}>
          <input maxLength={150} readOnly={!editable} disabled={locked} value={form.signers[slot][key]}
            onChange={e=>setForm(old=>({...old,signers:{...old.signers,[slot]:{...old.signers[slot],[key]:e.target.value}}}))}/>
        </Field>)}
      </fieldset>)}
    </div></Card>
    {show&&report.data&&<Modal title="Preview · IF Project" wide onClose={()=>setShow(false)}>
      <IfProjectPreviewToolbar label="Rekap Pertanggungan IF Project" ready={submittable} term={t} document={{kind:'rekap',form,data:report.data}}/>
      <IfProjectDocument form={form} data={report.data}/>
    </Modal>}
  </div>;
}

function IfProjectDetailLinks({id}:{id:string}) {
  return <><Link className="btn" to={'/if-project/'+id+'/pertanggungan'}>Pertanggungan IF Project</Link>
    <Link className="btn" to={'/if-project/'+id+'/perincian-nota'}>Perincian Nota</Link></>;
}
