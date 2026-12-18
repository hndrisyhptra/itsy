import {useState} from 'react';
import {Eye,Save} from 'lucide-react';
import {recordCommand} from './commands';
import type {State,Term} from './domain';
import {ifCanEdit,ifDate,type IfProjectForm,type ifProjectLines} from './if-project-content';
import {emptyIfDetail,ifDetailFields,ifDetailLabels,ifDetailMoney,ifDetailValues,type IfDetailDraft,type IfDetailKind,type IfDetailRowEdit} from './if-project-detail-content';
import {IfProjectDetailDocument} from './if-project-detail-document';
import {IfProjectPreviewToolbar} from './if-project-preview-toolbar';
import {mutate,persistencePending,waitForPersistence} from './store';
import {Button,Card,Field,Modal,Notice,PageTitle,Table,toast} from './ui';

const pertanggunganFields=['area','projectId'] as const;
const commonFields=['project','place','date','approverName','approverTitle','makerName','makerTitle'] as const;
type RowField=Exclude<keyof IfDetailRowEdit,'index'>;

export function IfProjectDetail({s,t,rekap,report,witel,kind}:{s:State;t:Term;rekap:IfProjectForm;report:ReturnType<typeof ifProjectLines>;witel:string;kind:IfDetailKind}) {
  const saved=t.ifProjectDetails?.[kind];
  const [draft,setDraft]=useState<IfDetailDraft>(()=>saved?.kasbonId===rekap.kasbonId?saved:emptyIfDetail(kind,rekap.kasbonId));
  const [preview,setPreview]=useState(false),[saving,setSaving]=useState(false),[error,setError]=useState('');
  const data=ifDetailValues(rekap,report,witel,draft),label=ifDetailLabels[kind],nota=kind==='perincian-nota';
  const editable=ifCanEdit(s),locked=saving||persistencePending;
  const ready=!!data.fields.project.trim()&&!!ifDate(data.fields.date)&&(nota||!!data.fields.projectId.trim());
  const fields=nota?commonFields:[...commonFields.slice(0,1),...pertanggunganFields,...commonFields.slice(1)];
  function changeRow(index:number,key:RowField,value:string){
    setDraft(old=>{
      const prior=old.rows.find(row=>row.index===index)??{index};
      return {...old,rows:[...old.rows.filter(row=>row.index!==index),{...prior,[key]:value}].sort((a,b)=>a.index-b.index)};
    });
  }
  async function save(){
    if(locked||!ready||!editable)return;
    setSaving(true);setError('');
    try{
      mutate(()=>recordCommand('saveIfProjectDetail',[t.id,draft]));
      await waitForPersistence();toast(label+' tersimpan.');
    }catch(e){setError(e instanceof Error?e.message:String(e));}
    finally{setSaving(false);}
  }
  return <div className="stack">
    <PageTitle title={label} back={'/if-project/'+t.id}>
      <Button onClick={()=>setPreview(true)}><Eye size={15}/> Preview</Button>
      {editable&&<Button primary disabled={locked||!ready} confirm={`Simpan draf ${label}?`} onClick={()=>void save()}><Save size={15}/> Simpan Draf</Button>}
    </PageTitle>
    {error&&<Notice tone="error">{error}</Notice>}
    <Card title="Identitas dan Penandatangan" subtitle="Nilai awal mengikuti Rekap Pertanggungan tersimpan. Koreksi disimpan khusus untuk dokumen ini.">
      <div className="form-grid">{fields.map(key=><Field key={key} label={ifDetailFields[key]}>
        <input type={key==='date'?'date':'text'} maxLength={300} value={data.fields[key]} disabled={locked} readOnly={!editable}
          onChange={e=>setDraft(old=>({...old,fields:{...old.fields,[key]:e.target.value}}))}/>
      </Field>)}</div>
    </Card>
    <Card title="Rincian" subtitle="DPP, PPh, dan Jumlah mengikuti angka pada Rekap Pertanggungan.">
      {!report.knownTax&&<Notice>PPh tidak tercatat pada kasbon sumber.</Notice>}
      <Table headers={['No.',...(nota?['Tanggal','Uraian']:[]),'Keterangan','DPP','PPh','Jumlah']}>
        {data.lines.map((row,i)=><tr key={i}><td>{i+1}</td>{nota&&<>
          <td><input type="date" aria-label={`Tanggal baris ${i+1}`} value={row.dateValue} readOnly={!editable} disabled={locked} onChange={e=>changeRow(i,'date',e.target.value)}/></td>
          <td><input aria-label={`Uraian baris ${i+1}`} value={row.category} maxLength={150} readOnly={!editable} disabled={locked} onChange={e=>changeRow(i,'category',e.target.value)}/></td>
        </>}
          <td><textarea aria-label={`Keterangan baris ${i+1}`} value={row.description} maxLength={450} readOnly={!editable} disabled={locked} onChange={e=>changeRow(i,'description',e.target.value)}/></td>
          <td className="numeric">{ifDetailMoney(row.gross)}</td><td className="numeric">{report.knownTax?ifDetailMoney(row.pph):'–'}</td><td className="numeric">{ifDetailMoney(row.net)}</td>
        </tr>)}
      </Table>
      {editable&&(Object.keys(draft.fields).length>0||draft.rows.length>0)&&<div className="actions">
        <Button disabled={locked} confirm="Kembalikan isian dokumen ke data Rekap Pertanggungan tersimpan?" onClick={()=>setDraft(emptyIfDetail(kind,rekap.kasbonId))}>Gunakan Data Rekap</Button>
      </div>}
    </Card>
    {preview&&<Modal title={'Preview · '+label} wide onClose={()=>setPreview(false)}>
      <IfProjectPreviewToolbar label={label} ready={ready} term={t} document={{kind,data}}/>
      <IfProjectDetailDocument kind={kind} data={data}/>
    </Modal>}
  </div>;
}
