import {today,type Deal,type Project,type Spk,type State,type Term} from './domain';
import {bakhDocumentDate} from './bakh-content';
import {historicalBarp} from './barp-content';
import {projectSigningPlace} from './document-place';

export type BaEvidenceDecision='DITERIMA'|'DITOLAK';
type EvidenceSignerSlot='waspang'|'mandor'|'deployment';
export interface BaEvidenceForm {
  project:string;
  place:string;
  date:string;
  decision:BaEvidenceDecision|'';
  signatures:Record<EvidenceSignerSlot,{name:string;title:string}>;
}
export const evidenceSignerLabels={waspang:'Waspang Project',mandor:'Ketua Mandor',deployment:'SO Project Deployment'};
export const evidenceSignerSlots=['waspang','mandor','deployment'] as const;

const isDeploymentOfficer=(title?:string)=>/\bSO\b.*\bPROJECT\s+DEPLOYMENT\b/i.test(title??'');

export function baEvidenceDefaults(s:State,p:Project,d:Deal,v:Spk,t:Term):BaEvidenceForm {
  const barp=t.barp??historicalBarp(d,v);
  const candidates=s.users.filter(u=>u.active&&u.branches?.includes(p.branch)
    &&(!u.workUnits||u.workUnits.includes(p.unit))&&isDeploymentOfficer(u.jabatan));
  const officer=isDeploymentOfficer(barp.deployment?.job)?{name:barp.deployment!.name,title:barp.deployment!.job}
    :candidates.length===1?{name:candidates[0].name,title:candidates[0].jabatan}:undefined;
  return {
    project:barp.job?.trim()||p.name,place:projectSigningPlace(p),date:bakhDocumentDate(barp.date)?barp.date:today(),decision:'',
    signatures:{
      waspang:{name:barp.waspang,title:'WASPANG PROJECT'},
      mandor:{name:barp.mandor,title:'KETUA MANDOR'},
      deployment:{name:officer?.name??'',title:officer?.title??'SO PROJECT DEPLOYMENT AREA JAWA BALI'},
    },
  };
}

export function completeBaEvidence(form:BaEvidenceForm|undefined):boolean {
  return !!form&&!!form.project.trim()&&!!form.place.trim()&&!!bakhDocumentDate(form.date)
    &&['DITERIMA','DITOLAK'].includes(form.decision)
    &&evidenceSignerSlots.every(slot=>!!form.signatures[slot]?.name.trim()&&!!form.signatures[slot]?.title.trim());
}

export const evidenceAttachmentTitle=(project:string)=>'Lampiran BA Kelengkapan Eviden Pekerjaan '+project;

export const baEvidenceTitle='BERITA ACARA\nKELENGKAPAN EVIDEN MANDOR';
export const baEvidenceFindings='Berdasarkan hasil pemeriksaan yang telah dilakukan, disampaikan bahwa seluruh berkas foto asli telah terunggah secara lengkap ke sistem LensaPro, maka eviden pekerjaan dinyatakan:';
export const baEvidenceClosing='Demikian berita acara serah terima kelengkapan eviden mandor ini dibuat dengan keadaan sebenarnya dan untuk digunakan sebagaimana mestinya.';
export const baEvidenceDecisions=['DITERIMA','DITOLAK'] as const;
export const baEvidenceApproval='Mengetahui / Menyetujui';

export function baEvidenceLetterText(form:BaEvidenceForm) {
  const date=bakhDocumentDate(form.date);
  const opening=`Pada hari ini ${date?.weekday??'…'} Tanggal ${date?.dayWords??'…'} Bulan ${date?.month??'…'} Tahun ${date?.yearWords??'…'}, telah dilaksanakan pemeriksaan dan serah terima kelengkapan eviden mandor dalam bentuk file (soft copy) untuk kelengkapan berkas upload LensaPro untuk pekerjaan ${form.project}.`;
  return {opening,when:[form.place,date?.full].filter(Boolean).join(' ')};
}
