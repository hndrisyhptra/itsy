import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {seed} from '../../resources/js/area3/seed';
import {documentPackage,documentPackageFilename} from '../../resources/js/area3/document-package';
import {DocumentPackageButton,DocumentPackageContents} from '../../resources/js/area3/document-package-ui';
import {createDocumentPackageDocx} from '../../resources/js/area3/document-package-docx';
import {mergeDocx} from '../../resources/js/area3/docx-merge';
import {docxParts} from './helpers/docx-parts';
import {ooxmlZip} from '../../resources/js/area3/ooxml-zip';
import {paymentFlowSteps,PaymentFlowOverview,ProjectFlowOverview} from '../../resources/js/area3/workflow-overview';
import {approvalRoles,type Term} from '../../resources/js/area3/domain';
import {BappDetail} from '../../resources/js/area3/payments';
import {historicalBarp} from '../../resources/js/area3/barp-content';
import type {KasbonData} from '../../resources/js/area3/kasbon-content';
import {baEvidenceDefaults} from '../../resources/js/area3/ba-evidence-content';
import {emptyBarm} from '../../resources/js/area3/barm-content';
import {receiptDefaults} from '../../resources/js/area3/receipt-content';

const logo=readFileSync(new URL('../../resources/js/area3/assets/spk-telkom-akses.png',import.meta.url));
const setup=()=>{const s=seed('E'),b=s.bapps[0];b.status='Sah';return {s,c:documentPackage(s,b.id)};};

test('package follows exact BAPP → Final → SPK → BA KH → PP; only approved same-SPK stages and no mutations',()=>{
 const {s,c}=setup(),before=JSON.stringify(s);
 s.projects.push({...c.project,id:'unrelated',no:'DO-NOT-EXPORT',projectCode:c.project.projectCode});
 s.terms.push({...c.current,id:'other-spk',spkId:'other',number:1},{...c.current,id:'rejected',status:'Ditolak',number:1});
 const result=documentPackage(s,c.bapp.id);
 assert.equal(result.project.id,c.project.id);assert(!result.terms.some(t=>['other-spk','rejected'].includes(t.id)));
 assert.deepEqual(result.terms.map(t=>t.number),[1,2]);
 s.terms.splice(-2);s.projects.pop();assert.equal(JSON.stringify(s),before);
 c.bapp.status='Draft';assert.throws(()=>documentPackage(s,c.bapp.id),/disahkan/);
 c.bapp.status='Sah';c.project.status='Diajukan';assert.throws(()=>documentPackage(s,c.bapp.id),/PP, BA KH, SPK/);
});

test('package action only appears for Sah BAPP and renders all documents in fixed order',()=>{
 const {s,c}=setup(),before=JSON.stringify(s);
 const action=renderToStaticMarkup(createElement(DocumentPackageButton,{s,bappId:c.bapp.id}));assert.match(action,/Unduh semua dokumen PP sampai Lampiran BA PP/);
 const html=renderToStaticMarkup(createElement(DocumentPackageContents,{s,c}));
 const labels=['Project Plan','BA Kesepakatan Harga','Lampiran BA KH','Surat Perintah Kerja','Lampiran SPK','BA Rekonsiliasi Pekerjaan','BA Penyelesaian Pekerjaan','Lampiran BA PP'];
 let last=-1;for(const label of labels){const pos=html.indexOf('aria-label="'+label,last+1);assert(pos>last,label);last=pos;}
 assert.equal((html.match(/class="document-package-part"/g)??[]).length,11);assert.equal(JSON.stringify(s),before);
 c.bapp.status='Draft';assert.equal(renderToStaticMarkup(createElement(DocumentPackageButton,{s,bappId:c.bapp.id})), '');
});

