import {receiptEvidenceImageUrl} from './receipt-content';

export function ReceiptEvidencePage({title,id,onImageError}:{title:string;id:string;onImageError?:()=>void}) {
  return <article className="document receipt-evidence-document"><h2>{title}</h2>
    <img key={id} src={receiptEvidenceImageUrl(id)} alt={title} onError={onImageError}/>
  </article>;
}
