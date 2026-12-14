/** Shared physical-document typography. Word sizes are half-points; 22 = 11 pt. */
export const DOCUMENT_FONT = 'Calibri';
export const DOCUMENT_FONT_HALF_POINTS = 22;
const font = '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/>';
const sizes = '<w:sz w:val="22"/><w:szCs w:val="22"/>';

/** One pass over generated Word formatting only; retain text, grids, signatures and relationships. */
export function documentTypography(path:string,xml:string):string {
  if(!path.startsWith('word/')||!path.endsWith('.xml'))return xml;
  let result=xml.replace(/<w:(rFonts|szCs|sz|spacing)\b[^>]*\/>/g,(tag,kind:string)=>{
    if(kind==='rFonts')return font;
    if(kind==='sz'||kind==='szCs')return `<w:${kind} w:val="22"/>`;
    // Small exact line heights from compact templates must not clip the larger font.
    const value=tag.match(/\bw:line="(\d+)"/);
    return /\bw:lineRule="exact"/.test(tag)&&value&&Number(value[1])>0&&Number(value[1])<264
      ?tag.replace(/\bw:line="\d+"/,'w:line="264"'):tag;
  });
  // Merged packages isolate source styles and therefore need their own base defaults.
  if(/<w:styles\b/.test(result)&&!/<w:docDefaults\b/.test(result)){
    result=result.replace(/(<w:styles\b[^>]*>)/,`$1<w:docDefaults><w:rPrDefault><w:rPr>${font}${sizes}</w:rPr></w:rPrDefault></w:docDefaults>`);
  }
  return result;
}
