import {ifDate,ifSignerSlots,type IfProjectForm, type ifProjectLines} from './if-project-content';
import {ifRecapTitle,ifMainColumns,ifMainColumnNumbers,ifMainWidths,ifRecapWidths,ifRecapColumns,ifRecapMoneyCells,ifRecapSignatures} from './if-project-layout';

export function IfProjectDocument({form,data}:{form:IfProjectForm;data:ReturnType<typeof ifProjectLines>}) {
  const moneyCells=(gross:number,pph:number,net:number,total=false)=>ifRecapMoneyCells(gross,pph,net,total).map((value,i)=><td className="if-money" key={i}>{value}</td>);
  const captions=ifRecapSignatures(form);
  return <article className="document if-project-document">
    <header><b>PT. TELKOM AKSES<br/>FINANCE AREA III</b><h2>{ifRecapTitle}</h2></header>
    <dl className="if-project-fields">
      <dt>Unit Kerja</dt><dd>{form.unit}</dd><dt>Cost Center</dt><dd>{form.costCenter}</dd><dt>Nama Project</dt><dd>{form.project}</dd>
    </dl>
    <div className="if-project-scroll">
      <table className="if-project-main" aria-label="Rincian pertanggungan IF Project">
        <colgroup>{ifMainWidths.map((width,i)=><col key={i} style={{width:width+'%'}}/>)}</colgroup>
        <thead><tr>{ifMainColumns.map(label=><th key={label} scope="col">{label}</th>)}</tr><tr>{ifMainColumnNumbers.map(number=><th key={number}>{number}</th>)}</tr></thead>
        <tbody>{data.lines.map((row,i)=><tr key={i}>
          <td>{i+1}</td><td>{row.date}</td><td>{row.number}</td><td className="if-description">{row.description}</td>
          <td>{row.projectId}</td><td>{row.account}</td>{moneyCells(row.gross,row.pph,row.net)}
        </tr>)}</tbody>
        <tfoot><tr><th colSpan={6} scope="row">JUMLAH</th>{moneyCells(data.gross,data.tax,data.net,true)}</tr></tfoot>
      </table>
      <div className="if-project-after">
        <dl className="if-project-fields">
          <dt>No. Dokumen</dt><dd>{form.number}</dd><dt>Berkas diterima tanggal</dt><dd>{ifDate(form.received)}</dd>
          <dt>Berkas lengkap tanggal</dt><dd>{ifDate(form.completed)}</dd>
        </dl>
        <table aria-label="Rekap IF Project">
          <caption>REKAP:</caption>
          <colgroup>{ifRecapWidths.map((width,i)=><col key={i} style={{width:width+'%'}}/>)}</colgroup>
          <thead><tr>{ifRecapColumns.map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody><tr><td>1</td><td>{data.projectId}</td><td>{data.account}</td>{moneyCells(data.gross,data.tax,data.net,true)}</tr></tbody>
          <tfoot><tr><th colSpan={3} scope="row">JUMLAH</th>{moneyCells(data.gross,data.tax,data.net,true)}</tr></tfoot>
        </table>
      </div>
    </div>
    <div className="if-project-signatures">{ifSignerSlots.map((slot,i)=><section key={slot}>
      <strong>{captions[i]}</strong><div className="if-project-wet-signature"/><b>{form.signers[slot].name}</b><strong>{form.signers[slot].title}</strong>
    </section>)}</div>
    <p className="if-project-doc-number"><strong>DOC ID :</strong> {form.docId}</p>
  </article>;
}
