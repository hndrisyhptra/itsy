import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {paidPackageFixture} from './helpers/paid-package-fixture';
import {barmDocumentData,barmSource,barmValues,emptyBarm} from '../../resources/js/area3/barm-content';
import {BarmDocument} from '../../resources/js/area3/barm-document';
import {MaterialReconciliation} from '../../resources/js/area3/barm';
import {createBarmDocx,barmWordFilename} from '../../resources/js/area3/barm-docx';
import {docxParts} from './helpers/docx-parts';

test('BARM uses the exact BA RP stage, its header and material component quantities',()=>{
  const {s,p,d,v,t}=paidPackageFixture(2,false);
  t.barp={...t.barp!,job:'Proyek BA RP QA',mandor:'Mandor BARP',waspang:'Waspang QA',headName:'Head QA',location:'Kupang'};
  const [first,second,serviceOnly]=d.rows;
  first.m=first.s=true;
  second.m=false;second.s=true;
  serviceOnly.m=false;serviceOnly.s=true;
  p.boq.find(row=>row.id===second.rowId)!.m=100;
  p.boq.find(row=>row.id===serviceOnly.rowId)!.m=null;
  t.actuals={[first.rowId]:{m:23,s:50},[second.rowId]:{m:0,s:7},[serviceOnly.rowId]:{m:0,s:99}};
  s.terms[0].actuals={[first.rowId]:{m:100,s:100}};
  const before=JSON.stringify(s),source=barmSource(s,p,d,v,t);
  assert.equal(source.stage,'Rekon Tahap-2');
  assert.equal(source.defaults.project,'Proyek BA RP QA');
  assert.equal(source.defaults.location,'Kupang');
  assert.equal(source.head,'Head QA');
  assert.deepEqual(source.materials.slice(0,2).map(row=>[row.rowId,row.withdrawn,row.mandor,row.remarks]),[
    [first.rowId,23,23,'Gudang TA'],[second.rowId,7,null,'Gudang TA'],
  ]);
  assert.ok(!source.materials.some(row=>row.rowId===serviceOnly.rowId));
  assert.equal(barmSource(s,p,d,v,{...t,number:1,type:'Final'}).stage,'Rekon');
  assert.equal(barmSource(s,p,d,v,{...t,type:'Final'}).stage,'Rekon Tahap-2');
  assert.equal(JSON.stringify(s),before);
});

test('BARM preview keeps the three sections, editable text and blank return table with three wet signature spaces',()=>{
  const {s,p,d,v,t}=paidPackageFixture();
  const source=barmSource(s,p,d,v,t),draft=emptyBarm();
  draft.overrides={project:'Nama proyek diperbaiki',remarks:'PROJECT FTTH'};
  assert.equal(barmValues(source,draft).work,'Nama proyek diperbaiki');
  const material=source.materials[0];
  draft.returns=[{rowId:material.rowId,withdrawn:8,used:7.5,remaining:0.5,rfc:'RFC-QA'}];
  const render=()=>renderToStaticMarkup(createElement(BarmDocument,{source,draft}));
  const filled=render();
  for(const text of ['Nama proyek diperbaiki','PROJECT FTTH','Pengambilan WH TA','7,5','0,5','RFC-QA','Gudang TA','WASPANG PROJECT','KETUA MANDOR','HEAD OF PMO AREA JAWA BALI'])assert.ok(filled.includes(text),text);
  assert.equal((filled.match(/class="barm-wet-signature"/g)??[]).length,3);
  assert.doesNotMatch(filled,/<img|<svg/);
  draft.noReturns=true;
  const empty=render();
  assert.match(empty,/tidak ada material yang dikembalikan/);
  assert.doesNotMatch(empty,/RFC-QA/);
  assert.match(empty,/aria-label="Pengembalian Material"[\s\S]*?<tbody><tr>(?:<td><\/td>){7}<\/tr><\/tbody>/);
});

test('BARM menu lists eligible BA RP and form exposes confirmed draft save to unit admins',()=>{
  const {s,t}=paidPackageFixture();
  s.role='Admin Konstruksi';
  const render=(id?:string)=>renderToStaticMarkup(createElement(MaterialReconciliation,{s,id}));
  assert.match(render(),/BARM &amp; BAPPM/);
  assert.match(render(),/Isi BARM/);
  const editor=render(t.id);
  assert.match(editor,/confirm="Simpan draf BARM untuk BA RP ini\?"/);
  assert.match(editor,/Tidak ada pengembalian material/);
  assert.match(editor,/Pilih designator dari poin 2/);
  for(const label of ['Pengambilan WH TA','Material Mandor','Realisasi Pemakaian','Keterangan'])assert.ok(editor.includes(`aria-label="${label} hasil rekonsiliasi baris 1"`));
  s.role='Finance';
  assert.doesNotMatch(render(t.id),/Simpan Draf/);
  t.status='Cancel';
  assert.match(render(t.id),/Sumber BARM tidak tersedia/);
});

test('edited BARM volumes, including zero, appear in both preview and native Word without changing BA RP',()=>{
  const {s,p,d,v,t}=paidPackageFixture(2,true);
  const source=barmSource(s,p,d,v,t),original=JSON.stringify({source,actuals:t.actuals});
  const row=source.materials[0],draft=emptyBarm();
  draft.adjustments=[{rowId:row.rowId,withdrawn:32.5,mandor:0,used:18.75,remarks:'Gudang Cabang & Lokasi'}];
  draft.overrides={project:'Proyek <QA> & Timur'};
  draft.noReturns=true;
  const html=renderToStaticMarkup(createElement(BarmDocument,{source,draft}));
  assert.match(html,/<td>32,5<\/td><td>0<\/td><td>18,75<\/td><td>Gudang Cabang &amp; Lokasi<\/td>/);
  const parts=docxParts(createBarmDocx(source,draft)),xml=parts['word/document.xml'];
  assert.match(xml,/w:orient="portrait"/);
  assert.match(xml,/w:fill="FFAD26"/);
  assert.match(xml,/REKON TAHAP-2/);
  assert.match(xml,/tidak ada material yang dikembalikan/);
  assert.match(xml,/Proyek &lt;QA&gt; &amp; Timur/);
  const cells=[...xml.matchAll(/<w:t xml:space="preserve">([^<]*)<\/w:t>/g)].map(match=>match[1]);
  const start=cells.indexOf('32,5');
  assert.ok(start>=0);
  assert.deepEqual(cells.slice(start,start+4),['32,5','0','18,75','Gudang Cabang &amp; Lokasi']);
  assert.match(parts['word/styles.xml'],/w:ascii="Calibri"/);
  assert.equal((xml.match(/w:line="780" w:lineRule="exact"/g)??[]).length,3);
  assert.doesNotMatch(xml,/w:drawing|altChunk/);
  assert.match(barmWordFilename(v,t),/^BARM-Tahap-2_[^/]+\.docx$/);
  assert.equal(JSON.stringify({source,actuals:t.actuals}),original);
  draft.adjustments=[];
  assert.deepEqual(barmDocumentData(source,draft).results,source.materials);
});
