import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement as h} from 'react';
import {renderToStaticMarkup as render} from 'react-dom/server';
import {seed} from '../../resources/js/area3/seed';
import {paymentCancellationIndex} from '../../resources/js/area3/payment-cancel-ui';
import {TermEditor, Terms} from '../../resources/js/area3/payments';
import {paymentAction, paymentLatest} from '../../resources/js/area3/payment-selection';
import {commandTarget} from '../../resources/js/area3/pp-save-confirmation';

test('Cancel Pembayaran appears for the two allowed roles and archived payment is read-only', () => {
  const s=seed('E'), t=s.terms[0], spk=s.spks.find(v=>v.id===t.spkId)!;
  const deal=s.deals.find(d=>d.id===spk.dealId)!,p=s.projects.find(p=>p.id===deal.projectId)!;
  s.terms=[t];
  t.status='Diajukan';
  t.paid=0;
  t.apm='';
  t.apmStatus='Belum Terbit';
  t.paymentHistory=[];
  s.bapps=[];
  p.workflowVersion=3;
  p.status='Sah';
  const actor=s.users[0];
  actor.active=true;
  actor.branches=[p.branch];
  actor.workUnits=['Konstruksi','Operation'];
  s.actorUserId=actor.id;
  for(const role of ['Superadmin','Admin Area','Finance','Officer 1 Operation'] as const) {
    actor.role=s.role=role;
    assert.equal(render(h(Terms,{s})).includes('aria-label="Cancel Pembayaran'), role==='Superadmin'||role==='Admin Area');
  }
  actor.role=s.role='Superadmin';
  t.paid=1;
  assert.match(paymentCancellationIndex(s)(p,t).blocked,/realisasi/);
  t.paid=0;
  t.status='Cancel';
  t.cancellation={projectId:p.id,actorName:'QA',role:s.role,at:'2026-12-16',reason:'Perbaiki paket QA',amount:100};
  const html=render(h(TermEditor,{s,id:t.id}));
  assert.match(html,/Perbaiki paket QA/);
  assert.doesNotMatch(html,/Cancel Pembayaran|Catat Pembayaran|Ajukan Kasbon/);
  assert.equal(paymentAction([paymentLatest(t)],false).action,'blocked');
  assert.equal(paymentAction([paymentLatest(t)],true).nextNumber,1);
  assert.deepEqual(commandTarget({command:'cancelPayment',args:[t.id]}),{collection:'terms',documentId:t.id});
});
