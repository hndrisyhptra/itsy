import {today,type Deal,type Project,type Spk,type State,type Term} from './domain';
import {bakhDocumentDate} from './bakh-content';
import {historicalBarp} from './barp-content';
import {isSingleFinalBarp} from './barp-labels';
import {paymentSigner} from './barp-signers';
import {projectSigningPlace} from './document-place';
import {isOperation} from './work-unit';
import {termVolumeData} from './term-volume';

export const barmFields = {
  project: 'Nama Proyek', jobType: 'Jenis Pekerjaan', mandor: 'Nama',
  work: 'Pekerjaan', location: 'Lokasi', remarks: 'Keterangan', place:'Tempat penandatanganan', date:'Tanggal penandatanganan',
};
export type BarmField = keyof typeof barmFields;
export interface BarmReturn {
  rowId: string;
  withdrawn: number | null;
  used: number | null;
  remaining: number | null;
  rfc: string;
}
export const barmResultFields = {withdrawn:'Pengambilan WH TA', mandor:'Material Mandor', used:'Realisasi Pemakaian'};
export type BarmResultField = keyof typeof barmResultFields;
export const barmResultKeys = Object.keys(barmResultFields) as BarmResultField[];
export type BarmAdjustment = {rowId:string; remarks?:string} & Partial<Record<BarmResultField,number>>;

export type MaterialDocumentKind='barm'|'bappm';
export interface MaterialSigner {name:string; title:string; nik:string}
export type MaterialSignerSlot='waspang'|'mandor'|'inventory'|'head';
export interface BarmDraft {
  excludedRowIds?: string[];
  signatures?: Partial<Record<MaterialSignerSlot,Partial<MaterialSigner>>>;
  adjustments?: BarmAdjustment[];
  overrides: Partial<Record<BarmField, string>>;
  noReturns: boolean;
  returns: BarmReturn[];
}

export const emptyBarm = (): BarmDraft => ({overrides:{}, noReturns:false, returns:[]});
export const blankReturn = (): BarmReturn => ({rowId:'', withdrawn:null, used:null, remaining:null, rfc:''});
export const barmTitle = 'BERITA ACARA REKONSILIASI MATERIAL';
export const barmQuantity = new Intl.NumberFormat('id-ID', {maximumFractionDigits:3});
export const canUseBarm = (p:Project,d:Deal,v:Spk,t:Term) =>
  p.status==='Sah' && d.status==='Sah' && v.status==='Sah' && t.status!=='Cancel';

