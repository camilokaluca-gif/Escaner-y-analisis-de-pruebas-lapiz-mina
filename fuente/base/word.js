/* ================= Exportar a Word (.docx) =================
   Copia editable con el mismo contenido. Lleva sus letras incrustadas para que se vea igual en otro computador. */
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function zip(files) { // sin comprimir: basta para Word y evita sumar otra biblioteca
  const e = new TextEncoder(), out = [], cen = []; let off = 0, tam = 0;
  const cab = (sig, l) => { const b = new DataView(new ArrayBuffer(l)); b.setUint32(0, sig, true); return b; };
  for (const [n, d] of files) {
    const nm = e.encode(n), b = typeof d === 'string' ? e.encode(d) : d; let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); c = ~c >>> 0;
    const poner = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x5a21, true); v.setUint32(o + 10, c, true); v.setUint32(o + 14, b.length, true); v.setUint32(o + 18, b.length, true); v.setUint16(o + 22, nm.length, true); };
    const l = cab(0x04034b50, 30); poner(l, 4); out.push(l.buffer, nm, b);
    const z = cab(0x02014b50, 46); z.setUint16(4, 20, true); poner(z, 6); z.setUint32(42, off, true); cen.push(z.buffer, nm); tam += 46 + nm.length; off += 30 + nm.length + b.length;
  }
  const f = cab(0x06054b50, 22); f.setUint16(8, files.length, true); f.setUint16(10, files.length, true); f.setUint32(12, tam, true); f.setUint32(16, off, true);
  return new Blob([...out, ...cen, f.buffer]);
}
/* Herramientas comunes de la prueba y la guía. o junta las partes del documento; empaca() lo convierte en archivo. */
function kitWord(ev) {
  const F = 'Atkinson Hyperlegible Next', Z = ev.easy ? 13 : 11, LH = ev.easy ? 360 : ev.gu ? 245 : 276, W = 12240 - 1134, NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"', HD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const X = s => esc(String(s ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')), media = [], rels = [];
  const run = (t, o = {}) => t === '' ? '' : `<w:r><w:rPr>${o.f ? `<w:rFonts w:ascii="${o.f}" w:hAnsi="${o.f}" w:cs="${o.f}"/>` : ''}${o.b ? '<w:b/>' : ''}${o.i ? '<w:i/>' : ''}${o.z ? `<w:sz w:val="${Math.round(o.z * 2)}"/>` : ''}${o.u ? '<w:u w:val="single"/>' : ''}</w:rPr><w:t xml:space="preserve">${X(t)}</w:t></w:r>`;
  const R = (s, o = {}) => { const st = { b: 0, i: 0, u: 0 }; return String(s ?? '').split(/(<\/?[biu]>|\n|\t)/).map(x => { const m = x.match(/^<(\/?)([biu])>$/); if (m) { st[m[2]] += m[1] ? -1 : 1; return ''; } return x === '\n' ? '<w:r><w:br/></w:r>' : x === '\t' ? '<w:r><w:tab/></w:r>' : run(x, { ...o, b: o.b || st.b > 0, i: st.i > 0, u: st.u > 0 }); }).join(''); };
  const P = (c, o = {}) => `<w:p><w:pPr>${o.k ? '<w:keepNext/>' : ''}<w:keepLines w:val="${o.kl ? 1 : 0}"/>${o.bul ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' : ''}${o.ln ? '' : '<w:suppressLineNumbers/>'}${o.tab ? `<w:tabs><w:tab w:val="right"${o.lead ? ' w:leader="underscore"' : ''} w:pos="${o.tab}"/></w:tabs>` : ''}<w:spacing w:before="${o.be || 0}" w:after="${o.af ?? 40}" w:line="${o.l || LH}" w:lineRule="auto"/>${o.h ? `<w:ind w:left="${o.h}" w:hanging="${o.h}"/>` : ''}${o.jc ? `<w:jc w:val="${o.jc}"/>` : ''}${o.sec || ''}</w:pPr>${c}</w:p>`;
  const bor = v => ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(k => `<w:${k} w:val="${v ? 'single' : 'nil'}" w:sz="6" w:space="0" w:color="555555"/>`).join('');
  const celda = (c, w, o = {}) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.span ? `<w:gridSpan w:val="${o.span}"/>` : ''}${o.box != null ? `<w:tcBorders>${['top', 'left', 'bottom', 'right'].map(k => `<w:${k} w:val="${o.box.includes(k[0]) ? 'single' : 'nil'}" w:sz="8" w:space="0" w:color="000000"/>`).join('')}</w:tcBorders>` : ''}${o.gris ? '<w:shd w:val="clear" w:color="auto" w:fill="EEEEEE"/>' : ''}${o.va ? `<w:vAlign w:val="${o.va}"/>` : ''}</w:tcPr>${c || P('')}</w:tc>`;
  const tabla = (ws, filas, o = {}) => `<w:tbl><w:tblPr><w:tblW w:w="${ws.reduce((a, b) => a + b)}" w:type="dxa"/><w:tblBorders>${bor(!o.sin)}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="55" w:type="dxa"/><w:left w:w="${o.m0 ? 0 : 130}" w:type="dxa"/><w:bottom w:w="30" w:type="dxa"/><w:right w:w="${o.m0 ? 0 : 130}" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${ws.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${filas.map(f => `<w:tr><w:trPr><w:cantSplit/>${f.alto ? `<w:trHeight w:val="${f.alto}" w:hRule="atLeast"/>` : ''}</w:trPr>${f.c || f}</w:tr>`).join('')}</w:tbl>`;
  const hueco = (z = 6) => P('', { af: 0, l: z * 20 }).replace('lineRule="auto"', 'lineRule="exact"');
  const parrafos = (s, o = {}) => trozos(s, /\n/).map(x => P(R(x), o)).join('') || P('');
  const imagen = async (id, pct, wmax, hmax) => {
    const u = id && (/^data:/.test(id) ? id : verImg(id)); if (!u) return ''; const el = new Image(); el.src = u; try { await el.decode(); } catch { return ''; }
    let b; if (u.startsWith('data:image/jpeg;base64,')) b = Uint8Array.from(atob(u.split(',')[1]), c => c.charCodeAt(0)); else return '';
    const n = media.push(b), w = Math.min(wmax * pct, hmax * el.naturalWidth / el.naturalHeight), W1 = Math.round(w * 635), H1 = Math.round(W1 * el.naturalHeight / el.naturalWidth); rels.push([`im${n}`, 'image', `media/i${n}.jpeg`]);
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${W1}" cy="${H1}"/><wp:docPr id="${n}" name="Imagen ${n}"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${n}" name="i${n}.jpeg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="im${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${W1}" cy="${H1}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  };
  const IW = p => ({ S: .3, M: .55, L: .92 })[p.iw] || .55;
  const sec = (cols, num) => `<w:sectPr><w:footerReference w:type="default" r:id="pie"/><w:type w:val="continuous"/><w:pgSz w:w="12240" w:h="${ev.paper === 'oficio' ? 18720 : 15840}"/><w:pgMar w:top="567" w:right="567" w:bottom="567" w:left="567" w:header="284" w:footer="227" w:gutter="0"/>${num ? '<w:lnNumType w:countBy="5" w:distance="110" w:restart="newSection"/>' : ''}<w:cols w:num="${cols}" w:space="600"${cols > 1 ? ' w:sep="1"' : ''}/></w:sectPr>`;
  const o = [], H3 = t => P(run(t, { b: 1 }), { k: 1 }), li = s => trozos(s, /\n/).map(x => P(R(x), { bul: 1, h: 260 })).join('');
  const K = 600, kc = n => celda(P(run(String(n), { b: 1 }), { jc: 'center' }), K);
  /* título, imagen y párrafos de un texto de lectura */
  const cuerpo = async p => {
    if (p.title.trim()) o.push(P(run(p.title, { b: 1, z: Z + 2 }), { k: 1 })); if (p.src?.trim()) o.push(P(run(p.src, { z: Z - 1 }), { k: 1 })); const im = await imagen(p.img, IW(p), W, 7200); if (im) o.push(P(im, { jc: 'center' }));
    const ps = trozos(p.body, p.verse ? /\n\s*\n/ : /\n/); if (!ps.length) return; o.push(P('', { af: 0, l: 40, sec: sec(1) })); const c = ev.easy || p.verse ? 1 : +p.cols || 1;
    ps.forEach((x, i) => o.push(P(R(x), { ln: p.num, af: p.verse ? 200 : 80, sec: i === ps.length - 1 ? sec(c, p.num) : '' })));
  };
  const empaca = async () => {
  // letras incrustadas, con el formato que pide Word: los primeros 32 bytes van mezclados con una clave
  const ft = [], ttf = async f => { const r = await fetch(f); if (!r.ok) throw 0; return new Uint8Array(await r.arrayBuffer()); };
  try { for (const [k, f] of ['ah-400', 'ah-700', 'lx-700'].entries()) { const b = await ttf(f + '.ttf'), g = crypto.randomUUID().toUpperCase(), key = g.replace(/-/g, '').match(/../g).reverse().map(x => parseInt(x, 16)); for (let i = 0; i < 32; i++) b[i] ^= key[i % 16]; ft.push([`f${k}`, b, `{${g}}`]); } } catch { ft.length = 0; }
  const emb = (tag, k) => ft[k] ? `<w:${tag} r:id="${ft[k][0]}" w:fontKey="${ft[k][2]}"/>` : '', T = 'http://schemas.openxmlformats.org/', RL = (l) => HD + `<Relationships xmlns="${T}package/2006/relationships">${l.map(([id, t, d]) => `<Relationship Id="${id}" Type="${T}officeDocument/2006/relationships/${t}" Target="${d}"/>`).join('')}</Relationships>`, ct = p => `application/vnd.openxmlformats-officedocument.wordprocessingml.${p}+xml`;
  return zip([
    ['[Content_Types].xml', HD + `<Types xmlns="${T}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/>${[['document', 'document.main'], ['styles', 'styles'], ['settings', 'settings'], ['fontTable', 'fontTable'], ['numbering', 'numbering'], ['pie', 'footer']].map(([f, c]) => `<Override PartName="/word/${f}.xml" ContentType="${ct(c)}"/>`).join('')}</Types>`],
    ['_rels/.rels', RL([['d', 'officeDocument', 'word/document.xml']])],
    ['word/_rels/document.xml.rels', RL([['es', 'styles', 'styles.xml'], ['aj', 'settings', 'settings.xml'], ['fu', 'fontTable', 'fontTable.xml'], ['nu', 'numbering', 'numbering.xml'], ['pie', 'footer', 'pie.xml'], ...rels])],
    ['word/_rels/fontTable.xml.rels', RL(ft.map(([id]) => [id, 'font', `fonts/${id}.odttf`]))],
    ['word/document.xml', HD + `<w:document ${NS}><w:body>${o.join('')}${sec(1)}</w:body></w:document>`],
    ['word/styles.xml', HD + `<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${F}" w:hAnsi="${F}" w:cs="${F}" w:eastAsia="${F}"/><w:sz w:val="${Z * 2}"/><w:szCs w:val="${Z * 2}"/><w:lang w:val="es-CL"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`],
    ['word/settings.xml', HD + `<w:settings ${NS}><w:embedTrueTypeFonts/><w:defaultTabStop w:val="708"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`],
    ['word/fontTable.xml', HD + `<w:fonts ${NS}><w:font w:name="${F}"><w:altName w:val="Verdana"/><w:family w:val="swiss"/>${emb('embedRegular', 0)}${emb('embedBold', 1)}</w:font><w:font w:name="Lexend"><w:altName w:val="Verdana"/><w:family w:val="swiss"/>${emb('embedBold', 2)}</w:font></w:fonts>`],
    ['word/numbering.xml', HD + `<w:numbering ${NS}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`],
    ['word/pie.xml', HD + `<w:ftr ${NS}><w:p><w:pPr><w:jc w:val="center"/></w:pPr>${['begin', 0, 'end'].map(x => x ? `<w:r><w:fldChar w:fldCharType="${x}"/></w:r>` : '<w:r><w:rPr><w:sz w:val="18"/></w:rPr><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r>').join('')}</w:p></w:ftr>`],
    ...media.map((b, i) => [`word/media/i${i + 1}.jpeg`, b]), ...ft.map(([id, b]) => [`word/fonts/${id}.odttf`, b])
  ]);
  };
  return { W, Z, K, o, X, run, R, P, celda, tabla, hueco, parrafos, imagen, IW, H3, li, kc, cuerpo, empaca };
}
async function word(ev) {
  const { W, Z, K, o, run, R, P, celda, tabla, hueco, parrafos, imagen, IW, H3, li, kc, cuerpo, empaca } = kitWord(ev);
  const lin = [ev.cole, ev.subject, ev.prof && 'Docente: ' + ev.prof].filter(Boolean).join(' · '), lg = await imagen(ev.logo, 1, 1700, 1000);
  const tit = (lin ? P(run(lin, { z: 10 }), { af: 20 }) : '') + P(run(plain(ev.title), { b: 1, z: 16 }) + (ev.fl ? run('   Forma ' + ev.fl, { b: 1, z: 13 }) : ''));
  o.push(lg ? tabla([2000, W - 2000], [celda(P(lg), 2000, { va: 'center' }) + celda(tit, W - 2000, { va: 'center' })], { sin: 1 }) : tit, hueco(4));
  const a = W - 3700;
  o.push(tabla([a / 2 | 0, a - (a / 2 | 0), 300, 2350, 1050], [celda(P(run('Nombre:')), a, { span: 2, box: 'b' }) + celda('', 300, { box: '' }) + celda(P(run('Puntaje ideal', { z: 10 })), 2350, { box: 'tlbr' }) + celda(P(run(num(total(ev)), { b: 1 }), { jc: 'right' }), 1050, { box: 'tbr' }), { alto: 420, c: celda(P(run('Curso:')), a / 2 | 0, { box: 'b' }) + celda(P(run('Fecha:')), a - (a / 2 | 0), { box: 'b' }) + celda('', 300, { box: '' }) + celda(P(run('Puntaje final', { z: 10 })), 2350, { box: 'tlbr' }) + celda('', 1050, { box: 'tbr' }) }], { sin: 1 }), hueco());
  const ob = plain(ev.obj), inD = plain(ev.ind);
  const cO = H3('Objetivo de evaluación') + parrafos(ev.obj), cI = H3('Indicadores de evaluación') + li(ev.ind);
  if (ob && inD) o.push(tabla([4700, W - 4700], [celda(cO, 4700) + celda(cI, W - 4700)]), hueco()); else if (ob || inD) o.push(tabla([W], [celda(ob ? cO : cI, W)]), hueco());
  if (plain(ev.ins)) o.push(tabla([W], [celda(H3('Instrucciones') + li(ev.ins), W)]), hueco());
  const DV = desarrollo(ev), rubrica = r => { if (r.rub) { const a = 2100, b = Math.floor((W - a) / r.rub.lv.length); o.push(hueco(2), tabla([a, ...r.rub.lv.map(() => b)], [celda(P(run('Qué se evalúa', { b: 1 })), a, { gris: 1 }) + r.rub.lv.map(l => celda(P(run(`${l.n} (${pl(+l.p || 0, 'punto')})`, { b: 1 })), b, { gris: 1 })).join(''), ...r.rub.rows.map(x => celda(P(R(x.c, { b: 1 })), a) + x.d.map(y => celda(P(R(y)), b)).join(''))])); } o.push(hueco(8)); }; let nd = 0;
  const texto = async (p, desde, k, dev, d = 0) => {
    const m = d ? leeY(desde, k, d) : !k ? 'Lee el texto.' : `Lee el texto y responde ${dev ? (k > 1 ? 'las preguntas' : 'la pregunta') : k > 1 ? `las preguntas ${desde} a ${desde + k - 1}` : `la pregunta ${desde}`}.`;
    o.push(P(run(m), { k: 1 })); await cuerpo(p);
  };
  for (const [i, it] of ev.items.entries()) {
    if (DV.oculto(it)) { nd += it.rows.length; continue; }
    const junto = it.type === 'alt' ? DV.en(it) : [], sue = it.type === 'dev' ? it.rows.filter(r => !DV.puestas.has(r)) : null, c = sue ? sue.length : cuantas(it), pt = sue ? sue.reduce((a, r) => a + max1(r), 0) : puntos(it) + junto.reduce((a, x) => a + max1(x.r), 0); let n = it.n0; const cada = (+it.pts || 0) + justif(it);
    o.push(P(run(`${DV.rom[i]}. ${it.title}`, { b: 1, f: 'Lexend' }) + `<w:r><w:tab/></w:r>` + run(`${pl(c, 'pregunta')}${it.type !== 'dev' && c > 1 ? ` · ${pl(cada, 'punto')} cada una` : ''}${junto.length ? ` · ${junto.length} de desarrollo` : ''} · ${pl(pt, 'punto')}`, { z: Z - 1 }), { k: 1, be: 180, tab: W }));
    if (plain(it.ins)) o.push(P(R(it.ins), { k: 1, af: 80 }));
    if (it.type === 'vf' && it.just) o.push(P(run(`${soloF(it) ? 'Justifica solo las que marques como falsas' : 'Justifica todas tus respuestas'}, en ${it.just > 1 ? 'las líneas' : 'la línea'} de la hoja de respuestas.`), { k: 1, af: 80 }));
    if (it.type === 'alt') {
      const col = ev.easy ? 1 : +it.cols, w = col > 1 ? W / 2 : W; let g = [], filas = [];
      const fila = () => { if (g.length) filas.push(g.length < col ? celda(g[0], W, { span: 2 }) : g.map(x => celda(x, w)).join('')); g = []; }, sale = () => { fila(); if (filas.length) o.push(tabla(col > 1 ? [w, w] : [W], filas), hueco()); filas = []; };
      let dt = []; const cierra = () => { sale(); for (const x of dt) { o.push(tabla([W], [celda(P(run(x.cab, { b: 1 }) + run(` (${pl(max1(x.r), 'punto')}). Escribe tu respuesta en la hoja de respuestas.`, { z: Z - 1 }), { k: 1 }) + P(R(x.r.q)), W)])); rubrica(x.r); } dt = []; };
      for (const [j, p] of it.parts.entries()) {
        if (p.k === 'txt') { cierra(); dt = DV.de(p); let k = 0; while (it.parts[j + 1 + k]?.k === 'q') k++; await texto(p, n, k, false, dt.length); continue; }
        const im = await imagen(p.img, IW(p), w - 300, 5000);
        g.push(P(run(n++ + '. ', { b: 1 }) + R(p.q), { h: 380 }) + (im ? P(im, { jc: 'center' }) : '') + p.a.map((x, k) => P(run(LT[k] + ') ') + R(x), { h: 760, af: 20 }).replace('w:hanging="760"', 'w:hanging="330"')).join('')); if (g.length >= col) fila();
      } cierra(); continue;
    }
    for (const p of it.parts) await texto(p, n, c, it.type === 'dev');
    if (it.type === 'vf') o.push(tabla([K, W - K], it.rows.map(r => kc(n++) + celda(P(R(r.q)), W - K))), hueco());
    if (it.type === 'par') { const DD = [...it.rows, ...it.ext], a = 3100, b = W - a - 2 * K; o.push(tabla([K, a, K, b], [celda(P(run('Concepto', { b: 1 })), K + a, { span: 2, gris: 1 }) + celda(P(run('Definición', { b: 1 })), K + b, { span: 2, gris: 1 }), ...it.ord.map((id, k) => (it.rows[k] ? kc(n++) + celda(P(R(it.rows[k].c)), a) : celda('', K + a, { span: 2 })) + kc(LT[k]) + celda(P(R(DD.find(x => x.id === id).d)), b))]), hueco()); }
    if (it.type === 'sec') {
      o.push(tabla([K, W - K], [celda(P(run('Hechos', { b: 1 })), W, { span: 2, gris: 1 }), ...it.ord.map((id, k) => kc(k + 1) + celda(P(R(it.rows.find(r => r.id === id).t)), W - K))]), hueco());
      const w = Math.floor(W / c), ws = Array(c).fill(w); o.push(tabla(ws, [ws.map((_, k) => celda(P(run(String(n++), { b: 1 }), { jc: 'center', k: 1 }), w, { gris: 1 })).join(''), { alto: 620, c: ws.map(() => celda(P('', { k: 1 }), w)).join('') }, ws.map((_, k) => celda(P(run(LUG[k], { z: 9.5 }), { jc: 'center' }), w)).join('')]), hueco());
    }
    if (it.type === 'dev') it.rows.forEach((r, j) => {
      nd++; if (DV.puestas.has(r)) return; o.push(tabla([K, W - K], [kc(ev.ens ? nd : j + 1) + celda(P(R(r.q), { k: 1 }), W - K)]));
      rubrica(r);
    });
  }
  return empaca();
}
