import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {receiptDefaults,validReceipt} from '../../resources/js/area3/receipt-content';
import {ReceiptDocument} from '../../resources/js/area3/receipt-document';
import {Receipt} from '../../resources/js/area3/receipt';
import {createReceiptDocx,createReceiptEvidenceDocx,receiptWordFilename} from '../../resources/js/area3/receipt-docx';
import {docxParts} from './helpers/docx-parts';
import {paidPackageFixture} from './helpers/paid-package-fixture';

test('receipt uses the selected payment amount and refreshes the automatic words when the nominal is corrected',()=>{
  const {p,d,v,t}=paidPackageFixture();
  t.kasbon={id:'kasbon-qa',version:1,amount:1400050,issuedBy:'QA',issuedAt:'2026-10-19'};
  const form=receiptDefaults(p,d,v,t);
  const document=()=>renderToStaticMarkup(createElement(ReceiptDocument,{form}));
  assert.equal(form.number,'');
  assert.equal(form.amount,1400050);
  assert.equal(form.mandor,d.mandor);
  assert.match(document(),/PT TELKOM AKSES/);
  assert.match(document(),/Pembayaran Swakelola/);
  assert.match(document(),/1\.400\.050/);
  assert.match(document(),/satu juta empat ratus ribu lima puluh rupiah/);
  form.amount=123.25;
  assert.ok(validReceipt(form));
  assert.match(document(),/seratus dua puluh tiga rupiah dua puluh lima sen/);
  form.number='INV-QA'; form.words='Terbilang dikoreksi';
  assert.match(document(),/INV-QA.*Terbilang dikoreksi/);
});

test('the evidence trigger only appears after the receipt is saved',()=>{
  const {s,p,d,v,t}=paidPackageFixture();
  s.role='Admin Konstruksi';
  const render=(evidence=false)=>renderToStaticMarkup(createElement(Receipt,{s,id:t.id,evidence}));
  assert.doesNotMatch(render(),/Lanjut ke Eviden/);
  assert.match(render(true),/Simpan kuitansi terlebih dahulu/);
  t.receipt=receiptDefaults(p,d,v,t);
  assert.match(render(),/Lanjut ke Eviden KTP dan Buku Tabungan/);
});

test('receipt artwork keeps the reference frame, rotated PMO block and live payment fields',()=>{
  const {p,d,v,t}=paidPackageFixture();
  const form={...receiptDefaults(p,d,v,t),number:'QA-017',amount:8500000,words:'Terbilang QA',approver:'Penyetuju QA',approverTitle:'Jabatan QA'};
  const preview=renderToStaticMarkup(createElement(ReceiptDocument,{form}));
  assert.match(preview,/rotate\(-90\).*Mengetahui \/ Menyetujui.*receipt-approval-signer.*rotate\(-90\).*Penyetuju QA/);
  assert.match(preview,/receipt-frame-pattern/);
  assert.match(preview,/M641 662H936L897 709H600Z/);
  for(const text of ['QA-017','Terbilang QA','8.500.000','Materai','Penyetuju QA','Jabatan QA'])assert.ok(preview.includes(text),text);
});

test('receipt Word embeds the preview artwork at full landscape content width without distorting it',()=>{
  const {v,t}=paidPackageFixture();
  const parts=docxParts(createReceiptDocx({bytes:new Uint8Array([8,9]),extension:'png',width:3240,height:1528}));
  const xml=parts['word/document.xml'];
  assert.match(xml,/w:orient="landscape"/);
  const extent=xml.match(/<wp:extent cx="(\d+)" cy="(\d+)"/);
  assert.ok(extent);
  assert.equal(Number(extent[1]),9540240);
  assert.ok(Math.abs(Number(extent[2])-9540240*1528/3240)<1);
  assert.match(xml,/name="Kuitansi pembayaran".*r:embed="rIdEvidence1"/);
  assert.equal(parts['word/media/eviden-1.png'],'\x08\x09');
  assert.match(receiptWordFilename(v,t),/^Kuitansi.*\.docx$/);
});

test('Mandor evidence Word embeds the bank-book and KTP images on two pages in preview order',()=>{
  const {v,t}=paidPackageFixture();
  const parts=docxParts(createReceiptEvidenceDocx([
    {bytes:new Uint8Array([1]),extension:'png',width:900,height:1800},
    {bytes:new Uint8Array([2]),extension:'jpeg',width:1200,height:900},
  ]));
  const xml=parts['word/document.xml'];
  assert.match(xml,/Halaman Depan Buku Tabungan.*r:embed="rIdEvidence1".*<w:pageBreakBefore\/>.*KTP Mandor.*r:embed="rIdEvidence2"/);
  assert.match(xml,/w:orient="portrait"/);
  assert.equal(parts['word/media/eviden-1.png'],'\x01');
  assert.equal(parts['word/media/eviden-2.jpeg'],'\x02');
  assert.match(receiptWordFilename(v,t,true),/^Eviden-Mandor.*\.docx$/);
});
