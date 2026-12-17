import {useRef,useState} from 'react';
import {Download} from 'lucide-react';
import {BARP_DOCX_MIME} from './barp-file';
import {Button,download,toast} from './ui';

export function ReceiptWordButton({disabled=false,confirm,prepare}:{
  disabled?:boolean;
  confirm?:string;
  prepare:()=>Promise<{filename:string;bytes:Uint8Array<ArrayBuffer>}>;
}) {
  const running=useRef(false),[busy,setBusy]=useState(false);
  async function save() {
    if(disabled||running.current)return;
    running.current=true;setBusy(true);
    try{
      const {filename,bytes}=await prepare();
      download(filename,new Blob([bytes],{type:BARP_DOCX_MIME}));
    }catch(e){toast(e instanceof Error?e.message:'File Word belum berhasil dibuat.',true);}
    finally{running.current=false;setBusy(false);}
  }
  return <Button primary disabled={disabled||busy} aria-busy={busy} confirm={confirm} onClick={()=>void save()}>
    <Download size={15}/> {busy?'Menyiapkan Word…':'Unduh Word (.docx)'}
  </Button>;
}
