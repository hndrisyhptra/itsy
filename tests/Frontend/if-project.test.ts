import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ifProjectDefaults,ifProjectLines,type IfKasbon} from '../../resources/js/area3/if-project-content';
import {IfProjectDocument} from '../../resources/js/area3/if-project-document';
import {IfProject} from '../../resources/js/area3/if-project';
import {emptyIfDetail,ifDetailValues} from '../../resources/js/area3/if-project-detail-content';
import {IfProjectDetailDocument} from '../../resources/js/area3/if-project-detail-document';
import {createIfProjectDetailDocx,createIfProjectDocx,ifProjectWordFilename} from '../../resources/js/area3/if-project-docx';
import {docxParts} from './helpers/docx-parts';
import {KASBON_SETTLEMENT_POLICY} from '../../resources/js/area3/kasbon-settlement';
import {paidPackageFixture} from './helpers/paid-package-fixture';

const fixture=()=>{
  const ctx=paidPackageFixture();
  const k:IfKasbon={
    unit:'Direktorat Construction',costCenter:'TA03N06',project:'Project QA',projectCode:'PID-QA',wbs:'PID-QA',place:'Flores',date:'2026-12-10',
    issuer:'Pengaju QA',signers:{'PM Konstruksi':{name:'PM dari kasbon',userId:'pm-qa',job:'Project Manager'},'Head of PMO':{name:'Pejabat QA',userId:'head-qa'}},
    amount:4826000,settlement:{policy:KASBON_SETTLEMENT_POLICY,gross:4840000,material:280000,service:4560000,withheld:114000,net:4826000,additional:{version:1,amount:100000,count:1}},
    rows:[
      {component:'service',text:'Pekerjaan QA',accountCode:'J-01',accountName:'Jasa',amount:'4446000'},
      {component:'material',text:'Pengadaan QA',accountCode:'M-01',accountName:'Material',amount:'280000'},
      {component:'additional',componentName:'Transportasi',text:'Biaya QA',accountCode:'T-01',accountName:'Transportasi',amount:'100000'},
    ],
  };
  return {...ctx,k};
};

test('IF Project reconciles gross, stored PPh, material and additional costs exactly to the saved net',()=>{
  const {s,p,t,k}=fixture();
  const data=ifProjectLines(k,t,p);
  assert.deepEqual(data.lines.map(({gross,pph,net})=>[gross,pph,net]),[[456000000,11400000,444600000],[28000000,0,28000000],[10000000,0,10000000]]);
  assert.equal(data.gross,494000000);
  assert.equal(data.net,482600000);
  const form=ifProjectDefaults(s,p,t,'kasbon-qa',k);
  assert.equal(form.signers.pm.name,'PM dari kasbon');
  const html=renderToStaticMarkup(createElement(IfProjectDocument,{form:{...form,unit:'Unit manual',project:'Nama manual',costCenter:'CC manual'},data}));
  for(const value of ['Pemilik Anggaran','PM dari kasbon','Unit manual','Nama manual','CC manual','Material · Pengadaan QA','114,000','4,826,000','PPN','DOC ID'])assert.ok(html.includes(value),value);
  assert.equal((html.match(/class="if-project-wet-signature"/g)??[]).length,6);
  assert.throws(()=>ifProjectLines({...k,amount:1},t,p),/tidak sesuai/);
});

test('IF Project uses canonical splits for a legacy untyped aggregate and reports unavailable tax metadata',()=>{
  const {p,t,k}=fixture();
  const rows=[{text:'Historis',accountCode:'OLD',accountName:'Lama',amount:'4726000'}];
  const aggregate=ifProjectLines({...k,rows,amount:4726000,settlement:{...k.settlement!,additional:undefined,net:4726000}},t,p);
  assert.deepEqual(aggregate.lines.map(row=>row.net),[444600000,28000000]);
  const noTax=ifProjectLines({...k,rows,amount:4726000,settlement:undefined},{...t,kasbon:undefined},p);
  assert.equal(noTax.knownTax,false);
  assert.equal(noTax.net,472600000);
});

test('IF Project menu lists only eligible payments with saved kasbon',()=>{
  const {s,t}=fixture();
  const render=()=>renderToStaticMarkup(createElement(IfProject,{s}));
  t.kasbon=undefined;
  assert.doesNotMatch(render(),new RegExp('/if-project/'+t.id));
  t.kasbon={id:'kasbon-qa',version:1,amount:4826000,issuedBy:'admin',issuedAt:'2026-12-10'};
  assert.ok(render().includes('/if-project/'+t.id));
  t.status='Cancel';
  assert.ok(!render().includes('/if-project/'+t.id));
});