test('native combined Word preserves independent sections/styles/numbering/media and omits stamps/signature images',()=>{
 const {s,c}=setup(),before=JSON.stringify(s),bytes=createDocumentPackageDocx(s,c,[{kind:'paragraph',heading:2,runs:[{text:'PROJECT PLAN QA <&>'}]}],logo),parts=docxParts(bytes),xml=parts['word/document.xml'];
 assert.match(xml,/PROJECT PLAN QA &lt;&amp;&gt;/);assert.match(xml,/BERITA ACARA/);assert.match(xml,/PENYELESAIAN/);assert.match(xml,/LAMPIRAN/);
 assert.equal((xml.match(/<w:sectPr\b/g)??[]).length,11);
 assert.match(xml,/w:orient="landscape"/);assert.match(xml,/w:orient="portrait"/);
 assert.match(parts['word/styles.xml'],/w:styleId="B0_Normal"/);assert.match(parts['word/styles.xml'],/w:styleId="B1_Normal"/);
 assert.match(parts['word/numbering.xml'],/w:abstractNumId="20000"/);assert.match(xml,/w:numId w:val="20001"/);
 assert.match(parts['word/_rels/document.xml.rels'],/Target="part3\/header1.xml"/);
 assert.match(parts['word/part3/_rels/header1.xml.rels'],/Target="media\/image1.png"/);
 assert(Object.keys(parts).some(p=>p==='word/part3/media/image1.png'));
 assert.doesNotMatch(xml,/APPROVED|Persetujuan otomatis|<w:altChunk|<html|BAPP_[A-Z]+|\{\{[A-Z_]+\}\}/);
 assert.equal(JSON.stringify(s),before);
});

