import {baEvidenceApproval,baEvidenceClosing,baEvidenceDecisions,baEvidenceFindings,baEvidenceLetterText,baEvidenceTitle,evidenceAttachmentTitle,evidenceSignerSlots,type BaEvidenceForm} from './ba-evidence-content';
import type {WorkEvidence} from './domain';
import {appUrl} from './laravel';

export const baEvidenceFileUrl=(termId:string,fileId:string)=>appUrl('/api/prototype/payments/'+encodeURIComponent(termId)+'/ba-evidence/'+encodeURIComponent(fileId));

export function BaEvidenceDocument({form}:{form:BaEvidenceForm}) {
  const {opening,when}=baEvidenceLetterText(form);
  const [title,subtitle]=baEvidenceTitle.split('\n');
  const decision=(value:typeof baEvidenceDecisions[number])=>form.decision&&form.decision!==value?<s>{value}</s>:value;
  return <article className="document barm-document ba-evidence-document">
    <h2>{title}<br/>{subtitle}</h2>
    <dl><dt>Nama Proyek</dt><dd>: &nbsp; {form.project}</dd></dl>
    <p>{opening}</p>
    <p>{baEvidenceFindings}</p>
    <p className="ba-evidence-decision"><strong>{decision(baEvidenceDecisions[0])} / {decision(baEvidenceDecisions[1])}</strong></p>
    <p>{baEvidenceClosing}</p>
    <div className="barm-letter-signatures ba-evidence-signatures">
      {evidenceSignerSlots.map(slot=><section key={slot} className={slot==='deployment'?'barm-head-signature':undefined}>
        {slot==='mandor'?<p className="barm-sign-date">{when}</p>:slot==='waspang'?<p className="barm-sign-date" aria-hidden="true">&nbsp;</p>:<>{baEvidenceApproval}<br/></>}
        <b>{form.signatures[slot].title}</b><div className="barm-wet-signature"/><strong>{form.signatures[slot].name}</strong>
      </section>)}
    </div>
  </article>;
}

export function BaEvidenceAttachment({project,termId,files,onImageError}:{project:string;termId:string;files:WorkEvidence[];onImageError?:(file:WorkEvidence)=>void}) {
  return <article className="document barm-document ba-evidence-attachment">
    <h2>{evidenceAttachmentTitle(project)}</h2>
    {files.filter(file=>!file.removedAt).map(file=><figure key={file.id}><img src={baEvidenceFileUrl(termId,file.id)} alt={file.name} onError={onImageError&&(()=>onImageError(file))}/></figure>)}
  </article>;
}
