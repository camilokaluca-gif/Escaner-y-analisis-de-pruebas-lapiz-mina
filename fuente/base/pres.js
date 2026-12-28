/* ================= La presentación: de la guía a las diapositivas =================
   Cada diapositiva se describe una sola vez, en pulgadas (hoja de 13,33 × 7,5). Con esa descripción se arma la vista
   previa, se proyecta dentro de la app (proyector.js) y se escribe el archivo de PowerPoint (pptx.js).
   ev.pr = { tema, resp, ir, v: { pieza: true/false }, ex: [diapositivas propias de la presentación] } */
const DW = 13.333, DH = 7.5;
/* tx texto · bg fondo · sv texto suave · cl tono claro · a1 principal · ok/okc respuesta · a3 principal claro · a5 principal oscuro · a6 acento */
const TEMAS = {
  rojo: { n: 'Rojo', tx: '2A282C', bg: 'FFFFFF', sv: '6A5A60', cl: 'FDECEF', a1: 'C4204B', ok: '176B46', a3: 'F2C9D3', okc: 'E4F2EA', a5: '8E1435', a6: 'F7D774' },
  verde: { n: 'Verde', tx: '16302B', bg: 'FFFFFF', sv: '55655F', cl: 'EAF4EC', a1: '1F6F54', ok: '7A5200', a3: 'BFE0CB', okc: 'FFF3CF', a5: '124636', a6: 'F2B84B' },
  azul: { n: 'Azul', tx: '12263F', bg: 'FFFFFF', sv: '55626E', cl: 'E8F2F7', a1: '12607F', ok: '176B46', a3: 'B9DCE8', okc: 'E4F2EA', a5: '0C3F57', a6: 'FF9F6B' },
  morado: { n: 'Morado', tx: '33203F', bg: 'FFFFFF', sv: '665A6E', cl: 'F5EDF8', a1: '6B3A86', ok: '176B46', a3: 'DCC6E8', okc: 'E4F2EA', a5: '47235C', a6: 'FFB35C' }
};
const el_ = (x, y, d, o) => ({ g: 'el', x, y, w: d, h: d, ...o });
/* Fondos: f color, d figuras, t lugar del título, n color del número */
const LAM = {
  portada: { n: 'Portada', f: 'a1', d: [el_(8.6, -1.5, 6.6, { f: 'a5' }), el_(10.2, 3.6, 4.6, { l: 'bg', lw: 10 }), el_(8.55, 5.05, 1.5, { f: 'a6' })], t: { x: .9, y: 2.05, w: 8.1, h: 2.95, z: 58, c: 'bg', an: 'm' }, tr: 'fade' },
  oscura: { n: 'Oscura', f: 'tx', d: [], t: { x: .7, y: .4, w: 11.9, h: .85, z: 34, c: 'bg', an: 'm' }, nc: 'bg', tr: 'fade' },
  pleno: { n: 'Imagen completa', f: 'tx', d: [], t: null, tr: 'fade' },
  circulo: { n: 'Idea central', f: 'cl', d: [el_(-2.2, .4, 6.7, { f: 'a1' }), el_(3.5, 5.35, 1.5, { f: 'a6' })], t: { x: .6, y: 2.75, w: 3.6, h: 2, z: 40, c: 'bg', an: 'm' }, nc: 'sv', tr: 'push' },
  pregunta: { n: 'Pregunta', f: 'a1', d: [el_(9.9, 4.1, 5.2, { f: 'a5' })], t: { x: .8, y: .45, w: 11.5, h: .9, z: 40, c: 'bg', an: 'm' }, nc: 'bg', tr: 'push' },
  lado: { n: 'Texto con imagen', f: 'bg', d: [{ g: 're', x: 7.333, y: 0, w: 6, h: 7.5, f: 'cl' }], t: { x: .7, y: .5, w: 6.3, h: .9, z: 40, c: 'a1', an: 'm' }, nc: 'sv', tr: 'push' },
  concepto: { n: 'Concepto', f: 'tx', d: [el_(8.7, -2, 7.2, { f: 'a1' }), el_(11.2, 5.6, 1, { f: 'a6' })], t: { x: .8, y: .7, w: 7, h: .7, z: 28, c: 'a3', an: 'm' }, nc: 'bg', tr: 'fade' },
  contenido: { n: 'Título y contenido', f: 'bg', d: [el_(11.6, -1.3, 2.9, { f: 'cl' })], t: { x: .7, y: .5, w: 10.6, h: .9, z: 40, c: 'a1', an: 'm' }, nc: 'sv', tr: 'push' }
};
Object.assign(nuevo, {
  lam: (tras = 'ini', x = {}) => ({ id: uid(), tras, title: '', q: '', url: '', vn: '', modo: 'auto', pos: 'b', ...x }),
  pres: () => ({ tema: 'rojo', resp: 'clic', ir: true, v: {}, ex: [nuevo.lam('ini', { title: 'Para comenzar' })] })
});
/* Lo que viene marcado de fábrica: los textos largos, los espacios para escribir y la autoevaluación quedan en el papel */
const seVe = (pr, it) => pr.v[it.id] ?? !/^(txt|esp|aut)$/.test(it.type);
/* Orden de la presentación: portada, objetivo y piezas de la guía, con las diapositivas propias donde se hayan puesto */
function orden(ev) {
  const pr = ev.pr, fijos = [{ k: 'ini' }, ...(plain(ev.obj) ? [{ k: 'obj' }] : []), ...ev.items.map((it, i) => ({ k: it.id, it, i }))], ks = fijos.map(f => f.k), de = e => ks.includes(e.tras) ? e.tras : e.tras === 'obj' ? 'ini' : ks.at(-1);
  return fijos.flatMap(f => [f, ...pr.ex.map((e, j) => ({ k: 'x' + e.id, e, j })).filter(z => de(z.e) === f.k)]);
}
function moverLam(ev, id, s) { const l = orden(ev), a = l.findIndex(z => z.e?.id === id), b = a + s; if (a < 0 || b < 1 || b >= l.length) return; const [z] = l.splice(a, 1); l.splice(b, 0, z); let u = 'ini'; ev.pr.ex = l.filter(z => { if (!z.e) u = z.k; else z.e.tras = u; return z.e; }).map(z => z.e); }
/* ---------- videos ---------- */
const VIDS = app.vids ||= new Map(); // archivos elegidos en este computador; no se guardan en la app
function enlace(u) { // reconoce YouTube; cualquier otro enlace se abre aparte
  let x; try { x = new URL(/^https?:/i.test(u = String(u || '').trim()) ? u : 'https://' + u); } catch { return null; } if (!/\./.test(x.hostname) || /\s/.test(u)) return null;
  const h = x.hostname.replace(/^(www|m|music)\./, ''), m = h === 'youtu.be' ? x.pathname.slice(1) : /^youtube(-nocookie)?\.com$/.test(h) ? x.searchParams.get('v') || (x.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/) || [])[1] : '', id = /^[\w-]{11}$/.test(m || '') ? m : '';
  const t = (x.searchParams.get('t') || x.searchParams.get('start') || '').match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/), s = t ? (+t[1] || 0) * 3600 + (+t[2] || 0) * 60 + (+t[3] || 0) : 0;
  return { url: id ? `https://www.youtube.com/watch?v=${id}${s ? `&t=${s}s` : ''}` : x.href, id, s };
}
/* ---------- medidas de texto: el tamaño de letra se elige según lo que cabe ---------- */
const FA = "Arial,'Liberation Sans',Helvetica,sans-serif", regla = nodo(`<div style="position:absolute;left:-9999px;top:0;visibility:hidden;font-family:${FA};line-height:1.18;overflow-wrap:break-word" aria-hidden="true"></div>`); document.body.append(regla);
const memo = new Map(), pars = p => [].concat(p).map(x => typeof x === 'string' ? { s: x } : x);
const pHtml = (ps, z) => ps.map((p, i) => `<p style="margin:0 0 ${i < ps.length - 1 ? ((p.z || z) * .32 / 72).toFixed(3) : 0}in;${p.z ? `font-size:${p.z}pt;` : ''}${p.b ? 'font-weight:700;' : ''}${p.c ? `color:var(--${p.c});` : ''}">${br(p.s)}</p>`).join('');
function alto(ps, w, z, b) {
  const h = pHtml(ps = pars(ps), z), k = `${w.toFixed(2)}|${z}|${b ? 1 : 0}|${h}`; if (memo.has(k)) return memo.get(k); if (memo.size > 4000) memo.clear();
  regla.style.cssText += `;width:${w * .975}in;font-size:${z}pt;font-weight:${b ? 700 : 400}`; regla.innerHTML = h; const a = regla.scrollWidth > regla.clientWidth + 1 ? 99 : regla.getBoundingClientRect().height / 96; memo.set(k, a); return a;
}
const cabe = (ps, w, h, max, min, b) => { for (let z = max; z >= min; z -= 2) if (alto(ps, w, z, b) <= h) return z; return 0; };
const palabra = (l, z, b) => { const k = `p|${z}|${b}|${l.join('|')}`; if (memo.has(k)) return memo.get(k); regla.style.cssText += `;width:max-content;font-size:${z}pt;font-weight:700`; regla.innerHTML = l.flatMap(s => plain(s).split(/\s+/)).filter(Boolean).map(x => `<p style="margin:0">${esc(x)}</p>`).join(''); const a = regla.getBoundingClientRect().width / 96; memo.set(k, a); return a; };
/* ---------- textos ---------- */
const ORA = /(?<=[^\s][.?!…»”](?:<\/[biu]>)*)(?<!\b(?:Sr|Sra|Dr|Dra|Prof|pág|págs|etc|ej|p|[A-ZÁÉÍÓÚÑ])\.)\s+(?=(?:<[biu]>)*[¿¡«“"(]?[A-ZÁÉÍÓÚÑ])/;
const oraciones = s => trozos(s, ORA).map(x => x.trim());
const unir = b => b.flatMap(x => x.li ? x.li : [x.p]);
const raya = s => String(s || '').replace(HUE, (_, x) => '_'.repeat(Math.min(16, Math.max(6, Math.round(plain(x).length * 1.1))))), llena = s => String(s || '').replace(HUE, (_, x) => `<b><u>${x}</u></b>`);
/* Parte lo que no cabe ni en la letra más chica: primero por oraciones y, si hace falta, por palabras */
function partir(s, w, h, z) {
  if (alto(s, w, z) <= h) return [s]; const o = []; let a = '';
  for (const t of oraciones(s).flatMap(x => alto(x, w, z) > h ? trozos(x, / /) : [x])) { const n = a ? a + ' ' + t : t; if (a && alto(n, w, z) > h) { o.push(a); a = t; } else a = n; } if (a) o.push(a); return o;
}
/* ---------- imágenes ---------- */
const DIM = {}; let faltaDim = false;
const dim = id => { if (DIM[id]) return DIM[id]; if (src(id)) faltaDim = true; return { w: 4, h: 3 }; };
const idsImg = ev => [ev.logo, ...ev.items.flatMap(it => [it.img, ...it.parts.map(p => p.img)]), ...ev.pr.ex.map(e => e.img)].filter(Boolean);
const medir = ev => Promise.all(idsImg(ev).filter(i => !DIM[i] && verImg(i)).map(id => new Promise(r => { const i = new Image(); i.onload = () => r(DIM[id] = { w: i.naturalWidth || 4, h: i.naturalHeight || 3 }); i.onerror = () => r(DIM[id] = { w: 4, h: 3 }); i.src = /^data:/.test(id) ? id : verImg(id); })));
const enCaja = (id, x, y, w, h, o) => { const d = dim(id), k = Math.min(w / d.w, h / d.h), W = d.w * k, H = d.h * k; return { im: id, x: x + (w - W) / 2, y: y + (h - H) / 2, w: W, h: H, ...o }; };
const cubre = (id, x, y, w, h) => { const d = dim(id), r = d.w / d.h, R = w / h, c = r > R ? [(1 - R / r) / 2, 0] : [0, (1 - r / R) / 2]; return { im: id, x, y, w, h, crop: c }; };
/* ================= Las diapositivas ================= */
function laminas(ev) {
  faltaDim = false; const o = [], pr = ev.pr, clic = pr.resp === 'clic'; let blk = '', sec = '', np = 0;
  const paso = () => ++np, ir = k => pr.ir && k ? paso() : np;
  const L = (lam, ti, els, x = {}) => {
    const t = LAM[lam].t; let z = 0; if (t) { z = cabe(ti || '', t.w, t.h, t.z, 16, 1) || 16; }
    o.push({ lam, ti: plain(ti), z, els: els.flat(3).filter(Boolean), b: blk, np, nt: '', ...x }); np = 0;
  };
  const R = (x, y, w, h, o) => ({ g: 'rr', r: .16, x, y, w, h, ...o }), T = (x, y, w, h, ps, z, o) => ({ x, y, w, h, ps: pars(ps), z, c: 'tx', an: 'm', ...o });
  const chico = (s, y = 1.4) => plain(s) ? [T(.7, y, 10.8, alto(s, 10.8, 20) + .05, s, 20, { c: 'sv', an: 't', n: 'Indicaciones' })] : [];
  const bajo = s => plain(s) ? 1.4 + alto(s, 10.8, 20) + .2 : 1.6;
  const de = (t, k, n) => n > 1 ? `${t} ${k + 1} de ${n}`.trim() : t;
  /* Texto en ideas: una por viñeta, que aparecen de a una */
  function ideas(ti, us, id) {
    const w = id ? 5.55 : 11.2, H = 5.35, lam = id ? 'lado' : 'contenido', gap = .22, hs = (l, z) => l.map(s => Math.max(.5, alto(llena(s), w, z))), suma = (l, z) => hs(l, z).reduce((a, b) => a + b, 0) + gap * (l.length - 1);
    if (us.length === 1 && !id && !tieneH(us[0]) && alto(ti, 3.6, 26, 1) <= 2) { const z = cabe(us[0], 7, 5.6, 36, 26); if (z) return L('circulo', ti, [T(5.6, .9, 7, 5.7, us[0], z, { n: 'Texto' })]); }
    let z = 32; while (z > 24 && suma(us, z) > H) z -= 2; const gs = [[]];
    for (const s of us.flatMap(s => partir(s, w, H, z))) { if (gs.at(-1).length && suma([...gs.at(-1), s], z) > H) gs.push([]); gs.at(-1).push(s); }
    for (const g of gs) {
      const h = hs(g, z), tot = suma(g, z), ex = Math.min(.35, (H - tot) / (g.length + 1)), els = []; let y = 1.65 + (id ? ex : 0); const una = g.length < 2;
      g.forEach((s, i) => { const p = ir(i), k = .24, X = una ? .7 : 1.3, W = una ? w + .6 : w; if (!una) els.push(el_(.72, y + z * .59 / 72 - k / 2, k, { f: 'a1', p, n: 'Punto ' + (i + 1) }));
        els.push(T(X, y, W, h[i], raya(s), z, { an: 't', p, n: 'Idea ' + (i + 1) })); if (tieneH(s) && clic) els.push(T(X, y, W, h[i], llena(s), z, { an: 't', f: 'bg', p: paso(), n: 'Respuesta ' + (i + 1) })); y += h[i] + gap + ex; });
      L(lam, ti, [id ? enCaja(id, 7.633, .3, 5.4, 6.9, { n: 'Imagen' }) : 0, els], { nt: g.filter(tieneH).map(s => plain(llena(s))).join('\n') });
    }
  }
  const foto1 = (ti, id, pie) => { const h = plain(pie) ? Math.min(1, alto(pie, 11.9, 20)) : 0; L('contenido', ti, [enCaja(id, .7, 1.6, 11.93, 5.35 - (h ? h + .15 : 0), { n: 'Imagen' }), h ? T(.7, 6.95 - h, 11.93, h, pie, 20, { c: 'sv', al: 'c', n: 'Pie de la imagen' }) : 0]); };
  /* Enunciado grande y, debajo, el lugar de la respuesta */
  function enunciado(ti, q, { ins = '', id = '', cajas = [], nt = '' } = {}) {
    if (!cajas.length && !plain(ins) && !id && alto(q, 9.7, 24) <= 3.9) return L('pregunta', ti, [{ g: 'gl', x: .8, y: 1.6, w: 10.9, h: 4.3, f: 'bg', n: 'Globo' }, T(1.4, 1.75, 9.7, 4, q, cabe(q, 9.7, 3.9, 38, 24), { n: 'Pregunta' })], { nt });
    const y = bajo(ins), w = id ? 6.4 : 11.93, n = cajas.length, cw = (11.93 - .25 * (n - 1)) / (n || 1);
    const conR = cajas.map(c => [{ s: c.t, z: 20, b: 1, c: 'ok' }, { s: c.r || '' }]); let zr = 28, hr = n ? 1.5 : 0;
    if (n) { while (zr > 18 && Math.max(...conR.map(c => alto(c, cw - .72, zr))) > 1.6) zr -= 2; hr = Math.min(3, Math.max(1.5, Math.max(...conR.map(c => alto(c, cw - .72, zr))) + .3)); }
    const h = 6.65 - y - (n ? hr + .5 : .3), z = cabe(q, w - .8, h - .3, 34, 18) || 18, ps = alto(q, w - .8, z) > h - .3 ? partir(q, w - .8, h - .3, z) : [q];
    ps.forEach((s, i) => { const fin = i === ps.length - 1, by = y + h + .5;
      L('contenido', ti, [chico(ins), { g: 'gl', x: .7, y, w, h, f: 'cl', n: 'Globo', ps: pars(s), z, c: 'tx', an: 'm', pd: [.4, .1, .4, .1] }, id ? enCaja(id, 7.4, y, 5.23, h, { n: 'Imagen' }) : 0,
        !fin ? 0 : cajas.map((c, k) => { const x = .7 + k * (cw + .25), b = { x, y: by, w: cw, h: hr }; return [R(b.x, b.y, b.w, b.h, { l: 'sv', lw: 1.5, ds: 1, ps: pars(c.t), z: 20, b: 1, c: 'sv', an: 't', pd: [.36, .17, .36, .1], n: 'Espacio para responder' }), c.r && clic ? R(b.x, b.y, b.w, b.h, { f: 'okc', l: 'okc', lw: 1.5, ps: conR[k], z: zr, c: 'tx', an: 'm', pd: [.36, .1, .36, .1], p: paso(), n: 'Respuesta' }) : 0]; })], { nt }); });
  }
  /* Verdadero o falso, con el porqué; y alternativas */
  function vofa(ti, q, ok, crit) {
    const hc = crit ? Math.min(1.7, Math.max(.8, alto(crit, 11.2, 24) + .3)) : 0, h = 6.75 - 1.6 - 1.15 - .5 - (hc ? hc + .25 : 0), y = 1.6 + h + .5, z = cabe(q, 11.1, h - .3, 40, 18) || 18, els = [{ g: 'gl', x: .7, y: 1.6, w: 11.93, h, f: 'cl', ps: pars(q), z, c: 'tx', an: 'm', pd: [.4, .1, .4, .1], n: 'Globo' }], fin = [], una = (k, bien, p) => { const x = .7 + k * 6.09, s = k ? 'Falso' : 'Verdadero'; return [R(x, y, 5.84, 1.15, { f: bien ? 'okc' : 'bg', l: bien ? 'ok' : 'a3', lw: 2, ps: pars(s), z: 30, b: bien, c: 'tx', an: 'm', pd: [1.25, .05, .2, .05], p, n: s + (bien ? ' (correcta)' : '') }), el_(x + .28, y + .215, .72, { f: bien ? 'ok' : 'cl', ps: pars(s[0]), z: 26, b: 1, c: bien ? 'bg' : 'a1', al: 'c', an: 'm', p, n: 'Letra ' + s[0] })]; };
    els.push(una(0), una(1)); if (ok != null && clic) { fin.push(una(ok, 1, paso())); if (hc) fin.push(R(.7, y + 1.4, 11.93, hc, { f: 'okc', ps: pars(crit), z: cabe(crit, 11.2, hc - .16, 24, 14) || 14, c: 'tx', an: 'm', pd: [.35, .08, .35, .08], p: np, n: 'Explicación' })); }
    L('contenido', ti, [els, fin], { nt: ok != null ? `Respuesta: ${ok ? 'Falso' : 'Verdadero'}${crit ? '. ' + plain(crit) : ''}` : '' });
  }
  function opciones(ti, q, op, ok, { ins = '', id = '' } = {}) {
    const y = bajo(ins), W = id ? 7 : 11.93, corta = op.length > 1 && Math.max(...op.map(s => alto(s, (W - .25) / 2 - 1.2, 24))) < .5, col = corta ? 2 : 1, fil = Math.ceil(op.length / col), w = (W - .25 * (col - 1)) / col;
    const tot = 6.8 - y; let z = 36, za = 28, hq, ho;
    for (; ; z -= 2) { za = Math.max(16, Math.min(28, z)); hq = alto(q, W, z, 1) + .1; ho = op.map(s => Math.max(.62, alto(s, w - 1.2, za) + .22)); const a = Array.from({ length: fil }, (_, f) => Math.max(...ho.slice(f * col, f * col + col))); ho = a; if (hq + .3 + a.reduce((x, v) => x + v + .16, 0) <= tot || z <= 16) break; }
    const sob = Math.max(0, Math.min(.5, (tot - hq - .3 - ho.reduce((x, v) => x + v + .16, 0)) / fil)), els = [chico(ins), T(.7, y, W, hq, q, z, { b: 1, an: 't', n: 'Pregunta' })], fin = []; let yy = y + hq + .3;
    ho.forEach((h, f) => { for (let c = 0; c < col; c++) { const k = f * col + c; if (k >= op.length) continue; const x = .7 + c * (w + .25), H = h + sob, letra = LT[k], una = (bien, p) => [R(x, yy, w, H, { f: bien ? 'okc' : 'cl', ps: pars(op[k]), z: za, c: 'tx', b: bien, an: 'm', pd: [.95, .06, .25, .06], p, n: (bien ? 'Correcta ' : 'Alternativa ') + letra }), el_(x + .2, yy + H / 2 - .27, .54, { f: bien ? 'ok' : 'bg', l: bien ? 'ok' : 'a1', lw: 1.5, ps: pars(letra), z: 18, b: 1, c: bien ? 'bg' : 'a1', al: 'c', an: 'm', p, n: 'Letra ' + letra })]; els.push(una(0)); if (k === ok && clic) fin.push(una(1, paso())); } yy += h + sob + .16; });
    L('contenido', ti, [els, id ? enCaja(id, 7.95, y, 4.68, 6.8 - y, { n: 'Imagen' }) : 0, fin], { nt: ok != null ? `Respuesta: ${LT[ok]}) ${plain(op[ok])}` : '' });
  }
  /* Dos listas: a la izquierda va un círculo que se completa con un clic. izq: { s, r: respuesta }; der: { s, l: letra }.
     Si no caben con letra legible se reparten en grupos: cada concepto queda con su definición y con la misma letra del papel. */
  function parejas(ti, ins, izq, der) {
    const y = bajo(ins), H = 6.85 - y, wi = der.length ? 4.2 : 11.1, wd = 6, g = .12, filas = (I, D, z) => Array.from({ length: Math.max(I.length, D.length) }, (_, k) => Math.max(.56, I[k] ? alto(I[k].s, wi - .3, z) + .14 : 0, D[k] ? alto(D[k].s, wd - .3, z) + .14 : 0)), suma = h => h.reduce((a, b) => a + b + g, 0);
    const mejor = (I, D, m) => { for (let z = 30; z >= m; z -= 2) { const h = filas(I, D, z); if (suma(h) <= H) return [z, h]; } return null; }, sobra = der.filter(d => !izq.some(i => i.r === d.l)); let gs;
    for (let n = 1; n <= izq.length; n++) { const t = Math.ceil(izq.length / n); gs = Array.from({ length: Math.ceil(izq.length / t) }, (_, k) => izq.slice(k * t, k * t + t)).map((I, k, a) => [I, der.length ? der.filter(d => I.some(i => i.r === d.l) || sobra.indexOf(d) % a.length === k) : []]); if (gs.every(x => mejor(...x, 18))) break; }
    gs.forEach(([I, D], q) => {
      let [z, hs] = mejor(I, D, 10) || [10, filas(I, D, 10)]; const ex = Math.max(0, Math.min(.4, (H - suma(hs)) / hs.length)); hs = hs.map(h => h + ex);
      const els = [chico(ins)], fin = [], bola = (x, y, h, s, o) => el_(x, y + h / 2 - .27, .54, { ps: pars(s), z: 18, b: 1, al: 'c', an: 'm', ...o }); let Y = y;
      hs.forEach((h, k) => { if (I[k]) { els.push(bola(.7, Y, h, '', { l: 'a1', lw: 1.5, c: 'a1', n: 'Casilla ' + (k + 1) }), R(1.4, Y, wi, h, { r: .1, f: 'cl', ps: pars(I[k].s), z, c: 'tx', an: 'm', pd: [.15, .04, .15, .04], n: 'Concepto ' + (k + 1) })); if (clic) fin.push(bola(.7, Y, h, I[k].r, { f: 'ok', l: 'ok', lw: 1.5, c: 'bg', p: paso(), n: 'Respuesta ' + (k + 1) })); }
        if (D[k]) els.push(bola(5.95, Y, h, D[k].l, { f: 'a1', c: 'bg', n: 'Letra ' + D[k].l }), T(6.63, Y, wd, h, D[k].s, z, { n: 'Definición ' + D[k].l })); Y += h + g; });
      L('contenido', de(ti, q, gs.length), [els, fin], { nt: I.map(i => `${plain(i.s)}: ${i.r}`).join('\n') });
    });
  }
  /* Tabla: tarjetas si es breve, una diapositiva por fila si es para responder, o tabla con las filas que quepan */
  function tabla(tb, ti, ins) {
    const n = tb.h.length, F = tb.rows.filter(r => r.c.some(plain)), hd = tb.h.some(plain), J = tb.h.map((_, j) => j); if (!F.length) return;
    const huec = J.filter(j => F.every(r => vacia(r.c[j]))), dado = J.filter(j => !huec.includes(j)), len = s => plain(s).length, resp = J.some(j => F.some(r => tieneH(r.c[j])));
    if (F.length < 9 && huec.length && huec.length < 4 && dado.length && F.some(r => dado.reduce((a, j) => a + len(r.c[j]), 0) > 45) && dado.every(j => F.every(r => !tieneH(r.c[j])))) return F.forEach((r, k) => { const l = dado.filter(j => plain(r.c[j])), rs = huec.map(j => ({ t: plain(tb.h[j]) || 'Respuesta', r: llena(r.c[j]).replace(/<\/?[bu]>/g, '') })); enunciado(de(ti, k, F.length), l.map((j, i) => i && plain(tb.h[j]) ? `<b>${tb.h[j]}:</b> ${r.c[j]}` : r.c[j]).join('\n'), { ins, cajas: rs, nt: rs.filter(c => plain(c.r)).map(c => `${c.t}: ${plain(c.r)}`).join('\n') }); });
    if (!resp && !tb.num && F.length > 1 && F.length < 5 && n > 1 && n < 4 && hd && F.every(r => r.c.every(plain) && len(r.c[0]) < 27)) {
      const y = bajo(ins), d = F.length === 3, w = d ? 11.93 : 5.84, fil = d ? 3 : Math.ceil(F.length / 2), h = Math.min(F.length < 3 ? 3.6 : 9, (6.8 - y - .25 * (fil - 1)) / fil), rot = J.map(j => n > 2 && j && F.every(r => len(r.c[j]) < 40) ? `<b>${tb.h[j]}${/[:….?]$/.test(plain(tb.h[j])) ? '' : ':'}</b> ` : ''), ps = F.map((r, i) => { const l = d ? i === 1 : i === 0 || i === 3; return [{ s: r.c[0], z: 28, b: 1, c: l ? 'bg' : 'a1' }, ...r.c.slice(1).map((s, j) => rot[j + 1] ? { s: rot[j + 1] + s, z: d ? 22 : 20, c: l ? 'a3' : 'sv' } : { s })]; }), z = cabe('', 1, 1, 26, 26) && [26, 24, 22, 20].find(z => ps.every(p => alto(p, w - .7, z) <= h - .2));
      if (z) return L('contenido', ti, [chico(ins), F.map((r, i) => R(.7 + (d ? 0 : i % 2) * (w + .25), y + (d ? i : i >> 1) * (h + .25), w, h, { f: (d ? i === 1 : i === 0 || i === 3) ? 'a1' : 'cl', c: (d ? i === 1 : i === 0 || i === 3) ? 'bg' : 'tx', ps: ps[i], z, an: 'm', pd: [.35, .1, .35, .1], p: pr.ir ? paso() : 0, n: 'Tarjeta ' + (i + 1) }))]);
    }
    const y = bajo(ins), H = 6.8 - y, AT = tb.num ? 11.33 : 11.93, an = (() => { let w = anchos({ ...tb, num: false }).map(p => p * AT / 100); const m = J.map(j => Math.min(AT / n * 1.25, palabra([tb.h[j], ...F.map(r => llena(r.c[j]))], 28) + .4)), cort = w.map((x, j) => x < m[j]), falta = cort.reduce((a, c, j) => a + (c ? m[j] : 0), 0), resto = w.reduce((a, x, j) => a + (cort[j] ? 0 : x), 0); w = w.map((x, j) => cort[j] ? m[j] : Math.max(.8, x * (AT - falta) / resto)); const t = w.reduce((a, b) => a + b); return w.map(x => x * AT / t); })(), cw = tb.num ? [.6, ...an] : an, nv = tb.num ? [''] : [], fila = (r, i, f) => [...(tb.num ? [String(i + 1)] : []), ...r.c.map(s => f ? llena(s) : vacia(s) ? '' : raya(s))], altoF = (c, z, b) => Math.max(z * 2.1 / 72, ...c.map((s, j) => (s ? alto(s, cw[j] - .3, z, b) : 0) + .2));
    const hh = z => hd ? altoF([...nv, ...tb.h], z, 1) : 0; let z = 28; const hf = z => F.map((r, i) => altoF(fila(r, i, 1), z)); while (z > 18 && hh(z) + hf(z).reduce((a, b) => a + b) > H) z -= 2; if (hh(z) > H / 2 || Math.max(...hf(z)) + hh(z) > H) z = 14;
    const gs = [[]]; let ac = hh(z); hf(z).forEach((h, i) => { if (gs.at(-1).length && ac + h > H) { gs.push([]); ac = hh(z); } gs.at(-1).push(i); ac += h; });
    for (const g of gs) { const b0 = [...(hd ? [hh(z)] : []), ...g.map(i => hf(z)[i])], mas = Math.max(0, Math.min(.3, (H - b0.reduce((a, b) => a + b)) / b0.length)), hs = b0.map(h => h + mas), hay = g.some(i => F[i].c.some(tieneH)), mk = (f, o) => ({ tb: { w: cw, h: hs, z, hd, k: tb.num, rows: [...(hd ? [[...nv, ...tb.h]] : []), ...g.map(i => fila(F[i], i, f))] }, x: .7, y, w: 11.93, h: hs.reduce((a, b) => a + b), n: f ? 'Tabla con respuestas' : 'Tabla', ...o }); L('contenido', ti, [chico(ins), mk(0), hay && clic ? mk(1, { p: paso() }) : 0], { nt: g.flatMap(i => F[i].c.filter(tieneH).map(s => plain(llena(s)))).join('\n') }); }
  }
  function ejemplo(ti, b, id) {
    if (id) foto1(ti, id); const head = b[0].p, us = unir(b.slice(1)), hd = Math.min(2.2, Math.max(1.1, alto(head, 11.2, 26) + .3)), zh = cabe(head, 11.2, hd - .2, 26, 16) || 16, y0 = 1.6 + hd + .4, H = 6.95 - y0; let z = 26; const hs = z => us.map(s => Math.max(.76, alto(llena(s), 10.75, z))); while (z > 20 && hs(z).reduce((a, h) => a + h + .24, -.24) > H) z -= 2;
    const gs = [[]]; let ac = 0; hs(z).forEach((h, i) => { if (gs.at(-1).length && ac + h > H) { gs.push([]); ac = 0; } gs.at(-1).push(i); ac += h + .24; });
    for (const g of gs) { let y = y0; L('contenido', ti, [R(.7, 1.6, 11.93, hd, { f: 'tx', ps: pars(head), z: zh, c: 'bg', an: 'm', pd: [.35, .08, .35, .08], n: 'Ejemplo' }), g.map(i => { const h = hs(z)[i], p = pr.ir ? paso() : 0, fin = /^respuesta\b/i.test(plain(us[i])), e = [el_(.7, y + h / 2 - .36, .72, { f: fin ? 'ok' : 'a1', ps: pars(String(i + 1)), z: 24, b: 1, c: 'bg', al: 'c', an: 'm', p, n: 'Número ' + (i + 1) }), T(1.8, y, 10.83, h, raya(us[i]), z, { p, n: 'Paso ' + (i + 1) }), tieneH(us[i]) && clic ? T(1.8, y, 10.83, h, llena(us[i]), z, { f: 'bg', p: paso(), n: 'Respuesta ' + (i + 1) }) : 0]; y += h + .24; return e; })]); }
  }
  function lectura(ti, us) { // texto corrido, repartido en las diapositivas que haga falta
    const z = 24, w = 11.6, H = 5.3, ps = us.flatMap(s => partir(s, w, H, z)), gs = [[]]; for (const s of ps) { if (gs.at(-1).length && alto([...gs.at(-1), s], w, z) > H) gs.push([]); gs.at(-1).push(s); }
    gs.forEach((g, i) => L('contenido', de(ti, i, gs.length), [T(.7, 1.6, w, H, g, z, { an: 't', n: 'Texto' })]));
  }
  const pieza = it => {
    const t = it.type, bt = plain(it.bt), ti = plain(it.title) || bt || (t === 'tab' ? plain(it.tb.h[0]) : '') || (/^(exp|img)$/.test(t) ? sec : '') || PZ[t].name; if (plain(it.title)) sec = plain(it.title);
    const n = it.rows?.length || 0, ins = it.ins || '', LL = (it.rows || []).filter(r => plain(r.q));
    if (t === 'exp') { const u = unir(bloques(it.body)); if (!u.length) return it.img && foto1(ti, it.img); const l = u.length === 1 && oraciones(u[0]).length < 6 ? oraciones(u[0]) : u; return ideas(ti, l.length > 1 && l.every(s => plain(s).length < 220) ? l : u, it.img); }
    if (t === 'rec') {
      const b = bloques(it.body), T0 = bt || ti, li = b.some(x => x.li); if (b.length || it.img) {
        const z = it.est === 'clave' && !it.img && !li && cabe(b.map(x => raya(x.p)), 8.1, 4.4, 38, 26); if (z) { const tx = b.map(x => x.p), h = tx.some(tieneH); L('concepto', T0, [T(.8, 1.75, 8.1, 4.5, tx.map(raya), z, { c: 'bg', n: 'Concepto' }), h && clic ? T(.8, 1.75, 8.1, 4.5, tx.map(llena), z, { c: 'bg', f: 'tx', p: paso(), n: 'Respuesta' }) : 0], { nt: h ? plain(tx.map(llena).join('\n')) : '' }); }
        else if (li && b[0].p && alto(b[0].p, 11.2, 20) < 2) ejemplo(T0, b, it.img); else if (b.length) ideas(T0, unir(b), it.img); else foto1(T0, it.img);
      } if (it.tb) tabla(it.tb, T0, ''); return;
    }
    if (t === 'tab') return tabla(it.tb, ti, ins);
    if (t === 'img') return it.img && foto1(ti, it.img, it.pie);
    if (t === 'txt') return it.parts.forEach(p => { const T0 = plain(p.title) || ti; if (p.img) foto1(T0, p.img); if (plain(p.body)) lectura(T0, trozos(p.body, p.verse ? /\n\s*\n/ : /\n/)); if (plain(p.src) && o.length) o.at(-1).nt = 'Fuente: ' + plain(p.src); });
    if (t === 'esp') return plain(ins) && enunciado(ti, ins);
    if (t === 'pre') { if (!LL.length) return plain(ins) && enunciado(ti, ins); return LL.forEach((r, k) => enunciado(de(ti, k, LL.length), r.q, { ins, cajas: plain(r.crit) ? [{ t: 'Respuesta esperada', r: r.crit }] : [], nt: plain(r.crit) ? 'Respuesta esperada: ' + plain(r.crit) : '' })); }
    if (t === 'alt') { const l = it.parts.filter(p => plain(p.q)); return l.forEach((p, k) => opciones(de(ti, k, l.length), p.q, p.a.map(x => x || '…'), p.ok, { id: p.img })); }
    if (t === 'vf') return LL.forEach((r, k) => vofa(de(ti, k, LL.length), r.q, r.ok ? +(r.ok === 'F') : null, r.ok === 'F' && plain(r.crit) ? r.crit : ''));
    if (t === 'com') {
      const c = it.caja ? caja(it) : [], us = trozos(it.body, /\n/); if (!us.length) return; const banco = c.join('   ·   '), hb = c.length ? alto(banco, 11.2, 22, 1) + .25 : 0, y = bajo(ins), w = 11.93, H = 6.8 - y - (hb ? hb + .3 : 0); let z = 32; while (z > 22 && alto(us.map(llena), w, z) > H) z -= 2;
      const gs = [[]]; for (const s of us.flatMap(s => partir(s, w, H, z))) { if (gs.at(-1).length && alto([...gs.at(-1), s].map(llena), w, z) > H) gs.push([]); gs.at(-1).push(s); }
      return gs.forEach((g, i) => { const Y = y + (hb ? hb + .3 : 0), h = alto(g.map(llena), w, z) + .1, m = Math.max(h, alto(g.map(raya), w, z) + .1); L('contenido', de(ti, i, gs.length), [chico(ins), hb ? R(.7, y, 11.93, hb, { f: 'cl', ps: pars(banco), z: 22, b: 1, c: 'a1', al: 'c', an: 'm', pd: [.3, .05, .3, .05], n: 'Palabras' }) : 0, T(.7, Y, w, m, g.map(raya), z, { an: 't', n: 'Oraciones' }), g.some(tieneH) && clic ? T(.7, Y, w, m, g.map(llena), z, { an: 't', f: 'bg', p: paso(), n: 'Respuestas' }) : 0], { nt: g.map(s => plain(llena(s))).join('\n') }); });
    }
    if (t === 'par') { const DF = [...it.rows, ...it.ext]; return it.rows.some(r => plain(r.c)) && parejas(ti, 'Une cada concepto con la letra de su definición.', it.rows.map(r => ({ s: r.c || '…', r: LT[it.ord.indexOf(r.id)] })), it.ord.map((id, k) => ({ s: DF.find(x => x.id === id)?.d || '…', l: LT[k] }))); }
    if (t === 'sec') return it.rows.some(r => plain(r.t)) && parejas(ti, '¿En qué orden ocurrieron los hechos?', it.ord.map(id => { const j = it.rows.findIndex(r => r.id === id); return { s: it.rows[j].t || '…', r: String(j + 1) }; }), []);
    if (t === 'aut') { if (!LL.length) return; const cw = [11.93 - it.lv.length * 1.9, ...it.lv.map(() => 1.9)], rows = [['', ...it.lv], ...LL.map(r => [r.q, ...it.lv.map(() => '')])], z = 22, h = rows.map((r, i) => Math.max(.7, ...r.map((s, j) => (s ? alto(s, cw[j] - .3, z, !i) : 0) + .22))); return L('contenido', ti, [{ tb: { w: cw, h, z, hd: 1, rows }, x: .7, y: 1.7, w: 11.93, h: h.reduce((a, b) => a + b), n: 'Autoevaluación' }]); }
  };
  const propia = e => {
    const ti = plain(e.title), q = plain(e.q) ? e.q : '', v = enlace(e.url), hayV = v || e.vn;
    if (hayV) L('oscura', ti || 'Observa', [{ vd: e.id, v, vn: v ? '' : e.vn, x: 1.52, y: 1.4, w: 10.293, h: 5.79, n: 'Video' }]);
    if (e.img) {
      const d = dim(e.img), r = d.w / d.h, lado = e.modo === 'lado' || e.modo === 'auto' && r < 1.3 && q;
      if (lado && q) { const z = cabe(q, 5.9, 5.1, 34, 18) || 18; return L('lado', ti || 'Observa', [enCaja(e.img, 7.633, .3, 5.4, 6.9, { n: 'Imagen' }), T(.7, 1.65, 6.1, 5.2, q, z, { n: 'Pregunta', p: ir(1) })]); }
      if (!q && ti) return L('oscura', ti, [enCaja(e.img, .7, 1.4, 11.93, 5.8, { n: 'Imagen' })]);
      const im = e.modo === 'llena' || e.modo === 'auto' && r >= 1.3 && r < 2.3 ? cubre(e.img, 0, 0, DW, DH) : enCaja(e.img, 0, 0, DW, DH); if (!q) return L('pleno', 'Imagen', [{ ...im, n: 'Imagen' }]);
      const z = cabe(q, 11.2, 1.8, 32, 18, 1) || 18, h = alto(q, 11.2, z, 1) + .4; return L('pleno', q, [{ ...im, n: 'Imagen' }, R(.7, e.pos === 'a' ? .45 : 7.05 - h, 11.93, h, { f: 'bg', ps: pars(q), z, b: 1, c: 'tx', al: 'c', an: 'm', pd: [.3, .1, .3, .1], p: paso(), n: 'Pregunta' })]);
    }
    if (q) enunciado(ti || 'Para pensar', q);
  };
  for (const b of orden(ev)) {
    blk = b.k;
    if (b.k === 'ini') { const l = ev.logo && src(ev.logo) ? enCaja(ev.logo, 0, 0, 3, 1.05) : 0; L('portada', ev.title || 'Nombre de la guía', [l ? [R(.9, .65, l.w + .3, l.h + .3, { r: .1, f: 'bg', n: 'Fondo del logo' }), { ...l, x: 1.05, y: .8, n: 'Logo' }] : [0, 1, 2].map(i => el_(.9 + i * .567, .9, .42, { l: 'bg', lw: 2.25, f: i === 1 ? 'bg' : '', n: 'Marca ' + (i + 1) })), T(.9, 5.2, 7.4, 1.2, [ev.subject, ev.nivel].filter(plain).join(' · ') || ' ', 26, { c: 'bg', an: 't', n: 'Curso' })]); }
    else if (b.k === 'obj') { if (pr.v.obj !== false) { sec = ''; L('circulo', 'Objetivo', [T(5.6, .9, 7, 5.7, ev.obj, cabe(ev.obj, 7, 5.6, 36, 18) || 18, { n: 'Objetivo' })]); } }
    else if (b.e) propia(b.e); else { if (seVe(pr, b.it)) pieza(b.it); else if (plain(b.it.title)) sec = plain(b.it.title); }
  }
  return o;
}
/* ---------- una diapositiva en pantalla ---------- */
const globo = (w, h) => { const r = Math.min(w, h) * .16667, x = w * (.5 - .20833), y = h * 1.125, a = w / 6, b = w * 5 / 12; return `M0 ${r}A${r} ${r} 0 0 1 ${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${b}L${x} ${y}L${a} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}Z`; };
const caja_ = e => `left:${e.x.toFixed(3)}in;top:${e.y.toFixed(3)}in;width:${e.w.toFixed(3)}in;height:${e.h.toFixed(3)}in;`;
function elem(e, vivo) {
  const pa = e.p ? ` data-paso="${e.p}"` : '';
  if (e.im) { const c = e.crop; return `<div class="e"${pa} style="${caja_(e)}overflow:hidden"><img src="${src(e.im)}" alt="" style="position:absolute;${c ? `width:${100 / (1 - 2 * c[0])}%;height:${100 / (1 - 2 * c[1])}%;left:${-100 * c[0] / (1 - 2 * c[0])}%;top:${-100 * c[1] / (1 - 2 * c[1])}%` : 'inset:0;width:100%;height:100%'}"></div>`; }
  if (e.tb) { const t = e.tb; return `<div class="e"${pa} style="${caja_(e)}background:var(--bg)"><table style="font-size:${t.z}pt"><colgroup>${t.w.map(w => `<col style="width:${w}in">`).join('')}</colgroup>${t.rows.map((r, i) => `<tr class="${t.hd && !i ? 'h' : ''}" style="height:${t.h[i]}in">${r.map((s, j) => `<td class="${t.k && !j ? 'k' : ''}">${br(s)}</td>`).join('')}</tr>`).join('')}</table></div>`; }
  if (e.vd) return `<div class="e vd"${pa} style="${caja_(e)}">${video(e, vivo)}</div>`;
  const f = e.f ? `var(--${e.f})` : 'none', b = e.l ? `border:${e.lw / 72}in ${e.ds ? 'dashed' : 'solid'} var(--${e.l});` : '', pd = (e.pd || [0, 0, 0, 0]);
  return `<div class="e"${pa} style="${caja_(e)}${e.g === 'gl' ? '' : `background:${f};${b}`}${e.g === 'el' ? 'border-radius:50%;' : e.g === 'rr' ? `border-radius:${Math.min(e.r, e.h / 2)}in;` : ''}">${e.g === 'gl' ? `<svg viewBox="0 0 ${e.w} ${e.h}" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible"><path d="${globo(e.w, e.h)}" fill="${f}"/></svg>` : ''}${e.ps ? `<div class="t" style="padding:${[1, 2, 3, 0].map(i => pd[i] + 'in').join(' ')};justify-content:${{ t: 'flex-start', m: 'center' }[e.an]};font-size:${e.z}pt;${e.b ? 'font-weight:700;' : ''}color:var(--${e.c});${e.al === 'c' ? 'text-align:center' : ''}"><div>${pHtml(e.ps, e.z)}</div></div>` : ''}</div>`;
}
const TRI = '<svg class="tri" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="#fff"/><path d="M38 27L76 50L38 73Z" fill="var(--a1)"/></svg>';
function video(e, vivo) {
  const f = VIDS.get(e.vd), av = (s, x = '') => `<div class="cv"${x}>${s}</div>`;
  if (e.v) return av(`${TRI}<span>${e.v.id ? 'Video de YouTube' : 'Video en otra página'}</span>${vivo ? `<a href="${esc(e.v.url)}" target="_blank" rel="noopener">${e.v.id ? 'Abrir en YouTube' : 'Abrir el video'}</a>` : ''}`, vivo && e.v.id ? ` data-yt="${e.v.id}" data-s="${e.v.s}" role="button" tabindex="0" aria-label="Reproducir el video"` : '');
  if (!f) return av(`<span>Falta el archivo «${esc(e.vn)}». Elígelo de nuevo en la pestaña Presentación.</span>`);
  return vivo ? `<video src="${f.url}" poster="${f.po}" controls playsinline preload="metadata"></video>` : `<img src="${f.po}" alt="" style="width:100%;height:100%;object-fit:contain">${TRI}`;
}
const vars = t => Object.entries(TEMAS[t] || TEMAS.rojo).filter(([k]) => k !== 'n').map(([k, v]) => `--${k}:#${v}`).join(';');
function dibujaL(d, i, tema, vivo) {
  const l = LAM[d.lam], t = l.t; return nodo(`<div class="dia" style="${vars(tema)};background:var(--${l.f})">${l.d.map(e => elem(e)).join('')}${t ? elem({ ...t, z: d.z, b: 1, ps: pars(d.ti) }).replace('<p ', '<p class="ti" ') : ''}${d.els.map(e => elem(e, vivo)).join('')}${l.nc ? `<div class="e" style="left:12.2in;top:6.95in;width:.65in;text-align:right;font-size:12pt;color:var(--${l.nc})">${i + 1}</div>` : ''}</div>`);
}
