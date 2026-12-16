// Pembuat file .xlsx kecil tanpa library (zip tanpa kompresi + XML).
window.RVXlsx = (() => {
  const enc = new TextEncoder();
  const T = (() => { const t = []; for(let n = 0; n < 256; n++){ let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })();
  const crc = b => { let c = -1; for(let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0 };
  function zip(files){
    const parts = [], dir = []; let off = 0;
    const head = a => { const b = []; a.forEach(([v, n]) => { for(let i = 0; i < n; i++) b.push((v >>> (8 * i)) & 255) }); return new Uint8Array(b) };
    for(const [name, text] of files){
      const nm = enc.encode(name), d = enc.encode(text), c = crc(d);
      const l = head([[0x04034b50,4],[20,2],[0x800,2],[0,2],[0,2],[33,2],[c,4],[d.length,4],[d.length,4],[nm.length,2],[0,2]]);
      parts.push(l, nm, d);
      dir.push(head([[0x02014b50,4],[20,2],[20,2],[0x800,2],[0,2],[0,2],[33,2],[c,4],[d.length,4],[d.length,4],[nm.length,2],[0,2],[0,2],[0,2],[0,2],[0,4],[off,4]]), nm);
      off += l.length + nm.length + d.length;
    }
    const size = dir.reduce((a, b) => a + b.length, 0);
    return new Blob([...parts, ...dir, head([[0x06054b50,4],[0,2],[0,2],[files.length,2],[files.length,2],[size,4],[off,4],[0,2]])], {type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  }
  const x = s => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff￾￿]/gu, "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  const col = i => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : "") + String.fromCharCode(65 + i % 26);
  // gaya: 0 biasa, 1 judul, 2 keterangan, 3 header, 4-7 teks/rupiah/tanggal/angka, 8-11 sama tapi baris selang-seling, 12 merah, 13 kuning, 14 hijau
  const fill = c => `<fill><patternFill patternType="solid"><fgColor rgb="FF${c}"/></patternFill></fill>`;
  const font = (sz, c, b) => `<font>${b ? "<b/>" : ""}<sz val="${sz}"/><color rgb="FF${c}"/><name val="Calibri"/></font>`;
  const xf = (num, f, fl, bd, h) => `<xf numFmtId="${num}" fontId="${f}" fillId="${fl}" borderId="${bd}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"${h ? ` horizontal="${h}"` : ""}/></xf>`;
  const side = n => `<${n} style="thin"><color rgb="FFDDD8F5"/></${n}>`;
  const STYLES = `<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="&quot;Rp&quot;#,##0;-&quot;Rp&quot;#,##0"/><numFmt numFmtId="165" formatCode="dd mmm yyyy"/></numFmts>
<fonts count="7">${font(11,"1B1838")}${font(18,"6C4DFF",1)}${font(10,"6F6B8C")}${font(11,"FFFFFF",1)}${font(11,"B4233A",1)}${font(11,"8A5800",1)}${font(11,"15713C",1)}</fonts>
<fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill("6C4DFF")}${fill("F5F2FF")}${fill("FDE4E8")}${fill("FFF0CF")}${fill("DDF5E6")}</fills>
<borders count="2"><border/><border>${side("left")}${side("right")}${side("top")}${side("bottom")}</border></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="15">${xf(0,0,0,0)}${xf(0,1,0,0)}${xf(0,2,0,0)}${xf(0,3,2,1,"center")}${xf(0,0,0,1)}${xf(164,0,0,1)}${xf(165,0,0,1,"center")}${xf(3,0,0,1,"center")}${xf(0,0,3,1)}${xf(164,0,3,1)}${xf(165,0,3,1,"center")}${xf(3,0,3,1,"center")}${xf(0,4,4,1,"center")}${xf(0,5,5,1,"center")}${xf(0,6,6,1,"center")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const serial = d => { const [y, m, a] = d.split("-").map(Number); return Date.UTC(y, m - 1, a) / 864e5 + 25569 };
  // sheet: {name, title, sub, cols:[[judul, lebar, tipe]], rows:[[...]]}; tipe: t teks, rp, d tanggal (YYYY-MM-DD), n angka, s status {v, k}
  function sheet(s){
    const ref = (c, r) => col(c) + r;
    const str = (c, r, v, st) => `<c r="${ref(c, r)}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
    let out = `<row r="1" ht="28" customHeight="1">${str(0, 1, s.title, 1)}</row><row r="2">${str(0, 2, s.sub, 2)}</row><row r="4" ht="22" customHeight="1">${s.cols.map((c, i) => str(i, 4, c[0], 3)).join("")}</row>`;
    s.rows.forEach((row, k) => {
      const r = k + 5, z = k % 2 ? 4 : 0;
      out += `<row r="${r}" ht="19" customHeight="1">${row.map((v, i) => {
        const t = s.cols[i][2];
        if(t === "s") return str(i, r, v.v, v.k === "bad" ? 12 : v.k === "warn" ? 13 : 14);
        if(v === "" || v == null) return `<c r="${ref(i, r)}" s="${4 + z}"/>`;
        if(t === "d") return `<c r="${ref(i, r)}" s="${6 + z}"><v>${serial(v)}</v></c>`;
        if(t === "rp" || t === "n") return `<c r="${ref(i, r)}" s="${(t === "rp" ? 5 : 7) + z}"><v>${Number(v) || 0}</v></c>`;
        return str(i, r, v, 4 + z);
      }).join("")}</row>`;
    });
    const last = col(s.cols.length - 1);
    return `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${s.cols.map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${c[1]}" customWidth="1"/>`).join("")}</cols><sheetData>${out}</sheetData><autoFilter ref="A4:${last}${Math.max(4, s.rows.length + 4)}"/><pageMargins left="0.3" right="0.3" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`;
  }
  function build(sheets){
    const R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", ct = "application/vnd.openxmlformats-officedocument.spreadsheetml";
    const head = '<?xml version="1.0" encoding="UTF-8"?>';
    return zip([
      ["[Content_Types].xml", `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${ct}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${ct}.styles+xml"/>${sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${ct}.worksheet+xml"/>`).join("")}</Types>`],
      ["_rels/.rels", `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ["xl/workbook.xml", `${head}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${sheets.map((s, i) => `<sheet name="${x(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
      ["xl/_rels/workbook.xml.rels", `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
      ["xl/styles.xml", STYLES],
      ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(s)])
    ]);
  }
  return {build};
})();
