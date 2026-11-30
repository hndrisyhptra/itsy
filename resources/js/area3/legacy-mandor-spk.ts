import type {Project,Deal,Spk} from './domain';
/** Mirrors server eligibility. Scope, identity, version and downstream checks remain authoritative on save. */
export function legacyMandorSpk(p:Project,d:Deal,v?:Spk){
 return p.contractBundle?.version!==1&&p.status==='Sah'&&d.status==='Sah'&&d.projectId===p.id&&!p.headApprovalReopen&&(!v||v.status==='Draft'&&v.dealId===d.id);
}
