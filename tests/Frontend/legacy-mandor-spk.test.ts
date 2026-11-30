import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from '../../resources/js/area3/seed';
import {legacyMandorSpk} from '../../resources/js/area3/legacy-mandor-spk';

test('legacy Sah project and BA KH allow Draft SPK identity link for both units without mutating signed source',()=>{
 for(const unit of ['Konstruksi','Operation']){
  const s=seed('D'),p=s.projects[0],d=s.deals[0],v=s.spks[0];delete p.contractBundle;p.unit=unit;p.status='Sah';d.status='Sah';v.status='Draft';
  const before=JSON.stringify(s);assert(legacyMandorSpk(p,d));assert(legacyMandorSpk(p,d,v));assert.equal(JSON.stringify(s),before);
 }
});
test('new bundle, wrong parent, issued SPK and Head correction never become legacy linking eligibility',()=>{
 const s=seed('D'),p=s.projects[0],d=s.deals[0],v=s.spks[0];delete p.contractBundle;p.status='Sah';d.status='Sah';v.status='Draft';
 assert(!legacyMandorSpk({...p,contractBundle:{version:1,submissions:[]}},d,v));
 assert(!legacyMandorSpk({...p,status:'Diajukan'},d,v));assert(!legacyMandorSpk(p,{...d,status:'Draft'},v));
 assert(!legacyMandorSpk(p,{...d,projectId:'sibling'},v));assert(!legacyMandorSpk(p,d,{...v,dealId:'sibling'}));
 for(const status of ['Terbit','Sah'] as const)assert(!legacyMandorSpk(p,d,{...v,status}));
 assert(!legacyMandorSpk({...p,headApprovalReopen:{version:1} as typeof p.headApprovalReopen},d,v));
});