test('IF derivatives require a saved recap and apply independent edits to both print layouts',()=>{
  const {s,p,t,k}=fixture();
  const kasbonId='kasbon-qa';
  t.kasbon={id:kasbonId,version:1,amount:k.amount,issuedBy:'admin',issuedAt:'2026-12-10'};
  const child=()=>renderToStaticMarkup(createElement(IfProject,{s,id:t.id,kind:'pertanggungan'}));
  assert.match(child(),/Simpan Rekap Pertanggungan terlebih dahulu/);
  t.ifProject={...ifProjectDefaults(s,p,t,kasbonId,k),project:'Nama dari rekap'};
  assert.doesNotMatch(child(),/Simpan Rekap Pertanggungan terlebih dahulu/);
  const report=ifProjectLines(k,t,p);
  const base=ifDetailValues(t.ifProject,report,'Witel Flores',emptyIfDetail('pertanggungan',kasbonId));
  const pertanggungan=renderToStaticMarkup(createElement(IfProjectDetailDocument,{kind:'pertanggungan',data:base}));
  assert.match(pertanggungan,/AREA WITEL FLORES.*Nama dari rekap.*Terbilang/);
  assert.match(pertanggungan,/PM dari kasbon/);
  const nota=ifDetailValues(t.ifProject,report,'Flores',{...emptyIfDetail('perincian-nota',kasbonId),fields:{makerName:'Pembuat manual'},rows:[{index:1,description:'Material dikoreksi',date:'2026-12-18'}]});
  const note=renderToStaticMarkup(createElement(IfProjectDetailDocument,{kind:'perincian-nota',data:nota}));
  for(const content of ['Perincian Nota Jasa Swakelola','Material dikoreksi','18 Desember 2026','Pembuat manual','114.000','4.826.000'])assert.ok(note.includes(content),content);
  assert.doesNotMatch(pertanggungan,/Material dikoreksi|Pembuat manual/);
  assert.equal(nota.net,base.net);
});

test('each IF preview exports an editable Word document with the same draft values and totals',()=>{
  const {s,p,t,k}=fixture();
  const report=ifProjectLines(k,t,p);
  const form={...ifProjectDefaults(s,p,t,'kasbon-qa',k),project:'Proyek <QA> & Co',docId:'DOC-QA'};
  const summary=ifDetailValues(form,report,'Flores',emptyIfDetail('pertanggungan','kasbon-qa'));
  const note=ifDetailValues(form,report,'Flores',{
    ...emptyIfDetail('perincian-nota','kasbon-qa'),fields:{makerName:'Pembuat manual'},
    rows:[{index:1,description:'Material dikoreksi',date:'2026-12-18'}],
  });
  const [recap,detail,nota]=[
    createIfProjectDocx(form,report),createIfProjectDetailDocx('pertanggungan',summary),createIfProjectDetailDocx('perincian-nota',note),
  ].map(bytes=>{
    const parts=docxParts(bytes),xml=parts['word/document.xml'];
    assert.match(parts['word/styles.xml'],/w:ascii="Calibri"/);
    assert.match(xml,/w:orient="landscape"/);
    assert.match(xml,/Proyek &lt;QA&gt; &amp; Co/);
    assert.doesNotMatch(xml,/<w:drawing|<w:documentProtection/);
    return xml;
  });
  for(const text of ['DOC-QA','114,000','4,826,000','PM dari kasbon','PPN','9=7+8'])assert.ok(recap.includes(text),text);
  assert.equal((recap.match(/w:line="650"/g)??[]).length,6);
  for(const text of ['AREA WITEL FLORES','Terbilang','Rp 114.000','Rp 4.826.000','PM dari kasbon'])assert.ok(detail.includes(text),text);
  assert.doesNotMatch(detail,/Material dikoreksi|Pembuat manual/);
  for(const text of ['Perincian Nota Jasa Swakelola','Material dikoreksi','18 Desember 2026','Pembuat manual','114.000','4.826.000'])assert.ok(nota.includes(text),text);
  assert.doesNotMatch(nota,/Terbilang/);
  assert.equal(ifProjectWordFilename('perincian-nota','PID/QA','Termin-2'),'Perincian-Nota_PID-QA_Termin-2.docx');
});
