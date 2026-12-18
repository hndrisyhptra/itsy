import {ifDate,ifMoney,type IfProjectForm} from './if-project-content';

export const ifRecapTitle='REKAP PERTANGGUNGAN IMPREST FUND PROJECT *)';
export const ifMainColumns=[
  'No.\nUrut','TANGGAL','No.\nKuitansi','URAIAN','ID PROJECT','No.\nAkun','NILAI\nPERTANGGUNGAN',
  'PPN\n(Disetor Mitra)','NILAI\nKUITANSI','PPh 21, 23\nPPh 4(2) *)','BAYAR\nKE MITRA',
];
export const ifMainColumnNumbers=['1','2','3','4','5','6','7','8','9=7+8','10','11=9-10'];
export const ifMainWidths=[5.65,8.7,4.3,21.9,9,7.3,8.75,5.75,9.5,7.9,11.25];
export const ifRecapWidths=[7,16,11,14,9,15,12,16];
export const ifRecapColumns=['No.','ID PROJECT','AKUN','JUMLAH','PPN','NILAI KUITANSI','PPh','BAYAR KE MITRA'];

export function ifRecapMoneyCells(gross:number,pph:number,net:number,total=false) {
  return [ifMoney(gross),total?'–':'',ifMoney(gross),pph?ifMoney(pph):total?'–':'',ifMoney(net)];
}

export function ifRecapSignatures(form:IfProjectForm) {
  const dateLine=[form.place,ifDate(form.date)].filter(Boolean).join(', ');
  return ['Mengetahui','Mengetahui\nPemilik Anggaran,',dateLine+'\nDibuat/Diajukan oleh,','Menyetujui,','Mengetahui','Mengetahui\nPengelola IF'];
}

export const ifDetailLayouts={
  pertanggungan:{title:'PERTANGGUNGAN IF PROJECT',widths:[5,45,16,17,17],columns:['NO','KETERANGAN','DPP','PPh','JUMLAH']},
  'perincian-nota':{title:'Perincian Nota Jasa Swakelola',widths:[4,13,13,29,13,13,15],columns:['No.','TANGGAL','URAIAN','KETERANGAN','DPP','PPh','JUMLAH']},
};
