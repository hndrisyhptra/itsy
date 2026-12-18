import {ifDate,ifSignerSlots,type IfProjectForm,type ifProjectLines} from './if-project-content';
import {ifDetailMoney,type IfDetailKind,type ifDetailValues} from './if-project-detail-content';
import {ifDetailLayouts,ifMainColumnNumbers,ifMainColumns,ifMainWidths,ifRecapColumns,ifRecapMoneyCells,ifRecapSignatures,ifRecapTitle,ifRecapWidths} from './if-project-layout';
import {ooxmlZip} from './ooxml-zip';
import {officeRel,paragraph,relns,table,tableRow,wns,xmlHeader} from './word-ooxml';

const pageWidth=16838,margin=700,contentWidth=pageWidth-2*margin;
const compact={vertical:40,horizontal:50};
type Cell=Parameters<typeof tableRow>[0][number];

function gridWidths(proportions:number[],width=contentWidth) {
  const total=proportions.reduce((sum,part)=>sum+part,0);
  let end=0,previous=0;
  return proportions.map(part=>{
    end+=part;
    const next=Math.round(width*end/total), size=next-previous;
    previous=next;
    return size;
  });
}

const bold=(text:string,options:Parameters<typeof paragraph>[1]={})=>paragraph([{text,bold:true}],{after:0,...options});
const headingRow=(labels:string[],widths:number[],fill?:string)=>tableRow(labels.map(text=>({text,fill})),widths,true,18);
const right=(text:string):Cell=>({text,align:'right'});
const labelLine=(label:string,value:string,tab:number)=>bold(`${label}\t: ${value}`,{tabs:[tab]});

function signature(caption:string,name:string,title:string,align:'left'|'center',space:number):Cell {
  return {valign:'bottom',paragraphs:bold(caption,{align,keep:true})
    +paragraph('',{blankHeight:space,after:0,keep:true})
    +paragraph([{text:name,bold:true,underline:true}],{align,after:0,keep:true})
    +bold(title,{align})};
}

function pack(body:string) {
  return ooxmlZip({
    '[Content_Types].xml':xmlHeader+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
    '_rels/.rels':xmlHeader+`<Relationships xmlns="${relns}"><Relationship Id="rId1" Type="${officeRel}/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels':xmlHeader+`<Relationships xmlns="${relns}"><Relationship Id="rId1" Type="${officeRel}/styles" Target="styles.xml"/></Relationships>`,
    'word/document.xml':xmlHeader+`<w:document xmlns:w="${wns}"><w:body>${body}<w:sectPr><w:pgSz w:w="${pageWidth}" w:h="11906" w:orient="landscape"/><w:pgMar w:top="600" w:right="${margin}" w:bottom="600" w:left="${margin}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`,
    'word/styles.xml':xmlHeader+`<w:styles xmlns:w="${wns}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>`,
  });
}

export function ifProjectWordFilename(kind:'rekap'|IfDetailKind,projectId:string,stage:string) {
  const prefix={rekap:'Rekap-Pertanggungan-IF-Project',pertanggungan:'Pertanggungan-IF-Project','perincian-nota':'Perincian-Nota'}[kind];
  const suffix=projectId.trim().replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').slice(0,90);
  return `${prefix}_${suffix||'Proyek'}_${stage}.docx`;
}

