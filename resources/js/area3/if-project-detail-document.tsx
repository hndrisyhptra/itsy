import {ifDate} from './if-project-content';
import {ifDetailMoney,type IfDetailKind,type ifDetailValues} from './if-project-detail-content';
import {ifDetailLayouts} from './if-project-layout';

export function IfProjectDetailDocument({kind,data}:{kind:IfDetailKind;data:ReturnType<typeof ifDetailValues>}) {
  const nota=kind==='perincian-nota',{fields:f}=data;
  const layout=ifDetailLayouts[kind];
  const amount=(value:number,rupiah=false)=><td className="if-money">{rupiah&&<span className="if-rupiah">Rp</span>}{ifDetailMoney(value)}</td>;
  const pph=(value:number)=>data.knownTax?amount(value,!nota):<td className="if-money">–</td>;
  const date=[f.place,ifDate(f.date)].filter(Boolean).join(', ');
  return <article className={`document if-project-document if-detail-document${nota?' if-detail-nota':''}`}>
    <header>
      <h2>{layout.title}</h2>
      {!nota&&<div>{f.area}</div>}
      <div>PEKERJAAN : {f.project}</div>
      {!nota&&<div>ID PROJECT : {f.projectId}</div>}
    </header>
    <div className="if-project-scroll">
      <table aria-label={nota?'Perincian Nota':'Pertanggungan IF Project'}>
        <colgroup>{layout.widths.map((width,i)=><col key={i} style={{width:width+'%'}}/>)}</colgroup>
        <thead><tr>{layout.columns.map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{data.lines.map((line,i)=><tr key={i}><td>{i+1}</td>{nota&&<><td>{ifDate(line.dateValue)}</td><td>{line.category}</td></>}
          <td className="if-description">{line.description}</td>{amount(line.gross,!nota)}{pph(line.pph)}{amount(line.net,true)}
        </tr>)}</tbody>
        <tfoot><tr><th scope="row" colSpan={nota?4:2}>TOTAL</th>{amount(data.gross,!nota)}{pph(data.tax)}{amount(data.net,!nota)}</tr></tfoot>
      </table>
    </div>
    {!nota&&<p className="if-detail-words">Terbilang : ({data.words})</p>}
    <div className="if-detail-signatures">
      <section><b>Menyetujui,</b><div className="if-project-wet-signature"/><strong>{f.approverName}</strong><b>{f.approverTitle}</b></section>
      <section><b>{date}<br/>Pembuat Rincian</b><div className="if-project-wet-signature"/><strong>{f.makerName}</strong><b>{f.makerTitle}</b></section>
    </div>
  </article>;
}
