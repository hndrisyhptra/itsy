import {
  baEvidenceApproval,baEvidenceClosing,baEvidenceDecisions,baEvidenceFindings,baEvidenceLetterText,baEvidenceTitle,
  evidenceAttachmentTitle,type BaEvidenceForm,
} from './ba-evidence-content';
import {loadWordImages,wordImagePackage,wordImageParagraph,type WordImage} from './word-images';
import {paragraph,table,tableRow} from './word-ooxml';

const contentWidth=11906-2*907;

export const loadBaEvidenceWordImages=loadWordImages;

export function baEvidenceWordFilename(project:string,attachment=false) {
  const safeProject=project.replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').trim().slice(0,120).replace(/[. ]+$/g,'');
  return `${attachment?'Lampiran-BA-Eviden':'BA-Eviden'}_${safeProject||'Dokumen'}.docx`;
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

  return wordImagePackage(
    paragraph([{text:baEvidenceTitle,bold:true}],{align:'center',size:23,bottomBorder:true,after:300,keep:true})
    +paragraph(`Nama Proyek\t: ${form.project}`,{tabs:[1360],after:250,keep:true})
    +paragraph(opening,{after:250})
    +paragraph(baEvidenceFindings,{after:200,keep:true})
    +paragraph([decision[0],{text:' / ',bold:true},decision[1]],{align:'center',after:300})
    +paragraph(baEvidenceClosing,{after:440})+topSignatures
    +paragraph([{text:baEvidenceApproval,bold:true}],{align:'center',before:510,after:0,keep:true})+signature(deployment),
  );
}

export function createBaEvidenceAttachmentDocx(project:string,images:WordImage[]){
  const maxHeight=(images.length>1?115:210)*36000;
  const drawings=images.map((image,i)=>wordImageParagraph(image,i+1,contentWidth,maxHeight));
  return wordImagePackage(paragraph(evidenceAttachmentTitle(project),{align:'center',size:23,after:180,keep:true})+drawings.join(''),images);
}
