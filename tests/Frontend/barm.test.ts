import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {paidPackageFixture} from './helpers/paid-package-fixture';
import {barmDocumentData,barmSource,bappmSource,barmValues,emptyBarm,materialSigners,syncBarmVolumes} from '../../resources/js/area3/barm-content';
import {BappmDocument} from '../../resources/js/area3/bappm-document';
import {bappmDocumentData} from '../../resources/js/area3/bappm-content';
import {BarmDocument} from '../../resources/js/area3/barm-document';
import {MaterialReconciliation} from '../../resources/js/area3/barm';
import {createBarmDocx,barmWordFilename} from '../../resources/js/area3/barm-docx';
import {docxParts} from './helpers/docx-parts';
import {barpAppendixData} from '../../resources/js/area3/barp-appendix-content';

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
  const service=source.materials.find(row=>row.rowId===serviceOnly.rowId)!;
  assert.deepEqual([service.withdrawn,service.used,service.mandor,service.hasMaterial],[99,99,null,false]);
  assert.ok(!bappmSource(source,s,p).materials.some(row=>row.rowId===serviceOnly.rowId));
  assert.equal(barmSource(s,p,d,v,{...t,number:1,type:'Final'}).stage,'Rekon');
  assert.equal(barmSource(s,p,d,v,{...t,type:'Final'}).stage,'Rekon Tahap-2');
  assert.equal(JSON.stringify(s),before);
});

test('BARM shows saved BA RP volume as an input value and sync restores actuals while keeping remarks and returns',()=>{
  const {s,p,d,v,t}=paidPackageFixture(2,false),rowId=d.rows[0].rowId;
  s.role='Admin Konstruksi';
  d.rows[0].m=d.rows[0].s=true;
  t.actuals[rowId]={m:0,s:12};
  const source=barmSource(s,p,d,v,t),material=source.materials.find(row=>row.rowId===rowId)!;
  const appendix=barpAppendixData(s,p,d,v,t).rows.find(row=>row.id===`${rowId}-m`)!;
  assert.equal(appendix.cells[7],'0');
  assert.deepEqual([material.code,material.unit,material.withdrawn,material.used,material.mandor],[appendix.cells[1],appendix.cells[3],0,0,null]);
  t.actuals[rowId].m=9.25;
  const before={...emptyBarm(),adjustments:[{rowId,withdrawn:99,mandor:0,used:15,remarks:'Catatan tersimpan'}],
    returns:[{rowId,withdrawn:10,used:8,remaining:2,rfc:'RFC-1'}]};
  t.barm=syncBarmVolumes(before);
  assert.deepEqual(t.barm.adjustments,[{rowId,remarks:'Catatan tersimpan'}]);
  assert.deepEqual(t.barm.returns,before.returns);
  assert.equal(before.adjustments[0].withdrawn,99);
  const html=renderToStaticMarkup(createElement(MaterialReconciliation,{s,id:t.id}));
  assert.match(html,/Sinkronkan dari BA RP/);
  for(const label of ['Pengambilan WH TA','Material Mandor','Realisasi Pemakaian']){
    assert.match(html,new RegExp(`aria-label="${label} hasil rekonsiliasi baris 1"[^>]*value="9.25"`));
  }
});