export function barmSource(s:State,p:Project,d:Deal,v:Spk,t:Term) {
  const barp=t.barp??historicalBarp(d,v), project=barp.job?.trim()||p.name;
  const root=p.rootId===p.id?p:s.projects.find(x=>x.id===p.rootId);
  const materialBoq=new Set(root?.boq.filter(row=>row.m!=null).map(row=>row.id));
  const materialContracts=new Set(d.rows.filter(row=>row.m).map(row=>row.rowId));
  // Lampiran BA RP uses this same ledger. When both components exist, zero material is a real value.
  const materials=termVolumeData(s,p,d,v,t).rows
    .filter(row=>row.component==='m'||!materialContracts.has(row.rowId))
    .map(row=>({rowId:row.rowId,code:row.code.replace(/^[JM]-/i,''),unit:row.unit,hasMaterial:row.component==='m'||materialBoq.has(row.rowId),
      mandor:row.component==='m'&&row.current>0?row.current:null,withdrawn:row.current,used:row.current,remarks:'Gudang TA'}));
  const ppHeadId=p.approverUserIds?.['Head of PMO'], ppHead=p.signatureUsers?.['Head of PMO'];
  const ppDecision=ppHeadId?p.approvals?.find(a=>a.role==='Head of PMO'&&a.userId===ppHeadId&&a.decision==='Setujui'):undefined;
  const ppSnapshot=ppHeadId&&ppHead?.userId===ppHeadId?ppHead:undefined;
  const termHead=paymentSigner(s,p,t,'Head of PMO');
  const signers=[
    ...(!isOperation(t)?[{userId:barp.headUserId,name:barp.headName,nik:barp.headNik}]:[]),
    termHead,
    {userId:ppHeadId,name:ppDecision?.actorName||ppSnapshot?.name,nik:ppDecision?.actorNik||ppSnapshot?.nik},
  ];
  const signer=signers.find(candidate=>candidate.name?.trim());
  const head=signer?.name?.trim()??'';
  // Complete an older snapshot only from an explicitly matching account identity.
  const headNik=signer?.nik?.trim()||(signer?.userId?signers.find(candidate=>candidate.userId===signer.userId&&candidate.nik?.trim())?.nik?.trim():'')||'';
  const defaults:Record<BarmField,string>={project,jobType:'SWAKELOLA MANDORAN',mandor:barp.mandor,
    work:project,location:barp.location?.trim()||d.location?.trim()||projectSigningPlace(p),remarks:'',
    place:projectSigningPlace(p),date:bakhDocumentDate(barp.date)?barp.date:today()};
  const single=isSingleFinalBarp(t);
  return {defaults,materials, stage:single?'Rekon':`Rekon Tahap-${t.number}`,number:single?null:t.number,
    date:bakhDocumentDate(defaults.date),place:defaults.place,
    waspang:barp.waspang,head,headNik,
    signers:{
      waspang:{name:barp.waspang,title:barmSigners[0],nik:''},
      mandor:{name:barp.mandor,title:barmSigners[1],nik:''},
      head:{name:head,title:barmSigners[2],nik:headNik},
      inventory:{name:'',title:'OFF 3 INVENTORY & ASSET MANAGEMENT',nik:''},
    }};

}

export type BarmSource = ReturnType<typeof barmSource>;

export function materialSigners(source:BarmSource,draft:BarmDraft):Record<MaterialSignerSlot,MaterialSigner> {
  const resolved={...source.signers,mandor:{...source.signers.mandor,name:draft.overrides.mandor??source.signers.mandor.name}};
  for(const slot of ['waspang','mandor','inventory','head'] as const){
    const correction=draft.signatures?.[slot],base=resolved[slot];
    if(!correction)continue;
    const name=correction.name?.trim()||base.name;
    resolved[slot]={name,title:correction.title?.trim()||base.title,
      nik:correction.nik?.trim()||(name===base.name?base.nik:'')};
  }
  return resolved;
}

export function bappmSource(source:BarmSource,s:State,p:Project,barm?:BarmDraft):BarmSource {
  const inventory=s.users.filter(u=>u.active&&u.branches?.includes(p.branch)&&(!u.workUnits||u.workUnits.includes(p.unit))
    &&/\binventory\b/i.test(u.jabatan??'')&&/\basset management\b/i.test(u.jabatan??''));
  const inventorySigner=inventory.length===1?{...source.signers.inventory,name:inventory[0].name,title:inventory[0].jabatan!.trim()}:source.signers.inventory;
  return {...source,defaults:barm?{...barmValues(source,barm),place:source.defaults.place,date:source.defaults.date}:source.defaults,
    materials:barm?barmResults(source,barm):source.materials.filter(row=>row.hasMaterial),
    signers:{...(barm?materialSigners(source,barm):source.signers),inventory:inventorySigner}};
}

export function barmValues(source:BarmSource,draft:BarmDraft):Record<BarmField,string> {
  return {...source.defaults,...draft.overrides,work:draft.overrides.work??draft.overrides.project??source.defaults.work};
}

