import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {documentTypography} from '../../resources/js/area3/document-typography';
import {ooxmlZip} from '../../resources/js/area3/ooxml-zip';
import {docxParts} from './helpers/docx-parts';
import {paidPackageFixture} from './helpers/paid-package-fixture';
import {createProjectPlanDocx} from '../../resources/js/area3/pp-docx';
import {createBakhDocx} from '../../resources/js/area3/bakh-docx';
import {createSpkDocx} from '../../resources/js/area3/spk-docx';
import {createSpkAppendixDocx} from '../../resources/js/area3/spk-appendix-docx';
import {createBarpDocx} from '../../resources/js/area3/barp-docx';
import {createBarpAppendixDocx} from '../../resources/js/area3/barp-appendix-docx';
import {createBappDocx} from '../../resources/js/area3/bapp-docx';
import {createBappAppendixDocx} from '../../resources/js/area3/bapp-appendix-docx';
import {createKasbonDocx} from '../../resources/js/area3/kasbon-docx';
import {createDocumentPackageDocx} from '../../resources/js/area3/document-package-docx';
import {documentPackage} from '../../resources/js/area3/document-package';
import {BudgetBoqDocument} from '../../resources/js/area3/budget-boq-document';
import {lineAmount} from '../../resources/js/area3/plan-budget';
import {KasbonDocument} from '../../resources/js/area3/kasbon-document';
import {kasbonSignatures} from '../../resources/js/area3/kasbon-content';
import {kasbonInput} from '../../resources/js/area3/kasbon-form';
const logo=readFileSync(new URL('../../resources/js/area3/assets/spk-telkom-akses.png',import.meta.url));

test('Word typography is idempotent, retains text/bold/borders/signature space and does not touch XLSX or media',()=>{
 const xml='<w:styles xmlns:w="urn:w"><w:style><w:rPr><w:rFonts w:asciiTheme="majorHAnsi" w:hAnsi="Arial"/><w:b/><w:sz w:val="12"/><w:szCs w:val="40"/></w:rPr><w:pPr><w:spacing w:line="120" w:lineRule="exact"/></w:pPr></w:style></w:styles>';
 const changed=documentTypography('word/styles.xml',xml);assert.match(changed,/w:ascii="Calibri"/);assert.doesNotMatch(changed,/asciiTheme|Arial|w:val="12"|w:val="40"/);assert.match(changed,/<w:b\/>/);assert.match(changed,/w:line="264"/);assert.match(changed,/<w:docDefaults>/);assert.equal(documentTypography('word/styles.xml',changed),changed);
 const body='<w:p><w:pPr><w:spacing w:line="1100" w:lineRule="exact"/></w:pPr><w:r><w:t>PRIVATE &amp; 123456</w:t></w:r><w:top w:sz="4"/></w:p>';
 assert.equal(documentTypography('word/document.xml',body),body);assert.equal(documentTypography('xl/styles.xml',xml),xml);assert.equal(documentTypography('word/_rels/document.xml.rels',xml),xml);
 const parts=docxParts(ooxmlZip({'xl/styles.xml':xml,'xl/worksheets/sheet1.xml':body}));assert.equal(parts['xl/styles.xml'],xml);
});

