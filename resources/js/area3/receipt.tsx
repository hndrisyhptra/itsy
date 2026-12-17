import {useMemo,useRef,useState} from 'react';
import {Eye,Paperclip,Printer,Save} from 'lucide-react';
import {canUseBarm} from './barm-content';
import {recordCommand} from './commands';
import {operational,type Deal,type Project,type Spk,type State,type Term} from './domain';
import {boot} from './laravel';
import {canManageMandor} from './master-mandor';
import {paymentDescription} from './payment-labels';
import {receiptDefaults,receiptWords,validReceipt,type ReceiptForm} from './receipt-content';
import {ReceiptDocument} from './receipt-document';
import {ReceiptEvidence} from './receipt-evidence';
import {ReceiptWordButton} from './receipt-word-button';
import {mutate,persistencePending,waitForPersistence} from './store';
import {Button,Card,Empty,Field,Link,Modal,Notice,PageTitle,Table,toast} from './ui';

type ReceiptContext={p:Project;d:Deal;v:Spk;t:Term};
const pageSize=20;

export function Receipt({s,id,evidence=false}:{s:State;id?:string;evidence?:boolean}) {
  if(evidence&&!canManageMandor(s))return <Empty title="Akses Eviden Mandor terbatas"/>;
  if(!id)return <ReceiptList s={s} evidence={evidence}/>;
  const t=s.terms.find(row=>row.id===id),v=t&&s.spks.find(row=>row.id===t.spkId);
  const d=v&&s.deals.find(row=>row.id===v.dealId),p=d&&s.projects.find(row=>row.id===d.projectId);
  if(!t||!v||!d||!p||!canUseBarm(p,d,v,t))return <><PageTitle title="Kuitansi" back="/kuitansi"/><Empty title="Pembayaran tidak tersedia"/></>;
  if(evidence)return t.receipt?<ReceiptEvidence key={`${t.id}:${t.receipt.mandor}`} term={t} spk={v} preferredMandor={v.masterMandor?.id??d.masterMandor?.id}/>:<>
    <PageTitle title="Eviden KTP dan Buku Tabungan" back={`/kuitansi/${id}`}/><Empty title="Simpan kuitansi terlebih dahulu"/>
  </>;
  return <ReceiptEditor key={id} s={s} p={p} d={d} v={v} t={t}/>;
}

function ReceiptList({s,evidence}:{s:State;evidence:boolean}) {
  const [search,setSearch]=useState(''),[page,setPage]=useState(1);
  const records=useMemo(()=>{
    const spks=new Map(s.spks.map(v=>[v.id,v])),deals=new Map(s.deals.map(d=>[d.id,d])),projects=new Map(s.projects.map(p=>[p.id,p]));
    return s.terms.flatMap(t=>{
      const v=spks.get(t.spkId),d=v&&deals.get(v.dealId),p=d&&projects.get(d.projectId);
      return v&&d&&p&&canUseBarm(p,d,v,t)&&(!evidence||t.receipt)?[{t,p,v,d}]:[];
    });
  },[s,evidence]);
  const query=search.trim().toLowerCase();
  const rows=records.filter(({p,v,d,t})=>[p.name,p.no,v.no,t.receipt?.mandor??d.mandor].some(value=>value.toLowerCase().includes(query)));
  const last=Math.max(1,Math.ceil(rows.length/pageSize)),current=Math.min(page,last);
  return <>
    <PageTitle title={evidence?'Eviden KTP dan Buku Tabungan':'Kuitansi'}/>
    {canManageMandor(s)&&<div className="view-tabs receipt-tabs"><Link className={evidence?'':'active'} to="/kuitansi">Kuitansi</Link><Link className={evidence?'active':''} to="/eviden-mandor">Eviden KTP dan Buku Tabungan</Link></div>}
    <Card className="no-padding">
      <div className="filters"><input aria-label="Cari pembayaran" placeholder="Cari PP, SPK, proyek, atau Mandor…" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}}/></div>
      {rows.length?<Table headers={['Proyek / PP / SPK','Mandor','Pembayaran','Aksi']}>
        {rows.slice((current-1)*pageSize,current*pageSize).map(({p,v,t,d})=><tr key={t.id}>
          <td><b>{p.name}</b><small>{p.no} · {v.no}</small></td><td>{t.receipt?.mandor??d.mandor}</td><td>{paymentDescription(t)}</td>
          <td><Link className="btn" to={`/${evidence?'eviden-mandor':'kuitansi'}/${t.id}`}>{evidence?'Buka Eviden':t.receipt||!operational(s)?'Lihat Kuitansi':'Isi Kuitansi'}</Link></td>
        </tr>)}
      </Table>:<Empty title={evidence?'Kuitansi tersimpan belum ditemukan':'Pembayaran tidak ditemukan'}/>}
      {last>1&&<div className="table-foot"><span>Halaman {current} dari {last}</span><div className="actions">
        <Button disabled={current===1} onClick={()=>setPage(current-1)}>Sebelumnya</Button><Button disabled={current===last} onClick={()=>setPage(current+1)}>Berikutnya</Button>
      </div></div>}
    </Card>
  </>;
}

