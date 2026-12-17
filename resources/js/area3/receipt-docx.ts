import {barpWordFilename} from './barp-file';
import type {Spk,Term} from './domain';
import {receiptEvidenceTitles} from './receipt-content';
import {wordImagePackage,wordImageParagraph,type WordImage} from './word-images';
import {paragraph} from './word-ooxml';

export function receiptWordFilename(spk:Spk,term:Term,evidence=false) {
  return barpWordFilename(spk,term).replace(/^BARP/,evidence?'Eviden-Mandor':'Kuitansi');
}

export function createReceiptDocx(artwork:WordImage) {
  const body=wordImageParagraph(artwork,1,16838-2*907,176*36000,'Kuitansi pembayaran');
  return wordImagePackage(body,[artwork],true);
}

export async function captureReceiptArtwork(svg:SVGSVGElement):Promise<WordImage> {
  const source=new XMLSerializer().serializeToString(svg);
  const url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml;charset=utf-8'}));
  try{
    const image=new Image();
    image.src=url;
    await image.decode();
    const canvas=document.createElement('canvas');
    canvas.width=image.naturalWidth*2;
    canvas.height=image.naturalHeight*2;
    const context=canvas.getContext('2d');
    if(!context)throw new Error('Desain kuitansi belum dapat dirender.');
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const png=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!png)throw new Error('Desain kuitansi belum dapat disiapkan untuk Word.');
    return {bytes:new Uint8Array(await png.arrayBuffer()),extension:'png',width:canvas.width,height:canvas.height};
  }finally{URL.revokeObjectURL(url);}
}

export function createReceiptEvidenceDocx(images:readonly [WordImage,WordImage]) {
  const body=receiptEvidenceTitles.map((title,i)=>paragraph([{text:title,bold:true}],{
    align:'center',size:28,after:260,keep:true,pageBreakBefore:i>0,
  })+wordImageParagraph(images[i],i+1,11906-2*907,225*36000)).join('');
  return wordImagePackage(body,[...images]);
}