test('all individual and merged Word documents use Calibri 11 including headers/styles and keep portrait PP and real approval state',()=>{
 for(const operation of [false,true]){
  const f=paidPackageFixture(1,operation),before=JSON.stringify(f.s),data=f.kasbons.get(f.t.id)!,old=JSON.stringify(data),pp=[{kind:'paragraph' as const,runs:[{text:'PP JOKO WIYONO 730335'}]}];
  const documents=[createProjectPlanDocx(pp),createBakhDocx(f.s,f.p,f.d,'bakh'),createBakhDocx(f.s,f.p,f.d,'appendix'),createSpkDocx(f.p,f.d,f.v,logo),createSpkAppendixDocx(f.s,f.p,f.d,f.v),createBarpDocx(f.p,f.d,f.v,f.t),createBarpAppendixDocx(f.s,f.p,f.d,f.v,f.t),createBappDocx(f.p,f.d,f.v,f.t,f.b),createBappAppendixDocx(f.s,f.p,f.d,f.v,f.t,f.b),createKasbonDocx(data,logo,f.t,f.t.kasbon?.id),createDocumentPackageDocx(f.s,documentPackage(f.s,f.b.id),pp,logo,f.kasbons)];
  for(const bytes of documents){const parts=docxParts(bytes);assert.match(parts['word/styles.xml'],/<w:docDefaults>/);assert.match(parts['word/styles.xml'],/w:ascii="Calibri"/);assert.match(parts['word/styles.xml'],/<w:sz w:val="22"/);
   for(const [path,xml] of Object.entries(parts)){if(!path.startsWith('word/')||!path.endsWith('.xml'))continue;
    for(const size of xml.matchAll(/<w:sz(?:Cs)?\b[^>]*w:val="([^"]+)"/g))assert.equal(size[1],'22',path);
    for(const font of xml.matchAll(/<w:rFonts\b[^>]*\/>/g)){assert.doesNotMatch(font[0],/Theme=/,path);for(const name of font[0].matchAll(/w:(?:ascii|hAnsi|eastAsia|cs)="([^"]+)"/g))assert.equal(name[1],'Calibri',path);}
   }
   assert.doesNotMatch(parts['word/document.xml'],/APPROVED/);
  }
  assert.match(docxParts(documents[0])['word/document.xml'],/w:orient="portrait"/);assert.doesNotMatch(docxParts(documents[0])['word/document.xml'],/landscape/);
  const html=renderToStaticMarkup(createElement(KasbonDocument,{data,term:f.t,kasbonId:f.t.kasbon!.id}));assert.match(html,/JOKO WIYONO/);assert.match(html,/730335/);assert.doesNotMatch(html,/I GEDE WAHYU|730371/);
  const signed={...data,templateVersion:3 as const,signers:{...data.signers,'Mgr Finance & Settlement':{name:'Manager QA',userId:f.t.approverUserIds!['Mgr Finance & Settlement']!}}};
  const evp=kasbonSignatures(signed,f.t,f.t.kasbon!.id).flat().find(r=>r.nik==='730335');assert.equal(evp?.automatic,'evp');const pending={...f.t,approvals:f.t.approvals.filter(a=>a.role!=='Mgr Finance & Settlement')};assert.equal(kasbonSignatures(signed,pending,f.t.kasbon!.id).flat().find(r=>r.nik==='730335')?.automatic,undefined);assert.equal(JSON.stringify(f.s),before);
  assert.equal(JSON.stringify(data),old);assert.equal(data.evp,'I GEDE WAHYU DANYNDRA');assert.equal(kasbonInput(data.amount,data).evp,'JOKO WIYONO');
 }
});

 test('portrait BOQ uses four roomy columns per designator, separate quantities and complete amounts without mutating sources',()=>{
 const owners=[{rowId:'r',code:'DESIGNATOR-LONG-QA',name:'Uraian lengkap pekerjaan material dan jasa',unit:'meter',m:15286,s:28125,qm:1200,qs:850}],mandor=[{rowId:'r',qtyM:1200,qtyS:850,priceM:14000,priceS:27000}],before=JSON.stringify({owners,mandor});
 const html=renderToStaticMarkup(createElement(BudgetBoqDocument,{owners,mandor,lineAmount:(q,p)=>lineAmount(q,p),percentage:()=> '98%',totals:{material:16800000,service:22950000,total:39750000,owner:42249450}}));
 for(const value of ['Designator','Uraian Pekerjaan','Satuan','Komponen','Harga Satuan','Jumlah','DESIGNATOR-LONG-QA','Uraian lengkap pekerjaan material dan jasa','1.200','850','16.800.000','22.950.000','39.750.000','98%','Total Material','Total Jasa','Total BoQ'])assert(html.includes(value),value);
 assert.equal((html.match(/<col style=/g)??[]).length,4);assert.equal(JSON.stringify({owners,mandor}),before);
});
