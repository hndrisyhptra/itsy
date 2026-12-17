import {barmClosing,barmDocumentData,barmGridHeaders,barmGridWidths,barmObjectHeaders,barmObjectWidths,barmResultKeys,barmResultFields,barmResultValues,barmReturnHeaders,barmReturnNote,barmSections,barmTitle,materialSigners,barmVolumeText,type BarmDraft,type BarmSource,type MaterialSignerSlot} from './barm-content';

export function BarmStageHeader({stage,returns=false,actions=false}:{stage:string;returns?:boolean;actions?:boolean}) {
  return <thead><tr>{barmGridHeaders.map(label=><th key={label} rowSpan={2} scope="col">{label}</th>)}<th colSpan={4} scope="colgroup" className="barm-stage">{stage}</th>{actions&&<th rowSpan={2} scope="col">Aksi</th>}</tr>
    <tr>{(returns?barmReturnHeaders:barmResultKeys.map(key=>barmResultFields[key]).concat('Keterangan')).map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>;
}

export function BarmMaterialRows({materials,offset=0}:{materials:BarmSource['materials'];offset?:number}) {
  return <tbody>{materials.length?materials.map((row,i)=><tr key={row.rowId}>
    <td>{offset+i+1}</td><td>{row.code}</td><td>{row.unit}</td>
    {barmResultValues(row).map((value,j)=><td key={j}>{value}</td>)}<td>{row.remarks}</td>
  </tr>):<BlankRow/>}</tbody>;
}

function BlankRow() {
  return <tr>{barmGridWidths.map((_,i)=><td key={i}></td>)}</tr>;
}

export function MaterialDocumentOpening({title,data}:{title:string;data:ReturnType<typeof barmDocumentData>}) {
  const {project,jobType,mandor}=data.values;
  return <><h2>{title}</h2>
    <dl className="barm-letter-heading"><dt>Nama Proyek</dt><dd>{project}</dd><dt>Jenis Pekerjaan</dt><dd>{jobType}</dd><dt>Nama</dt><dd>{mandor}</dd></dl>
    <p>{data.opening.map((run,i)=>run.bold?<b key={i}>{run.text}</b>:run.text)}</p></>;
}

export function MaterialDocumentSignatures({source,draft,dateLine,bappm=false}:{source:BarmSource;draft:BarmDraft;dateLine:string;bappm?:boolean}) {
  const signers=materialSigners(source,draft),slots:MaterialSignerSlot[]=bappm?['waspang','mandor','inventory','head']:['waspang','mandor','head'];
  const dated=bappm?'inventory':'mandor';
  return <div className="barm-letter-signatures">{slots.map(slot=>{
    const signer=signers[slot];
    return <section key={slot} className={slot==='head'?'barm-head-signature':undefined}>
      {slot!=='head'&&<p className="barm-sign-date">{slot===dated?dateLine:'\u00a0'}</p>}
      <b>{slot==='head'&&<>Mengetahui / Menyetujui<br/></>}{signer.title}</b>
      <div className="barm-wet-signature"/><strong>{signer.name}</strong>{signer.nik&&<div>NIK: {signer.nik}</div>}
    </section>;
  })}</div>;
}

export function BarmDocument({source,draft}:{source:BarmSource;draft:BarmDraft}) {
  const data=barmDocumentData(source,draft),{work,location,remarks}=data.values;
  const grid=<colgroup>{barmGridWidths.map((width,i)=><col key={i} style={{width:width+'%'}}/>)}</colgroup>;
  return <article className="document barm-document" aria-label={barmTitle}>
    <MaterialDocumentOpening title={barmTitle} data={data}/>
    <ol className="barm-letter-sections">
      <li><h3>{barmSections[0]}</h3><p>{data.scopeText}</p>
        <table className="barm-object-table"><colgroup>{barmObjectWidths.map((width,i)=><col key={i} style={{width:width+'%'}}/>)}</colgroup>
          <thead><tr>{barmObjectHeaders.map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody><tr><td>1</td><td>{work}</td><td>{location}</td><td>{remarks}</td></tr></tbody></table>
        <p>{data.scopeClosing}</p>
      </li>
      <li><h3>{barmSections[1]}</h3><p>{data.resultText}</p>
        <table className="barm-data-table" aria-label="Hasil Rekonsiliasi">{grid}<BarmStageHeader stage={source.stage}/><BarmMaterialRows materials={data.results}/></table>
        <p>{barmReturnNote}</p>
      </li>
      <li><h3>{barmSections[2]}</h3><p>{data.returnText}</p>
        <table className="barm-data-table" aria-label="Pengembalian Material">{grid}<BarmStageHeader stage={source.stage} returns/>
          <tbody>{data.returns.length?data.returns.map((row,i)=><tr key={row.rowId}>
            <td>{i+1}</td><td>{row.code}</td><td>{row.unit}</td><td>{barmVolumeText(row.withdrawn)}</td><td>{barmVolumeText(row.used)}</td><td>{barmVolumeText(row.remaining)}</td><td>{row.rfc}</td>
          </tr>):<BlankRow/>}</tbody></table>
      </li>
    </ol>
    <p className="barm-letter-closing">{barmClosing}</p>
    <MaterialDocumentSignatures source={source} draft={draft} dateLine={data.dateLine}/>
  </article>;
}
