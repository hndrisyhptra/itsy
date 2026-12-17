import {useMemo,useRef,useState} from 'react';
import {ArrowRight,Download,Eye,Printer,RefreshCw,Save,Trash2} from 'lucide-react';
import type {Deal,Project,Spk,State,Term} from './domain';
import {operational} from './domain';
import {barmFields,barmResultFields,barmResultKeys,barmResultRow,barmSource,bappmSource,barmValues,blankReturn,canUseBarm,emptyBarm,materialSigners,syncBarmVolumes,visibleBarmRows,type BarmAdjustment,type BarmDraft,type BarmField,type BarmReturn,type MaterialDocumentKind,type MaterialSigner,type MaterialSignerSlot} from './barm-content';
import {BappmDocument} from './bappm-document';
import {BarmDocument,BarmMaterialRows,BarmStageHeader} from './barm-document';
import {recordCommand} from './commands';
import {mutate,persistencePending,refreshState,waitForPersistence} from './store';
import {Badge,Button,Card,download,Empty,Field,Link,Modal,navigate,Notice,PageTitle,Table,toast} from './ui';

const PAGE_SIZE=20;

export function MaterialReconciliation({s,id,kind='barm'}:{s:State;id?:string;kind?:MaterialDocumentKind}) {
  const label=kind.toUpperCase();
  if(id){
    const t=s.terms.find(term=>term.id===id),v=t&&s.spks.find(spk=>spk.id===t.spkId);
    const d=v&&s.deals.find(deal=>deal.id===v.dealId),p=d&&s.projects.find(project=>project.id===d.projectId);
    if(!t||!v||!d||!p||!canUseBarm(p,d,v,t))return <><PageTitle title={label} back={'/'+kind}/><Empty title={`Sumber ${label} tidak tersedia`} description="Pilih BA RP dari PP, BA KH, dan SPK yang Sah."/></>;
    return <BarmEditor s={s} p={p} d={d} v={v} t={t} kind={kind}/>;
  }
  return <BarmList s={s} kind={kind}/>;
}

function MaterialTabs({bappm=false}:{bappm?:boolean}) {
  return <nav className="view-tabs" aria-label="Dokumen material">
    <Link to="/barm" className={!bappm?'active':''}>BARM</Link><Link to="/bappm" className={bappm?'active':''}>BAPPM</Link>
  </nav>;
}

function BarmList({s,kind}:{s:State;kind:MaterialDocumentKind}) {
  const label=kind.toUpperCase();
  const [query,setQuery]=useState(''),[page,setPage]=useState(1);
  const available=useMemo(()=>{
    const spks=new Map(s.spks.map(v=>[v.id,v])),deals=new Map(s.deals.map(d=>[d.id,d])),projects=new Map(s.projects.map(p=>[p.id,p]));
    return s.terms.flatMap(t=>{
      const v=spks.get(t.spkId),d=v&&deals.get(v.dealId),p=d&&projects.get(d.projectId);
      return v&&d&&p&&canUseBarm(p,d,v,t)?[{t,v,d,p}]:[];
    });
  },[s]);
  const q=query.trim().toLowerCase(),rows=available.filter(({p,v,d})=>[p.no,p.name,p.projectCode,v.no,d.mandor].some(value=>value.toLowerCase().includes(q)));
  const pages=Math.max(1,Math.ceil(rows.length/PAGE_SIZE)),current=Math.min(page,pages);
  return <><PageTitle title="BARM & BAPPM" description={`Pilih BA RP untuk membuat ${label}.`}/><MaterialTabs bappm={kind==='bappm'}/>
    <Card className="no-padding"><div className="filters"><input aria-label={`Cari BA RP untuk ${label}`} placeholder="Cari PP, SPK, proyek atau Mandor…" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}/></div>
      {rows.length?<Table headers={['Proyek / PP / SPK','Mandor','Pembayaran',`Status ${label}`,'Aksi']}>{rows.slice((current-1)*PAGE_SIZE,current*PAGE_SIZE).map(({p,d,v,t})=><tr key={t.id}>
        <td><b>{p.name}</b><small>{p.no} · {v.no}</small></td><td>{d.mandor}</td><td>{t.number===1&&t.type==='Final'?'Final langsung':`Termin ${t.number} · ${t.type}`}</td><td><Badge>{t[kind]?'Draf tersimpan':'Belum dibuat'}</Badge></td>
        <td><Link className="btn" to={`/${kind}/${t.id}`}>{t[kind]?`Buka ${label}`:operational(s)?`Isi ${label}`:'Lihat rancangan'}</Link></td>
      </tr>)}</Table>:<Empty title="BA RP tidak ditemukan"/>}
      <Pager count={rows.length} page={current} setPage={setPage}/>
    </Card></>;
}

