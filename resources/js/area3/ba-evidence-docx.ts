import {
  baEvidenceApproval,baEvidenceClosing,baEvidenceDecisions,baEvidenceFindings,baEvidenceLetterText,baEvidenceTitle,
  evidenceAttachmentTitle,type BaEvidenceForm,
} from './ba-evidence-content';
import {ooxmlZip} from './ooxml-zip';
import {officeRel,paragraph,relns,table,tableRow,wns,xmlHeader} from './word-ooxml';

const pageWidth=11906,pageHeight=16838,sideMargin=907,verticalMargin=964;
const contentWidth=pageWidth-2*sideMargin;
const drawingRel='http://schemas.openxmlformats.org/drawingml/2006';
const wordDrawing=drawingRel+'/wordprocessingDrawing';

interface EvidenceWordImage {
  bytes:Uint8Array;
  extension:'png'|'jpeg';
  width:number;
  height:number;
}

export function baEvidenceWordFilename(project:string,attachment=false) {
  const safeProject=project.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').trim().slice(0,120).replace(/[. ]+$/g,'');
  return `${attachment?'Lampiran-BA-Eviden':'BA-Eviden'}_${safeProject||'Dokumen'}.docx`;
}

function evidenceWordPackage(body:string,images:EvidenceWordImage[]=[]){
  const parts:Record<string,string|Uint8Array>={};
  const imageTypes=new Set<EvidenceWordImage['extension']>();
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
    'word/document.xml':xmlHeader+`<w:document xmlns:w="${wns}" xmlns:r="${officeRel}" xmlns:wp="${wordDrawing}"><w:body>${body}<w:sectPr><w:pgSz w:w="${pageWidth}" w:h="${pageHeight}" w:orient="portrait"/><w:pgMar w:top="${verticalMargin}" w:right="${sideMargin}" w:bottom="${verticalMargin}" w:left="${sideMargin}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    'word/_rels/document.xml.rels':xmlHeader+`<Relationships xmlns="${relns}"><Relationship Id="rIdStyles" Type="${officeRel}/styles" Target="styles.xml"/>${imageRels}</Relationships>`,
    'word/styles.xml':xmlHeader+`<w:styles xmlns:w="${wns}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`,
    ...parts,
  });
}

export function createBaEvidenceDocx(form:BaEvidenceForm){
  const {opening,when}=baEvidenceLetterText(form);
  const {waspang,mandor,deployment}=form.signatures;
  const widths=[contentWidth/2,contentWidth/2];
  const signature=(signer:typeof waspang)=>paragraph([{text:signer.title,bold:true}],{align:'center',after:0,keep:true})
    +paragraph('',{blankHeight:975,after:0,keep:true})
    +paragraph([{text:signer.name,bold:true,underline:true}],{align:'center',after:0});
  const topSignatures=table([tableRow([
    {paragraphs:paragraph('',{after:65,keep:true})+signature(waspang),valign:'top'},
    {paragraphs:paragraph(when,{align:'center',after:65,keep:true})+signature(mandor),valign:'top'},
  ],widths)],widths,false);
  const decision=baEvidenceDecisions.map(text=>({text,bold:true,strike:!!form.decision&&form.decision!==text}));

  return evidenceWordPackage(
    paragraph([{text:baEvidenceTitle,bold:true}],{align:'center',size:23,bottomBorder:true,after:300,keep:true})
    +paragraph(`Nama Proyek\t: ${form.project}`,{tabs:[1360],after:250,keep:true})
    +paragraph(opening,{after:250})
    +paragraph(baEvidenceFindings,{after:200,keep:true})
    +paragraph([decision[0],{text:' / ',bold:true},decision[1]],{align:'center',after:300})
    +paragraph(baEvidenceClosing,{after:440})+topSignatures
    +paragraph([{text:baEvidenceApproval,bold:true}],{align:'center',before:510,after:0,keep:true})+signature(deployment),
  );
}

export function createBaEvidenceAttachmentDocx(project:string,images:EvidenceWordImage[]){
  const maxHeight=(images.length>1?115:210)*36000;
  const drawings=images.map((image,i)=>{
    const id=i+1;
    const ratio=Math.min(9525,contentWidth*635/image.width,maxHeight/image.height);
    const cx=Math.max(1,Math.round(image.width*ratio)),cy=Math.max(1,Math.round(image.height*ratio));
    const name=`Eviden ${id}`;
    return `<w:p><w:pPr><w:keepLines/><w:spacing w:after="180"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${name}"/><a:graphic xmlns:a="${drawingRel}/main"><a:graphicData uri="${drawingRel}/picture"><pic:pic xmlns:pic="${drawingRel}/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdEvidence${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  });
  return evidenceWordPackage(paragraph(evidenceAttachmentTitle(project),{align:'center',size:23,after:180,keep:true})+drawings.join(''),images);
}

export async function loadBaEvidenceWordImages(sources:{url:string;name:string}[]) {
  const images:EvidenceWordImage[]=[];
  for(const source of sources){
    try{
      const response=await fetch(source.url,{credentials:'same-origin'});
      if(!response.ok)throw new Error();
      const blob=await response.blob();
      if(!['image/png','image/jpeg','image/webp'].includes(blob.type))throw new Error();
      const bitmap=await createImageBitmap(blob);
      try{
        const scale=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
        // Keep screenshots lossless where possible and cap the total size of the Word package.
        if(blob.type==='image/png'&&scale===1&&blob.size<=4*1024*1024){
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
        const encode=(type:string)=>new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,type,0.9));
        const png=blob.type==='image/jpeg'?null:await encode('image/png');
        const image=png&&png.size<=4*1024*1024?png:await encode('image/jpeg');
        if(!image)throw new Error();
        images.push({bytes:new Uint8Array(await image.arrayBuffer()),extension:image.type==='image/png'?'png':'jpeg',width:canvas.width,height:canvas.height});
      }finally{bitmap.close();}
    }catch{
      throw new Error(`Gambar "${source.name}" belum dapat dimuat untuk Word. Buka ulang preview lampiran lalu coba lagi.`);
    }
  }
  return images;
}
