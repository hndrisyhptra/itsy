import {receiptEvidenceImageUrl} from './receipt-content';

export function ReceiptEvidencePage({title,id}:{title:string;id:string}) {
  return <article className="document receipt-evidence-document"><h2>{title}</h2>
    <img key={id} src={receiptEvidenceImageUrl(id)} alt={title}/>
  </article>;
}