function Pager({count,page,setPage}:{count:number;page:number;setPage:(n:number)=>void}) {
  const pages=Math.max(1,Math.ceil(count/PAGE_SIZE));
  if(pages===1)return null;
  return <div className="table-foot"><span>Halaman {page} dari {pages}</span><div className="actions">
    <Button disabled={page===1} onClick={()=>setPage(page-1)}>Sebelumnya</Button>
    <Button disabled={page===pages} onClick={()=>setPage(page+1)}>Berikutnya</Button>
  </div></div>;
}

const returnInputs={withdrawn:'Pengambilan WH TA',used:'Pemakaian',remaining:'Sisa'} as const;
const validQuantity=(qty:number)=>Number.isFinite(qty)&&qty>=0&&qty<=1e9&&Math.abs(qty-Math.round(qty*1000)/1000)<1e-9;

const signerFields={waspang:'Waspang Project',mandor:'Ketua Mandor',inventory:'Inventory & Asset Management',head:'Head of PMO'};
const signerSlots:MaterialSignerSlot[]=['waspang','mandor','head'];
const bappmSignerSlots:MaterialSignerSlot[]=['waspang','mandor','inventory','head'];

function BarmEditor({s,p,d,v,t,kind}:{s:State;p:Project;d:Deal;v:Spk;t:Term;kind:MaterialDocumentKind}) {
  const bappm=kind==='bappm',label=kind.toUpperCase(),Preview=bappm?BappmDocument:BarmDocument;
  const [draft,setDraft]=useState<BarmDraft>(()=>t[kind]??(bappm&&t.barm
    ?{...emptyBarm(),noReturns:t.barm.noReturns,returns:t.barm.noReturns?[]:t.barm.returns}:emptyBarm()));
  const savedDraft=useRef(draft);
  const [show,setShow]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [emptyVolume,setEmptyVolume]=useState<string>();
  const [draftChangedOnServer,setDraftChangedOnServer]=useState(false);
  const [materialPage,setMaterialPage]=useState(1),[returnPage,setReturnPage]=useState(1),[selected,setSelected]=useState('');
  const source=useMemo(()=>{
    const current=barmSource(s,p,d,v,t);
    return bappm?bappmSource(current,s,p,t.barm):current;
  },[s,p,d,v,t,bappm]);
  const values=barmValues(source,draft),signers=materialSigners(source,draft);
  const autoSigners=materialSigners(source,{...draft,signatures:undefined});
  const materialRows=visibleBarmRows(source,draft);
  const hiddenIds=new Set((bappm?t.barm:draft)?.excludedRowIds);
  const hiddenRows=bappm?[]:source.materials.filter(row=>hiddenIds.has(row.rowId));
  const materialIndex=new Map(materialRows.map(row=>[row.rowId,row]));
  const returnRows=draft.returns.filter(row=>!hiddenIds.has(row.rowId));
  const chosen=new Set(draft.returns.map(row=>row.rowId));
  const editable=operational(s);
  const staleReturns=!draft.noReturns&&returnRows.some(row=>!materialIndex.get(row.rowId)?.hasMaterial);
  const adjustments=useMemo(()=>new Map(draft.adjustments?.map(row=>[row.rowId,row])),[draft.adjustments]);
  const staleResults=[...adjustments.keys()].some(id=>!materialIndex.has(id)&&!hiddenIds.has(id));
  const invalidResults=[...adjustments.values()].some(row=>barmResultKeys.some(key=>row[key]!==undefined&&!validQuantity(row[key])));
  const invalidReturns=!draft.noReturns&&draft.returns.some(row=>Object.keys(returnInputs).some(key=>{
    const qty=row[key as keyof typeof returnInputs];
    return qty!==null&&!validQuantity(qty);
  }));
  const invalidDraft=draftChangedOnServer||staleResults||staleReturns||invalidResults||invalidReturns;
  const savingWord=useRef(false),[wordBusy,setWordBusy]=useState(false);
  const materialCurrent=Math.min(materialPage,Math.max(1,Math.ceil(materialRows.length/PAGE_SIZE)));
  const returnCurrent=Math.min(returnPage,Math.max(1,Math.ceil(returnRows.length/PAGE_SIZE)));

  function setOverride(field:BarmField,value:string) {
    setDraft(old=>({...old,overrides:{...old.overrides,[field]:value}}));
  }
  function useAutomatic(field:BarmField) {
    setDraft(old=>{
      const overrides={...old.overrides};
      delete overrides[field];
      return {...old,overrides};
    });
  }
  function changeReturn(rowId:string,values:Partial<BarmReturn>) {
    setDraft(old=>({...old,returns:old.returns.map(row=>row.rowId===rowId?{...row,...values}:row)}));
  }
  function addReturn() {
    if(!materialIndex.get(selected)?.hasMaterial||chosen.has(selected))return;
    setDraft(old=>({...old,returns:[...old.returns,{...blankReturn(),rowId:selected}]}));
    setReturnPage(Math.ceil((returnRows.length+1)/PAGE_SIZE));
    setSelected('');
  }
  function setResult<K extends Exclude<keyof BarmAdjustment,'rowId'>>(rowId:string,key:K,value:BarmAdjustment[K]) {
    setDraft(old=>{
      const rows=old.adjustments??[],correction:BarmAdjustment={...(rows.find(row=>row.rowId===rowId)??{rowId})};
      if(value===undefined)delete correction[key];
      else correction[key]=value;
      const remaining=rows.filter(row=>row.rowId!==rowId);
      if(correction.remarks!==undefined||barmResultKeys.some(field=>correction[field]!==undefined))remaining.push(correction);
      return {...old,adjustments:remaining};
    });
  }
  function setSigner(slot:MaterialSignerSlot,field:keyof MaterialSigner,value:string) {
    setDraft(old=>({...old,signatures:{...old.signatures,[slot]:{...old.signatures?.[slot],[field]:value}}}));
  }
  function hideDesignator(id:string) {
    setDraft(old=>({...old,excludedRowIds:[...new Set([...(old.excludedRowIds??[]),id])]}));
    if(selected===id)setSelected('');
  }
  function restoreDesignator(id:string) {
    setDraft(old=>({...old,excludedRowIds:old.excludedRowIds?.filter(rowId=>rowId!==id)}));
  }
  async function syncResult(){
    if(!editable||busy||persistencePending||draftChangedOnServer)return;
    setBusy(true);setError('');
    try{
      const latest=(await refreshState()).terms.find(term=>term.id===t.id);
      if(!latest||latest.status==='Cancel')throw new Error('BA RP sudah tidak tersedia untuk sinkronisasi.');
      if(JSON.stringify(latest[kind])!==JSON.stringify(t[kind])){
        setDraftChangedOnServer(true);
        throw new Error(`Draf ${label} sudah diperbarui di server. Buka kembali dokumen untuk memakai draf terbaru.`);
      }
      if(bappm&&!latest.barm)throw new Error('Simpan BA RM terlebih dahulu untuk termin ini.');
      setDraft(bappm?old=>({...old,adjustments:[]}):syncBarmVolumes);
      setEmptyVolume(undefined);
      setMaterialPage(1);
      toast(bappm?'Pemakaian Material mengikuti Hasil Rekonsiliasi BA RM. Klik Simpan Draf untuk menyimpan perubahan.':'Designator dan volume aktual mengikuti Lampiran BARP termin ini. Klik Simpan Draf untuk menyimpan perubahan.');
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setBusy(false);}
  }
  async function saveWord() {
    if(savingWord.current||invalidDraft)return;
    savingWord.current=true;setWordBusy(true);
    try{
      const {BARM_DOCX_MIME,barmWordFilename,createBarmDocx}=await import('./barm-docx');
      download(barmWordFilename(v,t,kind),new Blob([createBarmDocx(source,draft,kind)],{type:BARM_DOCX_MIME}));
    }catch(e){toast(e instanceof Error?e.message:`Word ${label} belum berhasil dibuat.`,true);}
    finally{savingWord.current=false;setWordBusy(false);}
  }
  const bappmRoute='/bappm/'+t.id;
  const needsBarmSave=!t.barm||draft!==savedDraft.current;
  async function save(continueToBappm=false) {
    if(!editable||busy||persistencePending||invalidDraft)return;
    if(continueToBappm&&!needsBarmSave){
      navigate(bappmRoute);
      return;
    }
    setBusy(true);setError('');
    try{
      const overrides={...draft.overrides};
      if(!overrides.date)delete overrides.date;
      if(!overrides.place?.trim())delete overrides.place;
      const next:BarmDraft={...draft,overrides,returns:draft.noReturns?[]:draft.returns};
      if(bappm)next.adjustments=next.adjustments?.filter(row=>materialIndex.has(row.rowId));
      else if(next.excludedRowIds){
        const available=new Set(source.materials.map(row=>row.rowId));
        next.excludedRowIds=next.excludedRowIds.filter(id=>available.has(id));
      }
      mutate(state=>{
        const target=state.terms.find(term=>term.id===t.id);
        if(!target)throw new Error('BA RP tidak ditemukan.');
        target[kind]=next;
        recordCommand(bappm?'saveBappm':'saveBarm',[t.id,next]);
      });
      await waitForPersistence();
      savedDraft.current=next;
      setDraft(next);
      toast(`Draf ${label} tersimpan.`);
      if(continueToBappm)navigate(bappmRoute);
    }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}
  }
  function fields(names:BarmField[]) {
    return <div className="form-grid">{names.map(field=><div className="barm-input" key={field}>
      <Field label={barmFields[field]}><input type={field==='date'?'date':'text'} readOnly={!editable} disabled={busy} maxLength={field==='place'?150:300} value={values[field]} onChange={e=>setOverride(field,e.target.value)}/></Field>
      {editable&&Object.hasOwn(draft.overrides,field)&&<Button disabled={busy} onClick={()=>useAutomatic(field)}>Isi otomatis</Button>}
    </div>)}</div>;
  }
  return <div className="stack"><PageTitle title={bappm?'Berita Acara Pemakaian dan Pengembalian Barang Material':'Berita Acara Rekonsiliasi Material'} back={'/'+kind} description={`${p.no} · ${v.no} · ${source.stage}`}>
    <Link className="btn" to={'/ba-rp/'+t.id}>Buka BA RP</Link><Button onClick={()=>setShow(true)}><Eye size={15}/> Preview {label}</Button>
    {editable&&<Button primary confirm={`Simpan draf ${label} untuk BA RP ini?`} disabled={busy||persistencePending||invalidDraft} onClick={()=>void save()}><Save size={15}/> Simpan Draf</Button>}
    {editable&&!bappm&&<Button
      confirm={needsBarmSave?'Simpan draf BARM sebelum melanjutkan ke BAPPM untuk BA RP ini?':undefined}
      disabled={busy||persistencePending||invalidDraft}
      onClick={()=>void save(true)}>{t.bappm?'Lanjutkan BAPPM':'Lanjut Buat BAPPM'} <ArrowRight size={15}/></Button>}
  </PageTitle>
    {error&&<Notice tone="error">{error}</Notice>}
    <Card title={`Header ${label}`}>{fields(['project','jobType','mandor'])}</Card>
    {!bappm&&<Card title="1. Obyek Rekonsiliasi">{fields(['work','location','remarks'])}</Card>}
    <Card title={bappm?'Pemakaian Material':'2. Hasil Rekonsiliasi'} subtitle={editable?(bappm?'Data mengikuti Hasil Rekonsiliasi BA RM yang disimpan untuk termin ini.':'Designator dan volume awal mengikuti kolom VOL termin ini pada Lampiran BARP. Kosongkan isian untuk memakai nilai aktual.'):'Volume rekonsiliasi untuk tahap yang dipilih.'}>
      {editable&&<div className="actions"><Button disabled={busy||persistencePending||draftChangedOnServer||(bappm&&!t.barm)} confirm={bappm?'Ganti koreksi tabel Pemakaian Material dengan Hasil Rekonsiliasi BA RM yang tersimpan?':'Ganti koreksi volume poin 2 dengan nilai dari BA RP terbaru?'} onClick={()=>void syncResult()}><RefreshCw size={15}/> {bappm?'Sinkronkan dari BA RM':'Sinkronkan dari BA RP'}</Button></div>}
      {bappm&&!t.barm&&<Notice>Simpan BA RM untuk termin ini sebelum menyinkronkan Pemakaian Material.</Notice>}
      {!materialRows.length&&<Notice>{source.materials.length||t.barm?.excludedRowIds?.length?'Semua designator disembunyikan.':'Belum ada designator pada sumber pembayaran ini.'}</Notice>}
      {invalidResults&&<Notice tone="error">Volume hasil rekonsiliasi harus nonnegatif dengan maksimal tiga angka desimal.</Notice>}
      {staleResults&&<Notice tone="warning">Ada koreksi untuk designator yang sudah tidak tersedia. {editable&&<Button disabled={busy} confirm="Hapus koreksi untuk designator yang sudah tidak tersedia?" onClick={()=>setDraft(old=>({...old,adjustments:old.adjustments?.filter(row=>materialIndex.has(row.rowId))}))}>Hapus koreksi tersebut</Button>}</Notice>}
      <div className="table-scroll"><table className="barm-form-table"><BarmStageHeader stage={source.stage} actions={editable&&!bappm}/>
        {editable?<tbody>{materialRows.slice((materialCurrent-1)*PAGE_SIZE,materialCurrent*PAGE_SIZE).map((row,i)=>{
          const correction=adjustments.get(row.rowId),number=(materialCurrent-1)*PAGE_SIZE+i+1;
          return <tr key={row.rowId}><td>{number}</td><td>{row.code}</td><td>{row.unit}</td>
            {barmResultKeys.map(key=>{
              const cell=`${row.rowId}:${key}`;
              return <td key={key}><input type="number" min={0} max={1e9} step="0.001"
                className="barm-return-volume" value={emptyVolume===cell?'':(correction?.[key]??row[key]??'')} disabled={busy}
                aria-label={`${barmResultFields[key]} hasil rekonsiliasi baris ${number}`} placeholder={row[key]===null?'–':undefined}
                onBlur={()=>setEmptyVolume(undefined)} onChange={e=>{
                  const cleared=e.target.value==='';
                  setEmptyVolume(cleared?cell:undefined);
                  setResult(row.rowId,key,cleared?undefined:e.target.valueAsNumber);
                }}/></td>;
            })}
            <td><input type="text" maxLength={300} value={correction?.remarks??''} disabled={busy}
              aria-label={`Keterangan hasil rekonsiliasi baris ${number}`} placeholder={row.remarks}
              onChange={e=>setResult(row.rowId,'remarks',e.target.value||undefined)}/></td>
            {!bappm&&<td><Button danger aria-label={`Hapus designator ${row.code} baris ${number}`} disabled={busy||persistencePending} confirm={`Sembunyikan ${row.code} dari BA RM dan BAPPM?`} onClick={()=>hideDesignator(row.rowId)}><Trash2 size={15}/> Hapus</Button></td>}</tr>;
        })}</tbody>:<BarmMaterialRows offset={(materialCurrent-1)*PAGE_SIZE} materials={materialRows.slice((materialCurrent-1)*PAGE_SIZE,materialCurrent*PAGE_SIZE).map(row=>barmResultRow(row,adjustments.get(row.rowId)))}/>}
      </table></div>
      <Pager count={materialRows.length} page={materialCurrent} setPage={setMaterialPage}/>
      {editable&&hiddenRows.length>0&&<details><summary>Designator disembunyikan ({hiddenRows.length})</summary><ul>
        {hiddenRows.map(row=><li key={row.rowId}>{row.code} <Button disabled={busy||persistencePending} onClick={()=>restoreDesignator(row.rowId)}>Pulihkan</Button></li>)}
      </ul></details>}
    </Card>
    <Card title={bappm?'Pengembalian Material':'3. Total Material yang Dibuatkan Berita Acara Pengembalian'} subtitle={bappm?'Kolom Pengembalian di dokumen mengambil nilai Sisa per designator.':undefined}>
      <label className="barm-return-check"><input type="checkbox" checked={draft.noReturns} disabled={!editable||busy} onChange={e=>setDraft(old=>({...old,noReturns:e.target.checked}))}/> Tidak ada pengembalian material</label>
      {!draft.noReturns&&editable&&<div className="barm-add-return">
        <Field label="Designator Material"><select value={selected} disabled={busy} onChange={e=>setSelected(e.target.value)}>
          <option value="">{bappm?'Pilih designator dari Pemakaian Material':'Pilih designator dari poin 2'}</option>{materialRows.filter(row=>row.hasMaterial).map(row=><option value={row.rowId} key={row.rowId} disabled={chosen.has(row.rowId)}>{row.code} · {row.unit}</option>)}
        </select></Field><Button disabled={!selected||busy||chosen.has(selected)} onClick={addReturn}>Tambah Material</Button>
      </div>}
      {staleReturns&&<Notice tone="error">Hapus designator pengembalian yang sudah tidak ada pada Lampiran BA RP.</Notice>}
      {invalidReturns&&<Notice tone="error">Volume pengembalian harus nonnegatif dengan maksimal tiga angka desimal.</Notice>}
      <Table headers={['No','Designator Material','Satuan',...Object.values(returnInputs),'ID RFC',...(editable?['Aksi']:[])]}>
        {!draft.noReturns&&returnRows.length?returnRows.slice((returnCurrent-1)*PAGE_SIZE,returnCurrent*PAGE_SIZE).map((row,i)=>{
          const material=materialIndex.get(row.rowId),number=(returnCurrent-1)*PAGE_SIZE+i+1;
          return <tr key={row.rowId}><td>{number}</td><td>{material?.code??'Designator tidak tersedia'}</td><td>{material?.unit}</td>
            {(Object.keys(returnInputs) as (keyof typeof returnInputs)[]).map(key=><td key={key}><input type="number" min={0} max={1e9} step="0.001" className="barm-return-volume" aria-label={`${returnInputs[key]} baris ${number}`} value={row[key]??''} readOnly={!editable} disabled={busy} onChange={e=>changeReturn(row.rowId,{[key]:e.target.value===''?null:e.target.valueAsNumber})}/></td>)}
            <td><input maxLength={100} aria-label={`ID RFC baris ${number}`} value={row.rfc} readOnly={!editable} disabled={busy} onChange={e=>changeReturn(row.rowId,{rfc:e.target.value})}/></td>
            {editable&&<td><Button aria-label={`Hapus baris ${number}`} disabled={busy} onClick={()=>setDraft(old=>({...old,returns:old.returns.filter(r=>r.rowId!==row.rowId)}))}><Trash2 size={15}/></Button></td>}</tr>;
        }):<tr>{Array.from({length:editable?8:7},(_,i)=><td key={i}></td>)}</tr>}
      </Table>
      {!draft.noReturns&&<Pager count={returnRows.length} page={returnCurrent} setPage={setReturnPage}/>}
    </Card>
    <Card title="Tempat dan Tanggal">{fields(['place','date'])}</Card>
    <Card title="Tanda Tangan" subtitle="Kosongkan koreksi untuk memakai identitas otomatis.">
      <div className="form-grid">{(bappm?bappmSignerSlots:signerSlots).map(slot=><fieldset className="barm-signer-fields" key={slot}><legend>{signerFields[slot]}</legend>
        {([['name','Nama',150],['title','Jabatan',150],...(slot==='head'?[['nik','NIK',40] as const]:[])] as const).map(([field,fieldLabel,max])=>
          <Field key={field} label={fieldLabel}><input type="text" maxLength={max} disabled={busy} readOnly={!editable}
            aria-label={`${fieldLabel} ${signerFields[slot]}`}
            value={editable?(draft.signatures?.[slot]?.[field]??''):signers[slot][field]}
            placeholder={field==='nik'?(signers[slot].nik||''):autoSigners[slot][field]}
            onChange={e=>setSigner(slot,field,e.target.value)}/></Field>)}
      </fieldset>)}</div>
      {bappm&&!signers.inventory.name&&<Notice>Isi nama petugas Inventory & Asset Management jika penandatangan belum terisi otomatis.</Notice>}
      {!signers.head.name&&<Notice>Nama Head of PMO belum tersedia dari sumber BA RP atau PP. Isi nama penandatangan pada formulir.</Notice>}
      {signers.head.name&&!signers.head.nik&&<Notice>NIK Head of PMO belum tersedia untuk penandatangan ini.</Notice>}
    </Card>
    {show&&<Modal wide title={`Preview · ${label}`} onClose={()=>setShow(false)}>
      <div className="preview-toolbar"><span>{label} · A4 portrait</span>
        <div className="actions">
          <Button primary confirm={`Unduh Word ${label} sesuai isi preview?`} disabled={invalidDraft||wordBusy} aria-busy={wordBusy} onClick={()=>void saveWord()}><Download size={15}/> {wordBusy?'Menyiapkan Word…':'Unduh Word (.docx)'}</Button>
          <Button confirm={`Cetak ${label} sesuai isi preview?`} disabled={invalidDraft} onClick={()=>window.print()}><Printer size={15}/> Cetak / Simpan PDF</Button>
        </div></div>
      <Preview source={source} draft={draft}/>
    </Modal>}
  </div>;
}
