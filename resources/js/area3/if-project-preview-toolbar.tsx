import {useRef,useState} from 'react';
import {Download,Printer} from 'lucide-react';
import {BARP_DOCX_MIME} from './barp-file';
import type {Term} from './domain';
import type {IfProjectForm,ifProjectLines} from './if-project-content';
import type {IfDetailKind,ifDetailValues} from './if-project-detail-content';
import {isSinglePayment} from './payment-labels';
import {Button,download,toast} from './ui';

type PreviewDocument=
  | {kind:'rekap';form:IfProjectForm;data:ReturnType<typeof ifProjectLines>}
  | {kind:IfDetailKind;data:ReturnType<typeof ifDetailValues>};

export function IfProjectPreviewToolbar({label,ready,term,document:preview}:{
  label:string;ready:boolean;term:Pick<Term,'number'|'type'>;document:PreviewDocument;
}) {
  const active=useRef(false);
  const [busy,setBusy]=useState(false);
  async function downloadWord(){
    if(!ready||active.current)return;
    active.current=true;
    setBusy(true);
    try{
      const word=await import('./if-project-docx');
      const bytes=preview.kind==='rekap'
        ?word.createIfProjectDocx(preview.form,preview.data)
        :word.createIfProjectDetailDocx(preview.kind,preview.data);
      const projectId=preview.kind==='rekap'?preview.data.projectId:preview.data.fields.projectId;
      const stage=isSinglePayment(term)?'Final':`Termin-${term.number}`;
      download(word.ifProjectWordFilename(preview.kind,projectId,stage),new Blob([bytes],{type:BARP_DOCX_MIME}));
    }catch{
      toast('File Word belum dapat diunduh. Coba lagi.',true);
    }finally{
      active.current=false;
      setBusy(false);
    }
  }
  return <div className="preview-toolbar if-project-preview-toolbar">
    <span>{label} · A4 lanskap</span>
    <div className="actions">
      <Button disabled={!ready||busy} aria-busy={busy} onClick={()=>void downloadWord()}>
        <Download size={15}/> {busy?'Menyiapkan Word…':'Unduh Word (.docx)'}
      </Button>
      <Button disabled={!ready} onClick={()=>window.print()}><Printer size={15}/> Cetak / Simpan PDF</Button>
    </div>
  </div>;
}
