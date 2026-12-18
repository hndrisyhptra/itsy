import {useId,useLayoutEffect,useRef,type RefObject} from 'react';
import {receiptAmount,receiptApprovalLabel,receiptPlaceDate,receiptWrittenAmount,type ReceiptForm} from './receipt-content';

export const receiptArtworkWidth=1620,receiptArtworkHeight=764;

function receiptLines(value:string,limit:number) {
  const lines:string[]=[];
  let line='';
  for(const word of value.trim().split(/\s+/u)){
    if(line&&line.length+word.length+1>limit){
      lines.push(line);line='';
    }
    line=line?line+' '+word:word;
  }
  lines.push(line);
  return lines;
}

export function fitReceiptArtwork(svg:SVGSVGElement|null) {
  for(const text of svg?.querySelectorAll<SVGTextElement>('text[data-fit]')??[]){
    text.removeAttribute('textLength');
    const width=Number(text.dataset.fit);
    if(text.getComputedTextLength()>width)text.setAttribute('textLength',String(width));
  }
}

export function ReceiptDocument({form,artworkRef}:{form:ReceiptForm;artworkRef?:RefObject<SVGSVGElement|null>}) {
  const localRef=useRef<SVGSVGElement>(null),ref=artworkRef??localRef;
  const id=useId();
  const framePattern=`${id}-receipt-frame-pattern`,sidePattern=`${id}-receipt-side-pattern`,wordsPattern=`${id}-receipt-words-pattern`;
  useLayoutEffect(()=>fitReceiptArtwork(ref.current),[form,ref]);
  const words=receiptLines(receiptWrittenAmount(form),72),purpose=receiptLines(form.purpose,form.purpose.length>200?115:83);
  const wordsStep=Math.min(29,110/Math.max(1,words.length));
  const wordsHeight=Math.max(56,words.length*wordsStep+8);
  const jobY=295+wordsHeight;
  const jobStep=Math.min(29,Math.floor((463-jobY)/Math.max(1,purpose.length-1)));
  return <article className="document receipt-document">
    <svg ref={ref} className="receipt-artwork" xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${receiptArtworkWidth} ${receiptArtworkHeight}`}
      width={receiptArtworkWidth} height={receiptArtworkHeight} role="img" aria-label="Kuitansi pembayaran">
      <defs>
        <pattern id={framePattern} width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#e4e4e4"/><path d="M0 0l8 8m-8 0l8-8" stroke="#555" strokeWidth="1.5"/>
        </pattern>
        <pattern id={sidePattern} width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.4" fill="#777"/><circle cx="6" cy="6" r="1.4" fill="#777"/>
        </pattern>
        <pattern id={wordsPattern} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="1.5" cy="1.5" r="1" fill="#777"/><circle cx="4.5" cy="4.5" r="1" fill="#777"/>
        </pattern>
      </defs>
      <rect width="1620" height="764" fill="#fff"/>
      <rect x="4" y="4" width="1612" height="754" fill={`url(#${framePattern})`} stroke="#111" strokeWidth="3"/>
      <rect x="11" y="11" width="1598" height="740" fill="none" stroke="#111" strokeWidth="2"/>
      <rect x="24" y="21" width="1572" height="722" fill="#fff" stroke="#111" strokeWidth="4"/>
      <g stroke="#111" fill="none">
        <rect x="40" y="32" width="182" height="706" strokeWidth="2"/>
        <rect x="44" y="36" width="174" height="698" strokeWidth="2"/>
        <rect x="234" y="32" width="1350" height="95" strokeWidth="4"/>
        <rect x="234" y="137" width="1350" height="600" strokeWidth="4"/>
        <rect x="250" y="150" width="531" height="42" strokeWidth="2"/>
        <rect x="1221" y="551" width="160" height="120" strokeWidth="2"/>
        <path d="M250 643H972M250 722H972" strokeWidth="4"/>
        <path d="M641 662H936L897 709H600Z" strokeWidth="2"/>
      </g>
      <rect x="65" y="37" width="130" height="696" fill={`url(#${sidePattern})`}/>
      <rect x="34" y="199" width="182" height="310" fill="#fff" stroke="#db6c24" strokeWidth="1.5"/>
      <g fill="#111" fontFamily="Tahoma, Arial, sans-serif">
        <g textAnchor="middle">
          <text transform="translate(60 354) rotate(-90)" fontSize="19">{receiptApprovalLabel}</text>
          <g className="receipt-approval-signer" fontSize="14">
            <text transform="translate(161 354) rotate(-90)" textDecoration="underline" data-fit="285" lengthAdjust="spacingAndGlyphs">{form.approver}</text>
            <text transform="translate(180 354) rotate(-90)" data-fit="285" lengthAdjust="spacingAndGlyphs">{form.approverTitle}</text>
          </g>
          <text x="909" y="95" fontFamily="Georgia, Times New Roman, serif" fontWeight="700" fontSize="43">kuitansi</text>
        </g>
        <g fontSize="25" fontWeight="700" fontStyle="italic">
          <text x="256" y="184">Nomor :</text>
          <text x="256" y="237">Sudah terima dari</text>
          <text x="256" y="289">Banyaknya uang</text>
          <text x="256" y={jobY}>Untuk pembayaran</text>
          <text x="256" y="695">Terbilang Rp.</text>
        </g>
        <g fontSize="25" fontWeight="700">
          <text x="601" y="237">:</text><text x="601" y="289">:</text><text x="601" y={jobY}>:</text>
          <text x="373" y="184" data-fit="393" lengthAdjust="spacingAndGlyphs">{form.number}</text>
          <text x="644" y="237" data-fit="880" lengthAdjust="spacingAndGlyphs">{form.payer.toUpperCase()}</text>
        </g>
        <rect x="640" y="262" width="885" height={wordsHeight} fill={`url(#${wordsPattern})`} stroke="#111" strokeWidth="2"/>
        {words.map((line,i)=><text key={i} x="647" y={262+wordsStep*(i+1)-3} fontSize={Math.min(24,wordsStep-3)} fontStyle="italic" fontWeight="700" data-fit="867" lengthAdjust="spacingAndGlyphs">{line}</text>)}
        {purpose.map((line,i)=><text key={i} x="644" y={jobY+jobStep*i} fontSize={Math.min(23,jobStep-2)} fontWeight="700" data-fit="880" lengthAdjust="spacingAndGlyphs">{line}</text>)}
        <text x="768" y="694" fontSize="27" fontWeight="700" textAnchor="middle" data-fit="273" lengthAdjust="spacingAndGlyphs">{receiptAmount(form.amount)}</text>
        <text x="1221" y="497" fontSize="24" data-fit="346" lengthAdjust="spacingAndGlyphs">{receiptPlaceDate(form)}</text>
        <text x="1301" y="627" fontSize="20" textAnchor="middle">Materai</text>
        <text x="1221" y="701" fontSize="24" data-fit="346" lengthAdjust="spacingAndGlyphs">{form.mandor}</text>
      </g>
    </svg>
  </article>;
}