export function createIfProjectDocx(form:IfProjectForm,data:ReturnType<typeof ifProjectLines>) {
  const gray='CCCCCC',main=gridWidths(ifMainWidths), split=gridWidths([36,64]);
  const recap=gridWidths(ifRecapWidths,split[1]);
  const money=ifRecapMoneyCells(data.gross,data.tax,data.net,true).map(right);
  const total=(span:number,widths:number[])=>tableRow(
    [{text:'JUMLAH',span,fill:gray,bold:true},...money.map(cell=>({...cell,fill:gray,bold:true}))],widths,false,18);
  const header=bold('PT. TELKOM AKSES\nFINANCE AREA III',{keep:true})
    +bold(ifRecapTitle,{align:'center',size:30,before:145,after:180,keep:true})
    +labelLine('Unit Kerja',form.unit,2200)+labelLine('Cost Center',form.costCenter,2200)+labelLine('Nama Project',form.project,2200)
    +paragraph('',{blankHeight:120,after:0,keep:true});
  const mainTable=table([
    headingRow(ifMainColumns,main,gray),headingRow(ifMainColumnNumbers,main,gray),
    ...data.lines.map((line,i)=>tableRow([
      ...[String(i+1),line.date,line.number].map(text=>({text})),{text:line.description,align:'left'},
      {text:line.projectId},{text:line.account},...ifRecapMoneyCells(line.gross,line.pph,line.net).map(right),
    ],main,false,20)),total(6,main),
  ],main,true,compact);
  const recapTable=table([
    headingRow(ifRecapColumns,recap,gray),
    tableRow([{text:'1'},{text:data.projectId},{text:data.account},...money],recap,false,18),total(3,recap),
  ],recap,true,compact);
  const after=table([tableRow([
    {valign:'top',paragraphs:labelLine('No. Dokumen',form.number,2400)
      +labelLine('Berkas diterima tanggal',ifDate(form.received),2400)
      +labelLine('Berkas lengkap tanggal',ifDate(form.completed),2400)},
    {valign:'top',paragraphs:bold('REKAP:',{keep:true})+recapTable+paragraph('',{blankHeight:40,after:0})},
  ],split)],split,false,{vertical:0,horizontal:0});
  const captions=ifRecapSignatures(form);
  const cells=ifSignerSlots.map((slot,i)=>signature(captions[i],form.signers[slot].name,form.signers[slot].title,'center',650));
  const thirds=gridWidths([1,1,1]);
  const signatures=table([tableRow(cells.slice(0,3),thirds),tableRow(cells.slice(3),thirds)],thirds,false,{vertical:160,horizontal:90});
  const idWidth=[2800];
  const docId=table([tableRow([{text:'DOC ID : '+form.docId,align:'left',bold:true}],idWidth,false,22)],idWidth,true);
  return pack(header+mainTable+after+paragraph('',{blankHeight:145,after:0,keep:true})+signatures
    +paragraph('',{blankHeight:110,after:0,keep:true})+docId);
}

export function createIfProjectDetailDocx(kind:IfDetailKind,data:ReturnType<typeof ifDetailValues>) {
  const nota=kind==='perincian-nota',layout=ifDetailLayouts[kind],f=data.fields;
  const align=nota?'left':'center',widths=gridWidths(layout.widths),fill=nota?'E0E1EA':undefined;
  const amount=(value:number,rupiah=false)=>right((rupiah?'Rp ':'')+ifDetailMoney(value));
  const tax=(value:number)=>data.knownTax?amount(value,!nota):right('–');
  const title=bold(layout.title,{align,size:28,before:420,after:70,keep:true})
    +(nota?'':bold(f.area,{align,keep:true}))
    +bold('PEKERJAAN : '+f.project,{align,keep:true})
    +(nota?'':bold('ID PROJECT : '+f.projectId,{align,keep:true}));
  const summary=[amount(data.gross,!nota),tax(data.tax),amount(data.net,!nota)];
  const amounts=table([
    headingRow(layout.columns,widths,fill),
    ...data.lines.map((line,i)=>tableRow([
      {text:String(i+1)},...(nota?[{text:ifDate(line.dateValue)},{text:line.category}]:[]),
      {text:line.description,align:'left'},amount(line.gross,!nota),tax(line.pph),amount(line.net,true),
    ],widths,false,22)),
    tableRow([{text:'TOTAL',span:nota?4:2,bold:true,fill},...summary.map(cell=>({...cell,bold:true,fill}))],widths,false,22),
  ],widths,true);
  const words=nota?'':paragraph([{text:`Terbilang : (${data.words})`,italic:true}],{before:170,after:0});
  const date=[f.place,ifDate(f.date)].filter(Boolean).join(', ');
  const halves=gridWidths([1,1]);
  const signers=table([tableRow([
    signature('Menyetujui,',f.approverName,f.approverTitle,'left',950),
    signature([date,'Pembuat Rincian'].filter(Boolean).join('\n'),f.makerName,f.makerTitle,'center',950),
  ],halves)],halves,false);
  return pack(title+paragraph('',{blankHeight:240,after:0,keep:true})+amounts+words
    +paragraph('',{blankHeight:460,after:0,keep:true})+signers);
}
