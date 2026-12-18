import {kasbonTerbilang} from './kasbon-content';
import type {IfProjectForm,ifProjectLines} from './if-project-content';

export const ifDetailLabels={pertanggungan:'Pertanggungan IF Project','perincian-nota':'Perincian Nota'} as const;
export type IfDetailKind=keyof typeof ifDetailLabels;
export const ifDetailFields={
  project:'Pekerjaan',area:'Area / Witel',projectId:'ID Project',place:'Tempat',date:'Tanggal dokumen',
  approverName:'Nama yang menyetujui',approverTitle:'Jabatan yang menyetujui',makerName:'Nama pembuat rincian',makerTitle:'Jabatan pembuat rincian',
};
type Fields=Record<keyof typeof ifDetailFields,string>;
export type IfDetailRowEdit={index:number;description?:string;category?:string;date?:string};
export interface IfDetailDraft {
  kind:IfDetailKind;
  kasbonId:string;
  fields:Partial<Fields>;
  rows:IfDetailRowEdit[];
}
export const emptyIfDetail=(kind:IfDetailKind,kasbonId:string):IfDetailDraft=>({kind,kasbonId,fields:{},rows:[]});

export function ifDetailValues(rekap:IfProjectForm,data:ReturnType<typeof ifProjectLines>,witel:string,draft:IfDetailDraft) {
  const rows=new Map(draft.rows.map(row=>[row.index,row]));
  return {
    fields:{
      project:rekap.project,area:'AREA WITEL '+witel.trim().replace(/^witel\s+/i,'').toUpperCase(),projectId:data.projectId,
      place:rekap.place,date:rekap.date,
      approverName:rekap.signers.pm.name,approverTitle:rekap.signers.pm.title,
      makerName:rekap.signers.maker.name,makerTitle:rekap.signers.maker.title,
      ...draft.fields,
    },
    lines:data.lines.map((line,index)=>{
      const edit=rows.get(index);
      return {...line,description:edit?.description??line.description,category:edit?.category??line.category,dateValue:edit?.date??line.dateValue};
    }),
    gross:data.gross,tax:data.tax,net:data.net,knownTax:data.knownTax,
    words:kasbonTerbilang(data.net/100),
  };
}

const detailCurrency=new Intl.NumberFormat('id-ID',{maximumFractionDigits:2});
export const ifDetailMoney=(cents:number)=>detailCurrency.format(cents/100);