test('BA RM exclusions travel to print, Word and the saved BAPPM source without editing BA RP',()=>{
  const {s,p,d,v,t}=paidPackageFixture();
  s.role='Admin Konstruksi';
  const [removed,kept]=d.rows;
  const catalog=(id:string)=>s.khs.find(item=>item.id===p.boq.find(row=>row.id===id)!.khsId)!;
  catalog(removed.rowId).code='J-HIDDEN-QA';
  catalog(kept.rowId).code='M-KEPT-QA';
  const source=barmSource(s,p,d,v,t);
  const before=JSON.stringify(t.actuals);
  const draft={...emptyBarm(),excludedRowIds:[removed.rowId],adjustments:[{rowId:kept.rowId,used:7.25,remarks:'Gudang QA'}]};
  t.barm=draft;
  const baRm=renderToStaticMarkup(createElement(BarmDocument,{source,draft}));
  const editor=renderToStaticMarkup(createElement(MaterialReconciliation,{s,id:t.id}));
  assert.match(editor,/scope="col">Aksi/);
  assert.match(editor,/Hapus designator KEPT-QA/);
  assert.match(editor,/Pulihkan/);
  const bappm=bappmSource(source,s,p,draft),bappmDraft=emptyBarm();
  const preview=renderToStaticMarkup(createElement(BappmDocument,{source:bappm,draft:bappmDraft}));
  const bappmEditor=renderToStaticMarkup(createElement(MaterialReconciliation,{s,id:t.id,kind:'bappm'}));
  assert.match(bappmEditor,/Sinkronkan dari BA RM/);
  for(const output of [baRm,preview,docxParts(createBarmDocx(source,draft))['word/document.xml'],docxParts(createBarmDocx(bappm,bappmDraft,'bappm'))['word/document.xml']]){
    assert.match(output,/KEPT-QA/);
    assert.doesNotMatch(output,/HIDDEN-QA|M-KEPT-QA/);
    assert.match(output,/7,25/);
    assert.match(output,/Gudang QA/);
  }
  assert.equal(JSON.stringify(t.actuals),before);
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
  assert.match(editor,/confirm="Simpan draf BARM sebelum melanjutkan ke BAPPM untuk BA RP ini\?"/);
  assert.match(editor,/Lanjut Buat BAPPM/);
  t.barm=emptyBarm();
  assert.doesNotMatch(render(t.id),/Simpan draf BARM sebelum melanjutkan/);
  t.bappm=emptyBarm();
  assert.match(render(t.id),/Lanjutkan BAPPM/);
  assert.match(editor,/Tidak ada pengembalian material/);
  assert.match(editor,/Pilih designator dari poin 2/);
  for(const label of ['Pengambilan WH TA','Material Mandor','Realisasi Pemakaian','Keterangan'])assert.ok(editor.includes(`aria-label="${label} hasil rekonsiliasi baris 1"`));
  s.role='Finance';
  assert.doesNotMatch(render(t.id),/Simpan Draf|Lanjut(?:kan| Buat) BAPPM/);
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

test('BARM shows the same Head of PMO identity in preview and Word, with fallback only for the same signer',()=>{
  const {s,p,d,v,t}=paidPackageFixture(1,false),draft=emptyBarm();
  t.barp={...t.barp!,headName:'Head BA RP QA',headUserId:'barp-head',headNik:'00730123'};
  p.approverUserIds={...p.approverUserIds,'Head of PMO':'pp-head'};
  p.signatureUsers={...p.signatureUsers,'Head of PMO':{userId:'pp-head',name:'Head PP QA',nik:'00730999',job:'Head of PMO'}};
  let source=barmSource(s,p,d,v,t);
  const html=renderToStaticMarkup(createElement(BarmDocument,{source,draft}));
  assert.match(html,/<strong>Head BA RP QA<\/strong><div>NIK: 00730123<\/div>/);
  const word=docxParts(createBarmDocx(source,draft))['word/document.xml'];
  assert.match(word,/>Head BA RP QA<\/w:t>[\s\S]*?>NIK: 00730123<\/w:t>/);
  t.barp.headNik='';
  source=barmSource(s,p,d,v,t);
  assert.equal(source.head,'Head BA RP QA');
  assert.equal(source.headNik,'');
  t.barp.headUserId='pp-head';
  assert.equal(barmSource(s,p,d,v,t).headNik,'00730999');
  t.barp.headName='';
  source=barmSource(s,p,d,v,{...t,approverUserIds:{}});
  assert.equal(source.head,'Head PP QA');
  assert.equal(source.headNik,'00730999');
  source=barmSource(s,p,d,v,{...t,approvalScheme:'operation-v1',barp:{...t.barp,headName:'GM Operation QA',headNik:'100000'},approverUserIds:{}});
  assert.equal(source.head,'Head PP QA');
  assert.equal(source.headNik,'00730999');
});

test('BAPPM uses one material table including returns, with four editable signature slots in preview and Word',()=>{
  const {s,p,d,v,t}=paidPackageFixture(2,false);
  t.barp={...t.barp!,headName:'Head sumber',headNik:'00730201',waspang:'Waspang sumber'};
  const reference=barmSource(s,p,d,v,t),row=reference.materials[0];
  const barm={...emptyBarm(),adjustments:[{rowId:row.rowId,used:25,remarks:'Gudang Sumber'}],
    signatures:{waspang:{name:'Waspang BARM',title:'Waspang QA'}}};
  const inventory={...s.users[0],id:'qa-inventory',name:'Petugas Otomatis',active:true,branches:[p.branch],workUnits:[p.unit],jabatan:'OFF 3 Inventory & Asset Management'};
  s.users.push(inventory,{...inventory,id:'out-of-scope',branches:['Another Branch']});
  const source=bappmSource(reference,s,p,barm);
  const draft={...emptyBarm(),returns:[{rowId:row.rowId,withdrawn:null,used:null,remaining:3.5,rfc:'RFC-123'}],
    signatures:{inventory:{name:'Petugas Koreksi',title:'PIC Inventory QA'},head:{name:'Head Koreksi',title:'Head PMO QA',nik:'00730202'}}};
  const data=bappmDocumentData(source,draft);
  assert.equal(source.signers.inventory.name,'Petugas Otomatis');
  assert.equal(source.materials[0].used,25);
  assert.deepEqual(data.rows[0].slice(5),['25','3,5','Gudang Sumber']);
  const html=renderToStaticMarkup(createElement(BappmDocument,{source,draft}));
  assert.equal((html.match(/<table/g)??[]).length,1);
  assert.equal((html.match(/class="barm-wet-signature"/g)??[]).length,4);
  for(const text of ['Pengembalian','Rekon Tahap-2','Petugas Koreksi','PIC Inventory QA','Waspang BARM','Head Koreksi','NIK: 00730202'])assert.ok(html.includes(text),text);
  assert.doesNotMatch(html,/RFC-123|00730201|<img|<svg/);
  const parts=docxParts(createBarmDocx(source,draft,'bappm')),word=parts['word/document.xml'];
  assert.equal((word.match(/<w:tbl>/g)??[]).length,2);
  assert.equal((word.match(/w:line="780" w:lineRule="exact"/g)??[]).length,4);
  assert.match(word,/w:orient="portrait"/);
  for(const text of ['PENGEMBALIAN BARANG MATERIAL (BAPPM)','Pengembalian','3,5','Petugas Koreksi','PIC Inventory QA','Head Koreksi','00730202'])assert.ok(word.includes(text),text);
  assert.doesNotMatch(word,/RFC-123|Obyek Rekonsiliasi|00730201|w:drawing/);
  assert.match(barmWordFilename(v,t,'bappm'),/^BAPPM-Tahap-2_/);
  assert.equal(materialSigners(reference,{...emptyBarm(),signatures:{head:{name:'Head Koreksi'}}}).head.nik,'');
  s.users.push({...inventory,id:'second-same-branch'});
  assert.equal(bappmSource(reference,s,p,barm).signers.inventory.name,'');
  assert.equal(bappmDocumentData(source,{...draft,noReturns:true}).rows[0][6],'–');
  const barmHtml=renderToStaticMarkup(createElement(BarmDocument,{source:reference,draft:barm}));
  assert.match(barmHtml,/>Waspang QA<\/b>[\s\S]*?<strong>Waspang BARM<\/strong>/);
  assert.match(docxParts(createBarmDocx(reference,barm))['word/document.xml'],/>Waspang QA<\/w:t>[\s\S]*?>Waspang BARM<\/w:t>/);
  s.role='Admin Konstruksi';
  const editor=renderToStaticMarkup(createElement(MaterialReconciliation,{s,id:t.id,kind:'bappm'}));
  assert.match(editor,/confirm="Simpan draf BAPPM untuk BA RP ini\?"/);
  assert.match(editor,/aria-label="Jabatan Inventory &amp; Asset Management"/);
  assert.match(editor,/aria-label="Nama Head of PMO"/);
});
