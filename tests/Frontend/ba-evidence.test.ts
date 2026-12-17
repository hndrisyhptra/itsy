import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {BaEvidence} from '../../resources/js/area3/ba-evidence';
import {BaEvidenceAttachment,BaEvidenceDocument} from '../../resources/js/area3/ba-evidence-document';
import {baEvidenceDefaults,completeBaEvidence} from '../../resources/js/area3/ba-evidence-content';
import {baEvidenceWordFilename,createBaEvidenceAttachmentDocx,createBaEvidenceDocx} from '../../resources/js/area3/ba-evidence-docx';
import {barmDocumentData,barmSource,bappmSource,emptyBarm} from '../../resources/js/area3/barm-content';
import {paidPackageFixture} from './helpers/paid-package-fixture';
import type {WorkEvidence} from '../../resources/js/area3/domain';
import {docxParts} from './helpers/docx-parts';

test('BA Eviden gates its attachment on the complete saved form and strikes through the unselected outcome',()=>{
  const {s,p,d,v,t}=paidPackageFixture();
  s.role='Admin Konstruksi';
  t.barp={...t.barp!,date:'2026-10-19',place:'Lokasi lama',waspang:'Waspang QA',mandor:'Mandor QA'};
  s.users.push({...s.users[0],id:'qa-so-deployment',name:'SO QA',active:true,branches:[p.branch],workUnits:[p.unit],jabatan:'SO Project Deployment Area Jawa Bali'});
  const form=baEvidenceDefaults(s,p,d,v,t);
  assert.equal(form.place,p.branch);
  assert.equal(form.date,'2026-10-19');
  assert.equal(form.signatures.waspang.name,'Waspang QA');
  assert.equal(form.signatures.deployment.name,'SO QA');
  assert.equal(completeBaEvidence(form),false);
  const page=(attachment=false)=>renderToStaticMarkup(createElement(BaEvidence,{s,id:t.id,attachment}));
  assert.doesNotMatch(page(),/> Lampiran BA Eviden/);
  assert.match(page(true),/Simpan BA Eviden yang lengkap terlebih dahulu/);
  form.decision='DITOLAK';
  form.place='Kupang';
  form.signatures.deployment.name='Petugas pemeriksa';
  assert.ok(completeBaEvidence(form));
  const html=renderToStaticMarkup(createElement(BaEvidenceDocument,{form}));
  assert.match(html,/<s>DITERIMA<\/s> \/ DITOLAK/);
  assert.match(html,/Kupang 19 Oktober 2026/);
  assert.match(html,/Petugas pemeriksa/);
  assert.equal((html.match(/barm-wet-signature/g)??[]).length,3);
  t.baEvidence=form;
  assert.ok(page().includes(`/ba-eviden/${t.id}/lampiran`));
  assert.match(page(true),/Tambah isian/);
  assert.match(page(true),/Simpan Lampiran/);
});

test('Lampiran BA Eviden uses the saved project in its title and stacks active pictures in insertion order',()=>{
  const file=(id:string,name:string):WorkEvidence=>({id,name,mime:'image/png',extension:'png',size:20,sha256:'',uploadedBy:'qa-user',uploadedAt:'2026-10-19'});
  const html=renderToStaticMarkup(createElement(BaEvidenceAttachment,{project:'Proyek <QA>',termId:'termin-qa',
    files:[file('first','Pertama'),{...file('removed','Dihapus'),removedAt:'2026-10-20'},file('second','Kedua')]}));
  assert.match(html,/Lampiran BA Kelengkapan Eviden Pekerjaan Proyek &lt;QA&gt;/);
  assert.match(html,/<figure><img[^>]*alt="Pertama"[^>]*\/><\/figure><figure><img[^>]*alt="Kedua"/);
  assert.doesNotMatch(html,/Dihapus|\/removed/);
});

