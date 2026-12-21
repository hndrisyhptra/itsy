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
import {BudgetPlanSection} from '../../resources/js/area3/plan-budget-ui';
import {KasbonDocument} from '../../resources/js/area3/kasbon-document';
import {kasbonSignatures} from '../../resources/js/area3/kasbon-content';
import {kasbonInput} from '../../resources/js/area3/kasbon-form';
import {evpSignatory} from '../../resources/js/area3/evp-signatory';
import {ppEvpSignatory} from '../../resources/js/area3/pp-evp-signatory';
const logo=readFileSync(new URL('../../resources/js/area3/assets/spk-telkom-akses.png',import.meta.url));

test('configured EVP appears on PP, Kasbon preview and both standalone and packaged Word',()=>{
 const {s,p,t,b,kasbons}=paidPackageFixture();
 const evp={name:'Nama EVP QA',job:'Jabatan EVP QA',nik:'001234'};
 s.settings={ppNumberFormat:'{SEQ}',nextPpSequence:1,evpSignatory:evp};
 assert.equal(ppEvpSignatory(s,p).name,evp.name);
 const data=kasbons.get(t.id)!,kasbonId=t.kasbon?.id;
 const html=renderToStaticMarkup(createElement(KasbonDocument,{data,term:t,kasbonId,evp:evpSignatory(s)}));
 assert.match(html,/Nama EVP QA · NIK: 001234.*Jabatan EVP QA/);
 const standalone=createKasbonDocx(data,logo,t,kasbonId,evp);
 const bundle=createDocumentPackageDocx(s,documentPackage(s,b.id),[{kind:'paragraph',runs:[{text:'PP QA'}]}],logo,kasbons);
 for(const bytes of [standalone,bundle])assert.match(docxParts(bytes)['word/document.xml'],/Nama EVP QA · NIK: 001234.*Jabatan EVP QA/s);
});

test('Word typography is idempotent, retains text/bold/borders/signature space and does not touch XLSX or media',()=>{
 const xml='<w:styles xmlns:w="urn:w"><w:style><w:rPr><w:rFonts w:asciiTheme="majorHAnsi" w:hAnsi="Arial"/><w:b/><w:sz w:val="12"/><w:szCs w:val="40"/></w:rPr><w:pPr><w:spacing w:line="120" w:lineRule="exact"/></w:pPr></w:style></w:styles>';
 const changed=documentTypography('word/styles.xml',xml);assert.match(changed,/w:ascii="Calibri"/);assert.doesNotMatch(changed,/asciiTheme|Arial/);assert.match(changed,/<w:b\/><w:sz w:val="12"\/><w:szCs w:val="40"\/>/);assert.match(changed,/w:line="120" w:lineRule="exact"/);assert.match(changed,/<w:docDefaults>/);assert.equal(documentTypography('word/styles.xml',changed),changed);
 const body='<w:p><w:pPr><w:spacing w:line="1100" w:lineRule="exact"/></w:pPr><w:r><w:t>PRIVATE &amp; 123456</w:t></w:r><w:top w:sz="4"/></w:p>';
 assert.equal(documentTypography('word/document.xml',body),body);assert.equal(documentTypography('xl/styles.xml',xml),xml);assert.equal(documentTypography('word/_rels/document.xml.rels',xml),xml);
 const parts=docxParts(ooxmlZip({'xl/styles.xml':xml,'xl/worksheets/sheet1.xml':body}));assert.equal(parts['xl/styles.xml'],xml);
});

