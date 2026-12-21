import {useState} from 'react';
import {Save} from 'lucide-react';
import {recordCommand} from './commands';
import type {EvpSignatory} from './evp-signatory';
import {mutate,persistencePending,waitForPersistence} from './store';
import {Button,Card,Field,Notice,toast} from './ui';

const fields=[['name','Nama EVP',150],['job','Jabatan',150],['nik','NIK',20]] as const;

export function EvpSettings({current}:{current:EvpSignatory}) {
  const [form,setForm]=useState(current),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const values={name:form.name.trim(),job:form.job.trim(),nik:form.nik.trim()};
  const valid=!!values.name&&!!values.job&&/^[0-9]{1,20}$/.test(values.nik);
  const changed=fields.some(([key])=>values[key]!==current[key]);
  async function save(){
    if(busy||persistencePending||!valid||!changed)return;
    setBusy(true);
    setError('');
    try{
      mutate(()=>recordCommand('saveEvpSignatory',[values]));
      await waitForPersistence();
      toast('Penandatangan EVP tersimpan.');
    }catch(e){
      setError(e instanceof Error?e.message:'Penandatangan EVP belum dapat disimpan.');
    }finally{
      setBusy(false);
    }
  }
  return <Card title="Penandatangan EVP" subtitle="Identitas EVP untuk Project Plan dan Form Kasbon di seluruh workspace.">
    {error&&<Notice tone="error">{error}</Notice>}
    <div className="form-grid">{fields.map(([key,label,maxLength])=><Field key={key} label={label}>
      <input required maxLength={maxLength} inputMode={key==='nik'?'numeric':undefined} value={form[key]}
        disabled={busy||persistencePending} onChange={event=>setForm({...form,[key]:event.target.value})}/>
    </Field>)}</div>
    <Button primary disabled={busy||persistencePending||!valid||!changed}
      confirm="Simpan identitas EVP untuk seluruh workspace?" onClick={()=>void save()}>
      <Save size={14}/> {busy?'Menyimpan…':'Simpan Penandatangan EVP'}
    </Button>
  </Card>;
}