test('saved BAPP supports are included in the preview and merged Word with authorized pinned Mandor images',()=>{
 const {s,c}=setup(),t=c.current,{project,deal,spk}=c;
 s.role='Admin Konstruksi';
 t.barm=emptyBarm();t.bappm=emptyBarm();
 const evidence=baEvidenceDefaults(s,project,deal,spk,t);
 evidence.decision='DITERIMA';
 for(const signer of Object.values(evidence.signatures))signer.name='Petugas QA';
 t.baEvidence=evidence;
 t.baEvidenceFiles=[{id:'qa-eviden',name:'Lampiran QA',mime:'image/png',extension:'png',size:1,sha256:'',uploadedBy:'qa',uploadedAt:'2026-12-17'}];
 t.receipt={...receiptDefaults(project,deal,spk,t),amount:1234567};
 const render=()=>renderToStaticMarkup(createElement(DocumentPackageContents,{s,c}));
 assert.doesNotMatch(render(),/aria-label="Eviden Mandor/);
 t.receiptEvidence={mandorId:'mandor-qa',bankFileId:'bank-qa',ktpFileId:'ktp-qa'};
 const html=render();
 for(const label of ['BARM','BAPPM','BA Eviden','Lampiran BA Eviden','Kuitansi','Eviden Mandor'])assert.ok(html.includes('aria-label="'+label+' '),label);
 assert.match(html,/Halaman Depan Buku Tabungan.*?bank-qa.*?KTP Mandor.*?ktp-qa/);
 const pic={bytes:new Uint8Array([7]),extension:'png' as const,width:100,height:50};
 const pp=[{kind:'paragraph' as const,runs:[{text:'Project Plan QA'}]}];
 const assets=new Map([[t.id,{receipt:pic,baFiles:[pic],mandor:[pic,pic] as [typeof pic,typeof pic]}]]);
 const parts=docxParts(createDocumentPackageDocx(s,c,pp,logo,new Map(),assets)),xml=parts['word/document.xml'];
 assert.match(xml,/REKONSILIASI MATERIAL.*PEMAKAIAN DAN PENGEMBALIAN.*KELENGKAPAN EVIDEN MANDOR.*Lampiran BA Kelengkapan Eviden.*Kuitansi pembayaran.*Halaman Depan Buku Tabungan.*KTP Mandor/);
 assert.equal((xml.match(/<w:sectPr\b/g)??[]).length,17);
 assert.equal(Object.keys(parts).filter(name=>name.includes('/media/eviden-')).length,4);
 s.role='Finance';
 assert.doesNotMatch(render(),/bank-qa|ktp-qa|Halaman Depan Buku Tabungan/);
 assert.doesNotMatch(docxParts(createDocumentPackageDocx(s,c,pp,logo,new Map(),assets))['word/document.xml'],/KTP Mandor/);
});

test('merge rejects malformed/unbounded/external packages and filenames cannot escape download path',()=>{
 assert.throws(()=>mergeDocx([]),/terlalu besar/);assert.throws(()=>mergeDocx([new Uint8Array(4)]),/Ukuran/);
 const pkg=ooxmlZip({'word/document.xml':'<w:document><w:body><w:p/><w:sectPr></w:sectPr></w:body></w:document>','word/_rels/document.xml.rels':'<Relationships><Relationship Id="rId1" Type="image" Target="https://invalid.test" TargetMode="External"/></Relationships>'});
 assert.throws(()=>mergeDocx([pkg]),/eksternal/);
 assert.doesNotMatch(documentPackageFilename('../../\\bad:*?"|<>\u0000','docx'),/[\\/:*?"|<>\u0000]/);
 assert.ok(documentPackageFilename('X'.repeat(500),'docx').length<150);
});

test('all three approved payments include their own saved kasbon; no additional withholding or recipient substitution',()=>{
 const {s,c}=setup(),third={...structuredClone(c.current),id:'third-current',number:3};
 c.current.type='Parsial';s.terms.push(third);c.bapp.termId=third.id;
 const context=documentPackage(s,c.bapp.id),kasbons=new Map<string,KasbonData>();
 context.project.branch='MATARAM';
 for(const t of context.terms)t.barp={...historicalBarp(context.deal,context.spk),date:'2026-11-16',place:'OLD CITY'};
 for(const t of context.terms)kasbons.set(t.id,{templateVersion:3,costCenter:'CC-QA',wbs:'WBS-QA',activity:'ACTIVITY-QA',place:'Surabaya',date:'2026-11-16',evp:'EVP-QA',businessSupport:'',rows:[{accountCode:'1',accountName:'Jasa',text:'PAYMENT-'+t.number,amount:'123456'}],payee:{nik:'',accountNumber:'ACCOUNT-'+t.number,accountName:'PAYEE-'+t.number,bank:'BANK-QA'},mandor:'MANDOR-QA',unit:'Konstruksi',project:context.project.name,projectCode:context.project.projectCode,ppNo:context.project.no,spkNo:context.spk.no,termNumber:t.number,termType:t.type,amount:123456,signers:{},issuer:'ADMIN-QA'});
 const before=JSON.stringify([...kasbons]),parts=docxParts(createDocumentPackageDocx(s,context,[{kind:'paragraph',runs:[{text:'PROJECT PLAN'}]}],logo,kasbons)),xml=parts['word/document.xml'];
 assert.equal((xml.match(/<w:sectPr\b/g)??[]).length,16);
 assert.equal((xml.match(/Pengajuan Kasbon Project/g)??[]).length,3);
 assert.equal((xml.match(/MATARAM, \d+ November 2026/g)??[]).length,6);
 assert.match(xml,/Surabaya, 16 November 2026/); // Kasbon was not included in the requested city change.
 for(const n of [1,2,3]){assert.match(xml,new RegExp('ACCOUNT-'+n));assert.match(xml,new RegExp('PAYMENT-'+n));}
 assert.doesNotMatch(xml,/APPROVED|PPh|2,5%/);assert.equal(JSON.stringify([...kasbons]),before);
 for(const section of xml.matchAll(/<w:sectPr\b[\s\S]*?<\/w:sectPr>/g)){
   const kinds=[...section[0].matchAll(/<w:headerReference\b[^>]*w:type="([^"]+)"/g)].map(m=>m[1]);assert.equal(kinds.length,new Set(kinds).size);
 }
});

test('new payment detail shows kasbon before seven approvals and actual transfer/lunas/APM optional independently from scans',()=>{
 const s=seed('E'),t=s.terms[0];t.workflowVersion=3;t.paymentFlow='kasbon-settlement-v2';t.approvals=[];t.status='Draft';t.apmStatus='Belum Terbit';t.apm='';t.paid=0;delete t.kasbon;
 let steps=paymentFlowSteps(t);assert.deepEqual(steps.map(s=>s.label),['Kasbon Admin','7 Approval','Bukti Transfer','Tandai Lunas']);assert(!steps[0].done);assert(!steps[3].done);
 t.status='Disetujui';t.kasbon={id:'k',version:1,amount:100,issuedAt:'2026-11-16T00:00:00Z',issuedBy:'admin'};
 const roles=approvalRoles(t);t.approverUserIds=Object.fromEntries(roles.map((r,i)=>[r,'user-'+i]));t.approvals=roles.map((role,i)=>({role,userId:'user-'+i,actorName:'Actor '+i,at:'2026-11-16T00:00:00Z',decision:'Setujui',note:'',kasbonId:'k'}));
 steps=paymentFlowSteps(t);assert(steps[1].done);assert(!steps[2].done);
 t.transferProof={id:'proof',kasbonId:'k'} as Term['transferProof'];t.financePayment={status:'Dibayar',kasbonId:'k',transferFileId:'proof',settledAt:'2026-11-16T01:00:00Z',settledBy:'finance'};t.apm='';t.paid=100;
 const html=renderToStaticMarkup(createElement(PaymentFlowOverview,{t}));assert.match(html,/Lunas · APM belum diisi \(opsional\)/);assert.match(html,/pembayaran tidak menunggu upload berkas/);
 const p=s.projects[0];p.contractBundle={version:1,submissions:[]};const plan=renderToStaticMarkup(createElement(ProjectFlowOverview,{s,p}));assert.match(plan,/PP \+ BA KH \+ SPK satu pengajuan/);assert.match(plan,/5 Approval/);
});

test('List Payment contains no gradient and export remains lazy without new backend requests',()=>{
 const css=readFileSync(new URL('../../resources/js/area3/finance-payment-list.css',import.meta.url),'utf8');assert.doesNotMatch(css,/gradient\(/);assert.match(css,/background:var\(--surface,#fff\)/);
 const source=readFileSync(new URL('../../resources/js/area3/document-package-ui.tsx',import.meta.url),'utf8');assert.match(source,/await import|import\('\.\/document-package-docx'\)/);assert.match(source,/documents_only=1/);assert.match(source,/cache:'no-store'/);assert.doesNotMatch(source,/localStorage|savePrivateDocument|mutate\(/);
});

test('complete package includes an actual Partial BAPP and appendix for its exact term without inventing missing legacy BAPPs',()=>{
 const {s,c}=setup(),partial=c.terms[0];partial.completionFlow='bapp-each-payment-v2';
 const source={spkId:partial.spkId,type:partial.type,actuals:partial.actuals,barp:partial.barp??null,moneyPolicy:partial.moneyPolicy??null};
 s.bapps.push({id:'partial-bapp',termId:partial.id,no:'BAPP-PARTIAL-QA',status:'Sah',completionPolicy:'barp-each-payment-v2',source,attestedBy:'admin-qa',attestedAt:'2026-11-19T00:00:00Z',evidence:'',released:{},releaseHistory:[]});
 const context=documentPackage(s,c.bapp.id),html=renderToStaticMarkup(createElement(DocumentPackageContents,{s,c:context}));assert.equal((html.match(/class="document-package-part"/g)??[]).length,13);
 const xml=docxParts(createDocumentPackageDocx(s,context,[{kind:'paragraph',runs:[{text:'PROJECT PLAN'}]}],logo))['word/document.xml'];assert.equal((xml.match(/<w:sectPr\b/g)??[]).length,13);
 s.bapps[1].status='Draft';assert.throws(()=>documentPackage(s,c.bapp.id),/BA PP tiap pengajuan/);
});

test('paid Partial stages export exact selected lineage through that stage, with current BAPP date and net kasbon unchanged',async()=>{
 const {paidPackageFixture}=await import('./helpers/paid-package-fixture');
 for(const number of [1,2] as const)for(const operation of [false,true]){
  const {s,t,b,kasbons}=paidPackageFixture(number,operation),before=JSON.stringify(s),context=documentPackage(s,b.id);
  assert.equal(context.current.id,t.id);assert.deepEqual(context.terms.map(t=>t.number),number===1?[1]:[1,2]);
  const action=renderToStaticMarkup(createElement(DocumentPackageButton,{s,bappId:b.id}));assert.match(action,/Unduh semua dokumen/);
  const html=renderToStaticMarkup(createElement(DocumentPackageContents,{s,c:context,kasbons}));assert.match(html,/23 November 2026/);assert.match(html,/PAYMENT-STAGE-1/);if(number===1)assert.doesNotMatch(html,/PAYMENT-STAGE-2/);
  const parts=docxParts(createDocumentPackageDocx(s,context,[{kind:'paragraph',runs:[{text:'PROJECT PLAN QA'}]}],logo,kasbons)),xml=parts['word/document.xml'];
  assert.equal((xml.match(/<w:sectPr\b/g)??[]).length,5+5*number);assert.match(xml,/23 November 2026/);assert.match(xml,/ACCOUNT-STAGE-1/);if(number===1)assert.doesNotMatch(xml,/ACCOUNT-STAGE-2|PAYMENT-STAGE-2/);
  assert.doesNotMatch(xml,/APPROVED|DRAF —|PPh|2,5%/);assert.equal(JSON.stringify(s),before);
  assert.match(documentPackageFilename(context.project.no,'docx',t),new RegExp('_Termin-'+number+'\\.docx$'));
 }
});

test('early package ignores payment/proof/decision progress but keeps Sah parents, current sources and editable-return guards',async()=>{
 const {paidPackageFixture}=await import('./helpers/paid-package-fixture');
 const allowed=[(f:ReturnType<typeof paidPackageFixture>)=>{f.t.financePayment!.status='Diverifikasi';delete f.t.financePayment!.settledAt;},(f:ReturnType<typeof paidPackageFixture>)=>{f.t.paid=0;},(f:ReturnType<typeof paidPackageFixture>)=>{f.t.paid--;},(f:ReturnType<typeof paidPackageFixture>)=>{f.t.transferProof!.kasbonId='stale';},(f:ReturnType<typeof paidPackageFixture>)=>{f.t.approvals.pop();},(f:ReturnType<typeof paidPackageFixture>)=>{f.t.approvals[0].kasbonId='stale';}];
 for(const edit of allowed){const f=paidPackageFixture();edit(f);const before=JSON.stringify(f.s);assert.match(renderToStaticMarkup(createElement(DocumentPackageButton,{s:f.s,bappId:f.b.id})),/Unduh semua dokumen/);assert.equal(documentPackage(f.s,f.b.id).current.id,f.t.id);assert.equal(JSON.stringify(f.s),before);}
 const blocked=[(f:ReturnType<typeof paidPackageFixture>)=>{f.p.status='Cancel';},(f:ReturnType<typeof paidPackageFixture>)=>{f.b.status='Draft';},(f:ReturnType<typeof paidPackageFixture>)=>{f.t.barp!.date='2026-11-24';},(f:ReturnType<typeof paidPackageFixture>)=>{f.t.status='Dikembalikan';},(f:ReturnType<typeof paidPackageFixture>)=>{f.t.status='Ditolak';},(f:ReturnType<typeof paidPackageFixture>)=>{f.d.status='Draft';},(f:ReturnType<typeof paidPackageFixture>)=>{f.v.status='Draft';},(f:ReturnType<typeof paidPackageFixture>)=>{delete f.t.barpAttestation;},(f:ReturnType<typeof paidPackageFixture>)=>{f.b.termId='other';}];
 for(const edit of blocked){const f=paidPackageFixture();edit(f);assert.equal(renderToStaticMarkup(createElement(DocumentPackageButton,{s:f.s,bappId:f.b.id})), '');assert.throws(()=>documentPackage(f.s,f.b.id));}
});

test('both units export selected Partial or Final at Sah BAPP before any approval or kasbon, without changing state',async()=>{
 const {paidPackageFixture}=await import('./helpers/paid-package-fixture');const {bappBasis}=await import('../../resources/js/area3/bapp-workflow');
 for(const operation of [false,true])for(const type of ['Parsial','Final'] as const)for(const status of ['Draft','Diajukan','Disetujui'] as const){
  const {s,t,b}=paidPackageFixture(1,operation);t.type=type;t.status=status;t.paid=0;t.approvals=[];t.history=[];delete t.kasbon;delete t.transferProof;delete t.financePayment;
  b.source=structuredClone(bappBasis(t));t.barpAttestation!.source=structuredClone(bappBasis(t));const before=JSON.stringify(s);
  const c=documentPackage(s,b.id);const detail=renderToStaticMarkup(createElement(BappDetail,{s,id:b.id}));assert.match(detail,/Unduh semua dokumen/);assert.deepEqual(c.terms.map(x=>x.id),[t.id]);assert.match(renderToStaticMarkup(createElement(DocumentPackageButton,{s,bappId:b.id})),/Unduh semua dokumen/);
  const html=renderToStaticMarkup(createElement(DocumentPackageContents,{s,c}));assert.match(html,/Lampiran BA PP/);assert.doesNotMatch(html,/Form Kasbon|APPROVED|DRAF —/);
  const xml=docxParts(createDocumentPackageDocx(s,c,[{kind:'paragraph',runs:[{text:'PP QA'}]}],logo))['word/document.xml'];assert.equal((xml.match(/<w:sectPr\b/g)??[]).length,9);assert.doesNotMatch(xml,/APPROVED|DRAF —/);assert.equal(JSON.stringify(s),before);
 }
});

test('early selected stage retains existing active kasbon and excludes future/sibling payments; stale BAPP cannot use paid sibling',async()=>{
 const {paidPackageFixture}=await import('./helpers/paid-package-fixture');const f=paidPackageFixture(2,true);f.t.status='Diajukan';f.t.approvals=f.t.approvals.slice(0,5);f.t.paid=0;delete f.t.transferProof;delete f.t.financePayment;
 const before=JSON.stringify(f.s),c=documentPackage(f.s,f.b.id);assert.deepEqual(c.terms.map(t=>t.number),[1,2]);
 const xml=docxParts(createDocumentPackageDocx(f.s,c,[{kind:'paragraph',runs:[{text:'PP QA'}]}],logo,f.kasbons))['word/document.xml'];assert.match(xml,/PAYMENT-STAGE-1/);assert.match(xml,/PAYMENT-STAGE-2/);assert.doesNotMatch(xml,/APPROVED/);assert.equal(JSON.stringify(f.s),before);
 assert.throws(()=>createDocumentPackageDocx(f.s,c,[],logo,new Map()),/Kasbon aktif/);
 f.b.status='Draft';assert.equal(renderToStaticMarkup(createElement(DocumentPackageButton,{s:f.s,bappId:f.b.id})), '');assert.throws(()=>documentPackage(f.s,f.b.id),/disahkan/);
 const legacy=setup();legacy.c.current.apmStatus='Belum Terbit';legacy.c.current.paid=0;assert.equal(documentPackage(legacy.s,legacy.c.bapp.id).current.type,'Final');
});
