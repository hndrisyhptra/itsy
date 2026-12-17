import {bappmDocumentData,bappmGridWidths,bappmResultHeaders,bappmTitle} from './bappm-content';
import {
  barmClosing,barmDocumentData,barmGridHeaders,barmGridWidths,barmObjectHeaders,barmObjectWidths,barmResultFields,barmResultKeys,
  barmResultValues,barmReturnHeaders,barmReturnNote,barmSections,barmTitle,materialSigners,barmVolumeText,type BarmDraft,type BarmSource,type MaterialDocumentKind,type MaterialSignerSlot,
} from './barm-content';
import {BARP_DOCX_MIME,barpWordFilename} from './barp-file';
import type {Spk,Term} from './domain';
import {ooxmlZip} from './ooxml-zip';
import {officeRel,paragraph,relns,table,tableRow,wns,xmlHeader} from './word-ooxml';

export const BARM_DOCX_MIME=BARP_DOCX_MIME;
export const barmWordFilename=(spk:Spk,term:Term,kind:MaterialDocumentKind='barm')=>barpWordFilename(spk,term).replace(/^BARP/,kind.toUpperCase());

const pageWidth=11906, margin=794, contentWidth=pageWidth-2*margin;
const widthInTwips=(percent:number[],total:number)=>{
  const widths=percent.map(value=>Math.floor(total*value/100));
  widths[widths.length-1]+=total-widths.reduce((sum,width)=>sum+width,0);
  return widths;
};
const fill='FFAD26',cellMargins={vertical:25,horizontal:45};
const gridWidths=widthInTwips(barmGridWidths,contentWidth);
const objectWidths=widthInTwips(barmObjectWidths,Math.floor(contentWidth*0.58));
const signatureWidths=widthInTwips([50,50],contentWidth);
const bappmSignatureWidths=widthInTwips([33.33,33.34,33.33],contentWidth);
const bappmWidths=widthInTwips(bappmGridWidths,contentWidth);

function formattedGrid(stage:string,headers:string[],rows:string[][],widths=gridWidths) {
  return table([
    tableRow([...barmGridHeaders.map(text=>({text,merge:'restart' as const,fill})),{text:stage.toUpperCase(),span:headers.length,fill}],widths,true,18),
    tableRow([...barmGridHeaders.map(()=>({merge:'continue' as const,fill})),...headers.map(text=>({text,fill}))],widths,true,18),
    ...(rows.length?rows:[Array<string>(widths.length).fill('')]).map(row=>tableRow(row.map((text,i)=>({text,align:i===1?'left':'center'})),widths,false,18)),
  ],widths,true,cellMargins);
}

export function createBarmDocx(source:BarmSource,draft:BarmDraft,kind:MaterialDocumentKind='barm') {
  const bappm=kind==='bappm';
  const bappmData=bappm?bappmDocumentData(source,draft):null;
  const data=bappmData??barmDocumentData(source,draft), {project,jobType,mandor,work,location,remarks}=data.values;
  const heading=(index:number)=>paragraph(`${index+1}. ${barmSections[index]}`,{before:130,after:35,keep:true});
  const resultRows=data.results.map((row,i)=>[String(i+1),row.code,row.unit,...barmResultValues(row),row.remarks]);
  const returnRows=data.returns.map((row,i)=>[String(i+1),row.code,row.unit,barmVolumeText(row.withdrawn),barmVolumeText(row.used),barmVolumeText(row.remaining),row.rfc]);
  const title=paragraph([{text:bappm?bappmTitle:barmTitle,bold:true,underline:!bappm}],{align:'center',size:23,after:bappm?420:140,keep:true});
  const header=[['Nama Proyek',project],['Jenis Pekerjaan',jobType],['Nama',mandor]].map(([label,value],i)=>
    paragraph([{text:`${label}\t: ${value}`,bold:true}],{tabs:[1640],after:i===2?190:0,keep:true})).join('');
  const object=table([
    tableRow(barmObjectHeaders.map(text=>({text,fill})),objectWidths,true,18),
    tableRow(['1',work,location,remarks].map(text=>({text,bold:true})),objectWidths,false,18),
  ],objectWidths,true,cellMargins);
  const centered=(text:string,bold=false,keep=true,before=0,underline=false)=>
    paragraph([{text,bold,underline}],{align:'center',keep,before,after:0});
  const signatureGap=paragraph('',{blankHeight:780,after:0,keep:true});
  const signerData=materialSigners(source,draft);
  const topSlots:MaterialSignerSlot[]=bappm?['waspang','mandor','inventory']:['waspang','mandor'];
  const dated=bappm?'inventory':'mandor',topWidths=bappm?bappmSignatureWidths:signatureWidths;
  const tail=(slot:MaterialSignerSlot)=>{
    const {name,nik}=signerData[slot];
    return centered(name,true,!!nik,0,!bappm)+(nik?centered('NIK: '+nik,false,false):'');
  };
  const top=bappm?[
    tableRow(topSlots.map(slot=>({paragraphs:centered(slot===dated?data.dateLine:'',false,true,330)})),topWidths),
    tableRow(topSlots.map(slot=>({paragraphs:centered(signerData[slot].title,true)})),topWidths),
    tableRow(topSlots.map(()=>({paragraphs:signatureGap})),topWidths),
    tableRow(topSlots.map(slot=>({paragraphs:tail(slot)})),topWidths),
  ]:[tableRow(topSlots.map(slot=>({
    paragraphs:centered(slot===dated?data.dateLine:'',false,true,240)+centered(signerData[slot].title,true)
      +signatureGap+tail(slot),
  })),topWidths)];
  const signatures=table(top,topWidths,false)
    +centered('Mengetahui / Menyetujui\n'+signerData.head.title,true,true,bappm?360:200)+signatureGap+tail('head');
  const bappmBody=bappmData?formattedGrid(source.stage,bappmResultHeaders,bappmData.rows,bappmWidths)
    +paragraph(barmReturnNote,{before:35,after:180}):'';
  const body=title+header+paragraph(data.opening,{after:bappm?260:100})+(bappm?bappmBody:
    heading(0)+paragraph(data.scopeText,{after:40,keep:true})+object+paragraph(data.scopeClosing,{before:55,after:75})
    +heading(1)+paragraph(data.resultText,{after:35,keep:true})
    +formattedGrid(source.stage,barmResultKeys.map(key=>barmResultFields[key]).concat('Keterangan'),resultRows)
    +paragraph(barmReturnNote,{before:30,after:95})
    +heading(2)+paragraph(data.returnText,{after:35,keep:true})
    +formattedGrid(source.stage,barmReturnHeaders,returnRows)+paragraph(barmClosing,{before:65}))+signatures;

  return ooxmlZip({
    '[Content_Types].xml':xmlHeader+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
    '_rels/.rels':xmlHeader+`<Relationships xmlns="${relns}"><Relationship Id="rId1" Type="${officeRel}/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels':xmlHeader+`<Relationships xmlns="${relns}"><Relationship Id="rId1" Type="${officeRel}/styles" Target="styles.xml"/></Relationships>`,
    'word/document.xml':xmlHeader+`<w:document xmlns:w="${wns}"><w:body>${body}<w:sectPr><w:pgSz w:w="${pageWidth}" w:h="16838" w:orient="portrait"/><w:pgMar w:top="850" w:right="${margin}" w:bottom="850" w:left="${margin}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    'word/styles.xml':xmlHeader+`<w:styles xmlns:w="${wns}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`,
  });
}