test('all individual and merged Word documents use Calibri including headers/styles and keep portrait PP and real approval state',()=>{
 for(const operation of [false,true]){
  const f=paidPackageFixture(1,operation),before=JSON.stringify(f.s),data=f.kasbons.get(f.t.id)!,old=JSON.stringify(data),pp=[{kind:'paragraph' as const,runs:[{text:'PP JOKO WIYONO 730335'}]}];
  const documents=[createProjectPlanDocx(pp),createBakhDocx(f.s,f.p,f.d,'bakh'),createBakhDocx(f.s,f.p,f.d,'appendix'),createSpkDocx(f.p,f.d,f.v,logo),createSpkAppendixDocx(f.s,f.p,f.d,f.v),createBarpDocx(f.p,f.d,f.v,f.t),createBarpAppendixDocx(f.s,f.p,f.d,f.v,f.t),createBappDocx(f.p,f.d,f.v,f.t,f.b),createBappAppendixDocx(f.s,f.p,f.d,f.v,f.t,f.b),createKasbonDocx(data,logo,f.t,f.t.kasbon?.id),createDocumentPackageDocx(f.s,documentPackage(f.s,f.b.id),pp,logo,f.kasbons)];
  for(const bytes of documents){const parts=docxParts(bytes);assert.match(parts['word/styles.xml'],/<w:docDefaults>/);assert.match(parts['word/styles.xml'],/w:ascii="Calibri"/);
   for(const [path,xml] of Object.entries(parts)){if(!path.startsWith('word/')||!path.endsWith('.xml'))continue;
    for(const font of xml.matchAll(/<w:rFonts\b[^>]*\/>/g)){assert.doesNotMatch(font[0],/Theme=/,path);for(const name of font[0].matchAll(/w:(?:ascii|hAnsi|eastAsia|cs)="([^"]+)"/g))assert.equal(name[1],'Calibri',path);}
   }
   assert.doesNotMatch(parts['word/document.xml'],/APPROVED/);
  }
  assert.match(docxParts(documents[0])['word/document.xml'],/w:orient="portrait"/);assert.doesNotMatch(docxParts(documents[0])['word/document.xml'],/landscape/);
  const html=renderToStaticMarkup(createElement(KasbonDocument,{data,term:f.t,kasbonId:f.t.kasbon!.id}));assert.match(html,/<strong>JOKO WIYONO · NIK: 730335<\/strong><br\/>EVP Area Jawa Bali/);assert.match(docxParts(documents[9])['word/document.xml'],/>JOKO WIYONO · NIK: 730335<\/w:t>/);assert.doesNotMatch(html,/I GEDE WAHYU|730371/);
  const signed={...data,templateVersion:3 as const,signers:{...data.signers,'Mgr Finance & Settlement':{name:'Manager QA',userId:f.t.approverUserIds!['Mgr Finance & Settlement']!}}};
  const evp=kasbonSignatures(signed,f.t,f.t.kasbon!.id).flat().find(r=>r.nik==='730335');assert.equal(evp?.automatic,'evp');const pending={...f.t,approvals:f.t.approvals.filter(a=>a.role!=='Mgr Finance & Settlement')};assert.equal(kasbonSignatures(signed,pending,f.t.kasbon!.id).flat().find(r=>r.nik==='730335')?.automatic,undefined);assert.equal(JSON.stringify(f.s),before);
  assert.equal(JSON.stringify(data),old);assert.equal(data.evp,'I GEDE WAHYU DANYNDRA');assert.equal(kasbonInput(data.amount,data).evp,'JOKO WIYONO');
 }
});

test('PP preview keeps the original Owner and Mandor BOQ tables without a per-designator layout',()=>{
 const {s,p}=paidPackageFixture(1,false),before=JSON.stringify({s,p});
 const html=renderToStaticMarkup(createElement(BudgetPlanSection,{s,p,printing:true}));
 const tables=[...html.matchAll(/<table[^>]*>([\s\S]*?)<\/table>/g)];
 const owner=['Designator','Uraian Pekerjaan','Satuan','Material','Jasa','Volume','Jml_Mat','Jml_Jasa','Total Harga'];
 const headers=(i:number)=>[...tables[i][1].matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map(match=>match[1]);
 assert.deepEqual(headers(0),owner);
 assert.deepEqual(headers(1),[...owner,'% Perbandingan HSS TA-Telkom']);
 assert.doesNotMatch(html,/budget-boq-item|<input/);
 assert.equal(JSON.stringify({s,p}),before);
});
