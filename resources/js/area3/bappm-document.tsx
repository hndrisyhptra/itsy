import {barmGridHeaders,barmReturnNote,type BarmDraft,type BarmSource} from './barm-content';
import {bappmDocumentData,bappmGridWidths,bappmResultHeaders,bappmTitle} from './bappm-content';
import {MaterialDocumentOpening,MaterialDocumentSignatures} from './barm-document';

export function BappmDocument({source,draft}:{source:BarmSource;draft:BarmDraft}) {
  const data=bappmDocumentData(source,draft);
  const rows=data.rows.length?data.rows:[bappmGridWidths.map(()=>'')];
  return <article className="document barm-document bappm-document" aria-label={bappmTitle}>
    <MaterialDocumentOpening title={bappmTitle} data={data}/>
    <div className="bappm-material-table">
      <table className="barm-data-table" aria-label="Pemakaian dan Pengembalian Material">
        <colgroup>{bappmGridWidths.map((width,i)=><col key={i} style={{width:width+'%'}}/>)}</colgroup>
        <thead><tr>{barmGridHeaders.map(label=><th key={label} rowSpan={2} scope="col">{label}</th>)}
          <th colSpan={5} scope="colgroup" className="barm-stage">{source.stage}</th></tr>
          <tr>{bappmResultHeaders.map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{rows.map((row,i)=><tr key={i}>{row.map((value,j)=><td key={j}>{value}</td>)}</tr>)}</tbody>
      </table>
      <p>{barmReturnNote}</p>
    </div>
    <MaterialDocumentSignatures source={source} draft={draft} dateLine={data.dateLine} bappm/>
  </article>;
}
