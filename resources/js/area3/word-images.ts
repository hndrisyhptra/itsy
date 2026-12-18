import {ooxmlZip} from './ooxml-zip';
import {officeRel,relns,wns,xmlHeader} from './word-ooxml';

const sideMargin=907,verticalMargin=964;
const drawingRel='http://schemas.openxmlformats.org/drawingml/2006';
const wordDrawing=drawingRel+'/wordprocessingDrawing';

export interface WordImage {
  bytes:Uint8Array;
  extension:'png'|'jpeg';
  width:number;
  height:number;
}

export function wordImagePackage(body:string,images:WordImage[]=[],landscape=false){
  const width=landscape?16838:11906,height=landscape?11906:16838;
  const parts:Record<string,string|Uint8Array>={};
  const imageTypes=new Set<WordImage['extension']>();
  const imageRels=images.map((image,i)=>{
    const target=`media/eviden-${i+1}.${image.extension}`;
    imageTypes.add(image.extension);
    parts['word/'+target]=image.bytes;
    return `<Relationship Id="rIdEvidence${i+1}" Type="${officeRel}/image" Target="${target}"/>`;
  }).join('');
  const imageDefaults=[...imageTypes].map(ext=>`<Default Extension="${ext}" ContentType="image/${ext}"/>`).join('');
  return ooxmlZip({
    '[Content_Types].xml':xmlHeader+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${imageDefaults}<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
    '_rels/.rels':xmlHeader+`<Relationships xmlns="${relns}"><Relationship Id="rId1" Type="${officeRel}/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/document.xml':xmlHeader+`<w:document xmlns:w="${wns}" xmlns:r="${officeRel}" xmlns:wp="${wordDrawing}"><w:body>${body}<w:sectPr><w:pgSz w:w="${width}" w:h="${height}" w:orient="${landscape?'landscape':'portrait'}"/><w:pgMar w:top="${verticalMargin}" w:right="${sideMargin}" w:bottom="${verticalMargin}" w:left="${sideMargin}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    'word/_rels/document.xml.rels':xmlHeader+`<Relationships xmlns="${relns}"><Relationship Id="rIdStyles" Type="${officeRel}/styles" Target="styles.xml"/>${imageRels}</Relationships>`,
    'word/styles.xml':xmlHeader+`<w:styles xmlns:w="${wns}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`,
    ...parts,
  });
}

export function wordImageParagraph(image:WordImage,id:number,width:number,maxHeight:number,name=`Eviden ${id}`) {
  const ratio=Math.min(9525,width*635/image.width,maxHeight/image.height);
  const cx=Math.max(1,Math.round(image.width*ratio)),cy=Math.max(1,Math.round(image.height*ratio));
  return `<w:p><w:pPr><w:keepLines/><w:spacing w:after="180"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${name}"/><a:graphic xmlns:a="${drawingRel}/main"><a:graphicData uri="${drawingRel}/picture"><pic:pic xmlns:pic="${drawingRel}/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdEvidence${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
}

export async function loadWordImages(sources:{url:string;name:string}[],{maxSide=2400,maxBytes=4*1024*1024}={},signal?:AbortSignal) {
  const images:WordImage[]=[];
  for(const source of sources){
    try{
      const timeout=AbortSignal.timeout(20000);
      const response=await fetch(source.url,{credentials:'same-origin',cache:'no-store',signal:signal?AbortSignal.any([signal,timeout]):timeout});
      if(!response.ok)throw new Error();
      const blob=await response.blob();
      if(!['image/png','image/jpeg','image/webp'].includes(blob.type))throw new Error();
      const bitmap=await createImageBitmap(blob);
      try{
        const scale=Math.min(1,maxSide/Math.max(bitmap.width,bitmap.height));
        // Keep screenshots lossless where possible and cap the total size of the Word package.
        if(blob.type==='image/png'&&scale===1&&blob.size<=maxBytes){
          images.push({bytes:new Uint8Array(await blob.arrayBuffer()),extension:'png',width:bitmap.width,height:bitmap.height});
          continue;
        }
        const canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(bitmap.width*scale));
        canvas.height=Math.max(1,Math.round(bitmap.height*scale));
        const context=canvas.getContext('2d');
        if(!context)throw new Error();
        context.fillStyle='#fff';
        context.fillRect(0,0,canvas.width,canvas.height);
        context.drawImage(bitmap,0,0,canvas.width,canvas.height);
        const encode=(type:string,quality=0.9)=>new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,type,quality));
        const png=blob.type==='image/jpeg'?null:await encode('image/png');
        let image=png&&png.size<=maxBytes?png:await encode('image/jpeg');
        if(image&&image.size>maxBytes)image=await encode('image/jpeg',0.68);
        if(!image||image.size>maxBytes)throw new Error();
        images.push({bytes:new Uint8Array(await image.arrayBuffer()),extension:image.type==='image/png'?'png':'jpeg',width:canvas.width,height:canvas.height});
      }finally{bitmap.close();}
    }catch{
      throw new Error(`Gambar "${source.name}" belum dapat dimuat untuk Word. Buka ulang preview lampiran lalu coba lagi.`);
    }
  }
  return images;
}