test('BA Eviden native Word includes the preview fields, crossed-out outcome and signature layout',()=>{
  const {s,p,d,v,t}=paidPackageFixture();
  const form=baEvidenceDefaults(s,p,d,v,t);
  form.project='Proyek <QA> & Timur';
  form.place='Kupang';
  form.date='2026-10-19';
  form.decision='DITOLAK';
  form.signatures.deployment={name:'Petugas QA',title:'Pemeriksa QA'};
  const parts=docxParts(createBaEvidenceDocx(form)),xml=parts['word/document.xml'];
  assert.match(xml,/<w:pBdr><w:bottom/);
  for(const value of ['KELENGKAPAN EVIDEN MANDOR','Proyek &lt;QA&gt; &amp; Timur','Kupang 19 Oktober 2026','Pemeriksa QA','Petugas QA'])assert.ok(xml.includes(value),value);
  assert.match(xml,/<w:rPr><w:b\/><w:strike\/><\/w:rPr><w:t xml:space="preserve">DITERIMA/);
  assert.equal((xml.match(/w:line="975"/g)??[]).length,3);
  form.decision='DITERIMA';
  assert.match(docxParts(createBaEvidenceDocx(form))['word/document.xml'],/<w:strike\/><\/w:rPr><w:t xml:space="preserve">DITOLAK/);
  assert.equal(baEvidenceWordFilename('Proyek/Audit:Timur'),'BA-Eviden_Proyek-Audit-Timur.docx');
});

test('Lampiran BA Eviden Word embeds ordered pictures and fits consecutive screenshots to A4 width and height',()=>{
  const parts=docxParts(createBaEvidenceAttachmentDocx('Proyek QA',[
    {bytes:new Uint8Array([4,5,6]),extension:'png',width:1000,height:2500},
    {bytes:new Uint8Array([7,8,9]),extension:'jpeg',width:2000,height:1000},
  ]));
  const xml=parts['word/document.xml'];
  assert.match(xml,/Lampiran BA Kelengkapan Eviden Pekerjaan Proyek QA[\s\S]*?r:embed="rIdEvidence1"[\s\S]*?r:embed="rIdEvidence2"/);
  assert.match(xml,/<wp:extent cx="1656000" cy="4140000"/);
  assert.match(xml,/<wp:extent cx="6408420" cy="3204210"/);
  assert.match(parts['word/_rels/document.xml.rels'],/Id="rIdEvidence1"[^>]+Target="media\/eviden-1\.png"[^>]*\/>.*Id="rIdEvidence2"[^>]+Target="media\/eviden-2\.jpeg"/);
  assert.match(parts['[Content_Types].xml'],/ContentType="image\/png".*ContentType="image\/jpeg"/);
  assert.equal(parts['word/media/eviden-1.png'],'\x04\x05\x06');
  assert.equal(parts['word/media/eviden-2.jpeg'],'\x07\x08\x09');
  assert.equal(baEvidenceWordFilename('Proyek QA',true),'Lampiran-BA-Eviden_Proyek QA.docx');
});

test('BARM and BAPPM use Branch and BA RP date by default, with separately editable signing places and dates',()=>{
  const {s,p,d,v,t}=paidPackageFixture();
  t.barp={...t.barp!,date:'2026-10-19',place:'Tempat lama'};
  const barm=barmSource(s,p,d,v,t);
  assert.equal(barmDocumentData(barm,emptyBarm()).dateLine,`${p.branch} 19 Oktober 2026`);
  const draft={...emptyBarm(),overrides:{place:'Kupang',date:'2027-01-02'}};
  assert.equal(barmDocumentData(barm,draft).dateLine,'Kupang 2 Januari 2027');
  const bappm=bappmSource(barm,s,p,draft);
  assert.equal(barmDocumentData(bappm,emptyBarm()).dateLine,`${p.branch} 19 Oktober 2026`);
  assert.equal(barmDocumentData(bappm,draft).dateLine,'Kupang 2 Januari 2027');
});
