const font = '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/>';

/** Change only the font family in generated Word parts, including theme-based fonts. */
export function documentTypography(path:string,xml:string):string {
  if(!path.startsWith('word/')||!path.endsWith('.xml'))return xml;
  const result=xml.replace(/<w:rFonts\b[^>]*\/>/g,font);
  // The merged styles part may omit document defaults. Add the font without setting a size.
  if(/<w:styles\b/.test(result)&&!/<w:docDefaults\b/.test(result)){
    return result.replace(/(<w:styles\b[^>]*>)/,`$1<w:docDefaults><w:rPrDefault><w:rPr>${font}</w:rPr></w:rPrDefault></w:docDefaults>`);
  }
  return result;
}
