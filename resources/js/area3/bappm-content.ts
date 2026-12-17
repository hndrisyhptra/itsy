import {barmDocumentData,barmResultFields,barmResultKeys,barmResultValues,barmVolumeText,type BarmDraft,type BarmSource} from './barm-content';

export const bappmTitle='BERITA ACARA PEMAKAIAN DAN PENGEMBALIAN BARANG MATERIAL (BAPPM)';
export const bappmGridWidths=[4.25,21.75,12,13.5,11.25,11.75,8.5,17];
export const bappmResultHeaders=[...barmResultKeys.map(key=>barmResultFields[key]),'Pengembalian','Keterangan'];

export function bappmDocumentData(source:BarmSource,draft:BarmDraft) {
  const data=barmDocumentData(source,draft);
  const returned=new Map(data.returns.map(row=>[row.rowId,row.remaining]));
  const rows=data.results.map((row,i)=>[String(i+1),row.code,row.unit,...barmResultValues(row),
    barmVolumeText(returned.get(row.rowId)??null)||'–',row.remarks]);
  return {...data,rows};
}