export const barmObjectHeaders = ['NO','PEKERJAAN','LOKASI','KETERANGAN'];
export const barmObjectWidths = [15,39,21,25];
export const barmGridHeaders = ['No','Designator Material','Satuan'];
export const barmGridWidths = [8,22,12,14.5,14.5,14.5,14.5];
export const barmReturnHeaders = ['Pengambilan WH TA','Pemakaian','Sisa','ID RFC'];
export const barmSections = ['Obyek Rekonsiliasi','Hasil Rekonsiliasi','Total Material yang Dibuatkan Berita Acara Pengembalian'];
export const barmReturnNote = '*) Pengembalian material wajib melampirkan RFC pengembalian material';
export const barmClosing = 'Demikian Berita Acara Rekonsiliasi Material ini dibuat sesuai keadaan yang sebenarnya untuk dipergunakan sebagaimana mestinya.';
export const barmSigners = ['WASPANG PROJECT','KETUA MANDOR','HEAD OF PMO AREA JAWA BALI'];
export const barmVolumeText = (value:number|null) => value===null?'':barmQuantity.format(value);

export function barmResultRow(row:BarmSource['materials'][number],correction?:BarmAdjustment) {
  return {
    ...row,withdrawn:correction?.withdrawn??row.withdrawn,mandor:correction?.mandor??row.mandor,
    used:correction?.used??row.used,remarks:correction?.remarks?.trim()||row.remarks,
  };
}

export function syncBarmVolumes(draft:BarmDraft):BarmDraft {
  return {...draft,adjustments:draft.adjustments?.flatMap(({rowId,remarks})=>remarks?.trim()?[{rowId,remarks}]:[])};
}

export function visibleBarmRows(source:BarmSource,draft:BarmDraft) {
  const excluded=new Set(draft.excludedRowIds);
  return source.materials.filter(row=>!excluded.has(row.rowId));
}

function barmResults(source:BarmSource,draft:BarmDraft) {
  const corrections=new Map(draft.adjustments?.map(row=>[row.rowId,row]));
  return visibleBarmRows(source,draft).map(row=>barmResultRow(row,corrections.get(row.rowId)));
}

export function barmDocumentData(source:BarmSource,draft:BarmDraft) {
  const values=barmValues(source,draft);
  const results=barmResults(source,draft),items=new Map(results.map(row=>[row.rowId,row]));
  const returns=draft.noReturns?[]:draft.returns.flatMap(row=>{
    const item=items.get(row.rowId);
    return item?[{...row,code:item.code,unit:item.unit}]:[];
  });
  const date=bakhDocumentDate(values.date);
  return {
    values,results,returns,dateLine:`${values.place} ${date?.full??''}`.trim(),
    opening:[
      {text:'Pada hari ini '},{text:date?.weekday??'…',bold:true},{text:' Tanggal '},
      {text:date?.dayWords??'…',bold:true},{text:' Bulan '},{text:date?.month??'…',bold:true},
      {text:' Tahun '},{text:date?.yearWords??'…',bold:true},
      {text:', telah dilakukan Rekonsiliasi terhadap pekerjaan '},{text:values.project,bold:true},
      {text:' antara '},{text:'PT. TELKOM AKSES',bold:true},{text:' dengan '},
      {text:values.mandor,bold:true},{text:' selanjutnya disebut '},{text:'MANDOR',bold:true},
      {text:' dengan kesepakatan sebagai berikut:'},
    ],
    scopeText:`Lingkup Rekonsiliasi Material meliputi pekerjaan ${values.work} sesuai dengan spesifikasi di lapangan dengan rincian sebagai berikut:`,
    scopeClosing:`Dengan total Material yang diambil MANDOR ${values.work} meliputi:`,
    resultText:`PT. TELKOM AKSES dan MANDOR sepakat bahwa jumlah Material yang diambil dibandingkan dengan realisasi BOQ hasil Rekonsiliasi${source.number!==null?` Tahap ${source.number}`:''} dengan rincian sebagai berikut:`,
    returnText:`PT. TELKOM AKSES dan MANDOR sepakat bahwa ${draft.noReturns?'tidak ada':returns.length?'ada':'ada/tidak ada'} material yang dikembalikan dengan rincian sebagai berikut:`,
  };
}

export function barmResultValues(row:BarmSource['materials'][number]) {
  return [barmVolumeText(row.withdrawn),row.mandor===null?'–':barmVolumeText(row.mandor),barmVolumeText(row.used)];
}