const textFields=[['number','Nomor',100],['payer','Sudah terima dari',150],['purpose','Untuk pembayaran',400],
  ['place','Tempat',150],['date','Tanggal',10],['mandor','Nama Mandor',150],['approver','Nama yang menyetujui',150],['approverTitle','Jabatan yang menyetujui',150]] as const;

function ReceiptEditor({s,p,d,v,t}:ReceiptContext&{s:State}) {
  const [form,setForm]=useState(()=>t.receipt??receiptDefaults(p,d,v,t));
  const [preview,setPreview]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const artwork=useRef<SVGSVGElement>(null);
  const editable=operational(s),locked=busy||persistencePending,valid=validReceipt(form);
  const saved=t.receipt&&Object.keys(form).every(key=>form[key as keyof ReceiptForm]===t.receipt?.[key as keyof ReceiptForm]);
  async function save(){
    if(!editable||!valid||locked)return;
    setBusy(true);setError('');
    try{
      const next={...form};
      for(const [key] of textFields)next[key]=next[key].trim();
      next.words=next.words.trim();
      mutate(state=>{
        if(!boot){
          const target=state.terms.find(row=>row.id===t.id);
          if(target)target.receipt=next;
        }
        recordCommand('saveReceipt',[t.id,next]);
      });
      await waitForPersistence();setForm(next);toast('Kuitansi tersimpan.');
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);}
  }
  return <div className="stack">
    <PageTitle title="Kuitansi" back="/kuitansi" description={`${p.no} · ${paymentDescription(t)}`}>
      <Button onClick={()=>setPreview(true)}><Eye size={15}/> Preview Kuitansi</Button>
      {editable&&<Button primary disabled={!valid||locked} confirm="Simpan kuitansi pembayaran ini?" onClick={()=>void save()}><Save size={15}/> Simpan Kuitansi</Button>}
      {saved&&!locked&&canManageMandor(s)&&<Link className="btn" to={`/eviden-mandor/${t.id}`}><Paperclip size={15}/> Lanjut ke Eviden KTP dan Buku Tabungan</Link>}
    </PageTitle>
    {error&&<Notice tone="error">{error}</Notice>}
    <Card title="Isi Kuitansi"><div className="form-grid">
      {textFields.map(([key,label,max])=><Field key={key} label={label}><input maxLength={max} type={key==='date'?'date':'text'} value={form[key]} readOnly={!editable} disabled={locked} onChange={e=>setForm(old=>({...old,[key]:e.target.value}))}/></Field>)}
      <Field label="Nominal (Rp)"><input type="number" min="0.01" max="1000000000000" step="0.01" value={form.amount||''} readOnly={!editable} disabled={locked} onChange={e=>setForm(old=>({...old,amount:Number(e.target.value)}))}/></Field>
      <Field label="Banyaknya uang (terbilang)" hint="Kosongkan isian untuk memakai terbilang otomatis."><input maxLength={350} value={form.words} placeholder={receiptWords(form.amount)} readOnly={!editable} disabled={locked} onChange={e=>setForm(old=>({...old,words:e.target.value}))}/></Field>
    </div></Card>
    {preview&&<Modal title="Preview · Kuitansi" wide onClose={()=>setPreview(false)}><div className="preview-toolbar"><span>Kuitansi · A4 lanskap</span>
      <ReceiptWordButton disabled={!valid} prepare={async()=>{
        const {captureReceiptArtwork,createReceiptDocx,receiptWordFilename}=await import('./receipt-docx');
        if(!artwork.current)throw new Error('Buka kembali preview kuitansi untuk menyiapkan Word.');
        const image=await captureReceiptArtwork(artwork.current);
        return {filename:receiptWordFilename(v,t),bytes:createReceiptDocx(image)};
      }}/>
      <Button disabled={!valid} onClick={()=>window.print()}><Printer size={15}/> Cetak / Simpan PDF</Button>
    </div><ReceiptDocument form={form} artworkRef={artwork}/></Modal>}
  </div>;
}
