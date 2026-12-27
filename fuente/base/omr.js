/* Motor de Lápiz Mina: geometría de la hoja, lectura óptica y PDF. Sin dependencias ni DOM. */
(function (G) {
'use strict';
const PW = 612, PH = 792, R = 6.2, GAP = 17;
const MK = [[42, 42], [570, 42], [570, 750], [42, 750]]; // centros de las 4 marcas, en sentido horario
const STRIP = { x: 130, y: 745, w: 11, h: 11, n: 32 };
const L = 'ABCDEFGHIJ';
/* Tipos de ítem. Por dentro toda respuesta es una letra (A = primera burbuja); lab da lo que se imprime. */
const TYPES = {
  alt: { name: 'Alternativas', title: 'Selección múltiple', min: 2, max: 5 },
  vf: { name: 'Verdadero o falso', title: 'Verdadero o falso', min: 2, max: 2 },
  par: { name: 'Términos pareados', title: 'Términos pareados: marca la letra que corresponde a cada número', min: 2, max: 10 },
  sec: { name: 'Secuencia de hechos', title: 'Secuencia: marca el lugar que ocupa cada hecho', min: 2, max: 9 }
};
const labels = (type, n) => type === 'vf' ? ['V', 'F'] : type === 'sec' ? Array.from({ length: n }, (_, i) => String(i + 1)) : [...L.slice(0, n)];
const itemsOf = t => t.items || [{ type: 'alt', n: t.nQ, opt: t.nOpt }];
const qinfo = t => itemsOf(t).flatMap((it, s) => { const lab = labels(it.type, it.opt); return Array.from({ length: it.n }, (_, i) => ({ s, first: !i, it, lab })); });
const hasDevB = t => t.dev.length > 0 && (t.devB ?? !t.items); // burbujas de puntaje para el docente
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];

/* ---------- código de la hoja: prueba 12 bits, curso 7, diseño 5, control 8 ---------- */
function crc8(bits) {
  let c = 0x5A;
  for (const b of bits) { c ^= b << 7; c = c & 128 ? ((c << 1) ^ 7) & 255 : (c << 1) & 255; }
  return c;
}
const toBits = (v, n) => Array.from({ length: n }, (_, i) => (v >> (n - 1 - i)) & 1);
const toNum = b => b.reduce((a, x) => a * 2 + x, 0);
function layoutHash(t) {
  let h = 7;
  for (const c of (t.items ? ['v2', t.forms, ...t.items.map(i => i.type + i.n + '/' + i.opt + (i.just ? 'j' + i.just : '')), hasDevB(t) ? 'b' : '', ...t.dev.map(d => [d.max, d.esp, wrap(d.name || '', 10, 470).length])] : [t.nQ, t.nOpt, t.forms, ...t.dev.map(d => d.max)]).join(',')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (h ^ (h >>> 5) ^ (h >>> 11)) & 31;
}
function encode(test, courseCode) {
  const b = [...toBits(test.code, 12), ...toBits(courseCode || 0, 7), ...toBits(layoutHash(test), 5)];
  return [...b, ...toBits(crc8(b), 8)];
}
function decode(bits) {
  const b = bits.slice(0, 24);
  if (crc8(b) !== toNum(bits.slice(24))) return null;
  return { test: toNum(b.slice(0, 12)), course: toNum(b.slice(12, 19)), hash: toNum(b.slice(19)) };
}

/* ---------- geometría ---------- */
function layout(t) {
  const rows = [], row = (kind, i, x, y, n) =>
    rows.push({ kind, i, b: Array.from({ length: n }, (_, k) => [x + k * GAP, y]) });
  row('num', 0, 392, 68, 10); row('num', 1, 392, 87, 10);
  if (t.forms > 1) row('form', 0, 392, 108, t.forms);
  if (t.items) return layout2(t, rows, row);
  const devH = t.dev.length ? 20 + t.dev.length * 17 : 0;
  const top = 142, avail = 722 - devH - top;
  let cols = 1;
  const need = c => { const r = Math.ceil(t.nQ / c); return (avail - 4 * Math.floor((r - 1) / 5)) / r; };
  while (cols < 4 && need(cols) < 18.5) cols++;
  const per = Math.ceil(t.nQ / cols), rh = Math.min(22, need(cols));
  const cw = 484 / cols, inner = 24 + t.nOpt * GAP;
  for (let q = 0; q < t.nQ; q++) {
    const c = Math.floor(q / per), r = q % per;
    const x = 64 + c * cw + Math.max(0, (cw - inner) / 2) + 24 + GAP / 2;
    row('q', q, x, top + r * rh + 4 * Math.floor(r / 5) + rh / 2, t.nOpt);
  }
  const dy = 722 - devH + 20;
  t.dev.forEach((d, i) => row('dev', i, 350, dy + i * 17 + 8, d.max + 1));
  return { rows, devY: 722 - devH, rh };
}

const LH = 21; // alto de cada renglón para escribir
const devBlock = d => wrap(d.name || 'Desarrollo', 10, 470).length * 13 + (d.esp || 0) * LH + 16;
/* Hoja con varios ítems: una franja por ítem; el espacio de desarrollo va debajo si cabe */
function layout2(t, rows, row) {
  const HEAD = 20, SEP = 6, top = 134, devH = hasDevB(t) ? 20 + t.dev.length * 17 : 0, floor = 724 - devH;
  const wr = t.dev.filter(d => d.esp), wrH = wr.length ? 22 + wr.reduce((a, d) => a + devBlock(d), 0) : 0;
  const JH = i => i.just ? i.just * LH + 2 : 0; // alto fijo por pregunta cuando lleva renglones para justificar
  const maxC = i => i.just ? 1 : Math.min(5, Math.max(1, Math.floor(484 / (32 + i.opt * GAP))));
  const plan = avail => {
    const c = t.items.map(() => 1), nr = () => t.items.map((it, i) => Math.ceil(it.n / c[i]));
    const h = rh => t.items.length * (HEAD + SEP) + nr().reduce((a, n, i) => a + n * (JH(t.items[i]) || rh), 0);
    while (h(19) > avail) {
      let b = -1; nr().forEach((n, i) => { if (c[i] < maxC(t.items[i]) && n > 1 && (b < 0 || n > nr()[b])) b = i; });
      if (b < 0) break; c[b]++;
    }
    const rest = nr().reduce((a, n, i) => a + (t.items[i].just ? 0 : n), 0), left = avail - h(0);
    return { c, rh: rest ? Math.min(21, left / rest) : left < 0 ? 0 : 21 };
  };
  let front = wrH > 0, pl = plan(floor - top - wrH);
  if (!front || pl.rh < 17) { front = false; pl = plan(floor - top); }
  const { c, rh } = pl, heads = []; let y = top, q = 0;
  t.items.forEach((it, s) => {
    heads.push({ s, y: y + 12 }); y += HEAD;
    const per = Math.ceil(it.n / c[s]), cw = 484 / c[s], H = JH(it) || rh;
    for (let i = 0; i < it.n; i++, q++) row('q', q, 64 + Math.floor(i / per) * cw + 24 + GAP / 2, y + (i % per) * H + (it.just ? LH : rh) / 2, it.opt);
    y += per * H + SEP;
  });
  if (hasDevB(t)) t.dev.forEach((d, i) => row('dev', i, 350, floor + 20 + i * 17 + 8, Math.min(10, d.max) + 1));
  return { rows, devY: floor, rh, heads, front, endY: y, over: rh < 14.8 };
}

/* ---------- dibujo de la hoja como lista de operaciones (sirve para PDF y para canvas) ---------- */
/* Logo JPEG {d: base64, w, h, el?: imagen ya cargada para canvas}. Devuelve el ancho que ocupa con su margen. */
function logoOp(ops, l, x, y, mh, mw) {
  if (!l) return 0;
  const k = Math.min(mh / l.h, mw / l.w), w = l.w * k, h = l.h * k;
  ops.push({ t: 'img', x, y: y + (mh - h) / 2, w, h, l }); return w + 9;
}
function sheetOps(t, o = {}) {
  const ops = [], lay = layout(t), Q = qinfo(t);
  const rect = (x, y, w, h, g = 0) => ops.push({ t: 'rect', x, y, w, h, g });
  const text = (s, x, y, z, k = {}) => ops.push({ t: 'text', s: String(s), x, y, z, g: 0, ...k });
  const line = (x1, y1, x2, y2, g = 0.4) => ops.push({ t: 'line', x1, y1, x2, y2, g });
  for (const [x, y] of MK) { rect(x - 14, y - 14, 28, 28); rect(x - 10, y - 10, 20, 20, 1); rect(x - 6, y - 6, 12, 12); }
  encode(t, o.courseCode).forEach((b, i) => b && rect(STRIP.x + i * STRIP.w, STRIP.y, STRIP.w, STRIP.h));
  const lw = logoOp(ops, o.logo, 66, 24, 47, 100), hx = 66 + lw, hm = 290 - lw;
  const fitText = (s, y, z, k) => { while (z > 7 && tw(String(s), z, k.b) > hm) z -= .25; text(s, hx, y, z, { ...k, max: hm }); }; // achica antes de cortar
  if (t.cole) fitText(t.cole, 30, 8.5, { g: .3 });
  fitText(t.title, 44, 14, { b: 1 });
  const fe = t.date && t.date.split('-').reverse().join('-');
  if (t.prof) { fitText(t.subject ? 'Asignatura: ' + t.subject : fe, 57, 9, { g: .2 }); fitText(['Profesor/a: ' + t.prof, t.subject && fe].filter(Boolean).join('  ·  '), 69, 9, { g: .2 }); }
  else fitText([t.subject, fe].filter(Boolean).join('  ·  '), 58, 9, { g: .3 });
  text('Nombre', 66, 84, 8, { g: .3 }); line(104, 86, 345, 86);
  if (o.name) text(o.name, 106, 83, 11, { b: 1, max: 236 });
  text('Curso', 66, 106, 8, { g: .3 }); line(104, 108, 215, 108);
  if (o.course) text(o.course, 106, 105, 11, { b: 1, max: 106 });
  text('Fecha', 225, 106, 8, { g: .3 }); line(252, 108, 345, 108);
  text(t.instr || INSTR, 66, 125, 7.5, { g: .3, max: 480 });
  text('Número de lista', 366, 52, 8.5, { b: 1 });
  text('Dec.', 366, 71, 7, { g: .3 }); text('Uni.', 366, 90, 7, { g: .3 });
  if (t.forms > 1) text('Forma', 360, 111, 7.5, { b: 1 });
  for (const { s, y } of lay.heads || []) { const it = t.items[s]; text(`${t.items.length > 1 ? ROMAN[s] + '. ' : ''}${it.title || TYPES[it.type].title}`, 66, y, 9.5, { b: 1, max: 480 }); }
  if (lay.front) writing(ops, t.dev.filter(d => d.esp), lay.endY + 4, t);
  if (!lay.front && t.items && t.dev.some(d => d.esp)) text('El desarrollo se responde al reverso de esta hoja', 306, 735, 8.5, { b: 1, a: 'c' });
  if (hasDevB(t)) {
    line(64, lay.devY + 5, 548, lay.devY + 5);
    text(t.items ? 'Puntaje de desarrollo: lo marca el profesor o profesora' : 'Desarrollo: esta parte la marca el profesor o profesora', 66, lay.devY + 16, 8, { b: 1 });
  }
  for (const r of lay.rows) {
    const [x0, y] = r.b[0];
    if (r.kind === 'q') text(r.i + 1, x0 - 13, y + 3.2, 9, { b: 1, a: 'r' });
    if (r.kind === 'q') for (let j = 0; j < (Q[r.i].it.just || 0); j++) line(r.b.at(-1)[0] + 16, y + 7 + j * LH, Q[r.i].it.jp && !j ? 506 : 548, y + 7 + j * LH, .6);
    if (r.kind === 'q' && Q[r.i].it.just && Q[r.i].it.jp) { rect(512, y - 6, 36, 14, .93); text('/ ' + String(Q[r.i].it.jp).replace('.', ','), 544, y + 4, 8, { a: 'r' }); } // aquí anota el puntaje quien corrige
    if (r.kind === 'dev') text(t.dev[r.i].name || 'Pregunta ' + (r.i + 1), 66, y + 3, 9, { max: 265 });
    r.b.forEach(([x, by], k) => {
      let f = 0;
      if (r.kind === 'num' && o.n) f = k === (r.i ? o.n % 10 : Math.floor(o.n / 10) % 10);
      if (r.kind === 'form' && o.form != null) f = k === o.form;
      if (o.mark) f = f || o.mark(r, k);
      ops.push({ t: 'circ', x, y: by, r: R, f: f ? 1 : 0, g: .35 });
      if (!f) text(r.kind === 'q' ? Q[r.i].lab[k] : r.kind === 'form' ? L[k] : k, x, by + 2.5, 7, { g: .58, a: 'c' });
    });
  }
  return ops;
}

const INSTR = 'Rellena completo el círculo con lápiz oscuro. Una sola marca por pregunta. No escribas sobre los cuadros negros.';
/* Enunciado + renglones. next(y) entrega la hoja siguiente cuando no queda espacio. */
function writing(ops, devs, y, t, next) {
  const T = (s, x, y, z, k = {}) => ops.push({ t: 'text', s: String(s), x, y, z, g: 0, ...k });
  T('Desarrollo', 66, y + 11, 9.5, { b: 1 }); y += 22;
  for (const d of devs) {
    const w = wrap(d.name || 'Desarrollo', 10, 470);
    if (next && y + w.length * 13 + Math.min(3, d.esp) * LH > 745) [ops, y] = next();
    w.forEach((l, i) => T(l, 66, y + 9 + i * 13, 10));
    if (d.max) { ops.push({ t: 'rect', x: 480, y: y + w.length * 13 - 1, w: 68, h: 14, g: .93 }); T(`Puntaje:      / ${d.max}`, 484, y + w.length * 13 + 9, 8); }
    y += w.length * 13;
    for (let i = 0; i < d.esp; i++) {
      if (next && y + LH > 755) [ops, y] = next();
      y += LH; ops.push({ t: 'line', x1: 66, y1: y, x2: i || !d.max ? 548 : 474, y2: y, g: .6 });
    }
    y += 16;
  }
}
/* Todas las páginas de un estudiante: la hoja de respuestas y, si no cupo, las de desarrollo */
function sheetPages(t, o = {}) {
  const out = [sheetOps(t, o)], wr = t.items ? t.dev.filter(d => d.esp) : [];
  if (!wr.length || layout(t).front) return out;
  const next = () => {
    const p = [], T = (s, x, y, z, k = {}) => p.push({ t: 'text', s: String(s), x, y, z, g: 0, ...k });
    const lw = logoOp(p, o.logo, 66, 28, 40, 90); T(t.title, 66 + lw, 48, 13, { b: 1, max: 480 - lw }); T([t.subject, t.prof && 'Profesor/a: ' + t.prof].filter(Boolean).join('  ·  '), 66 + lw, 62, 9, { g: .3, max: 480 - lw });
    T('Nombre', 66, 86, 8, { g: .3 }); T(o.name || '', 106, 85, 11, { b: 1, max: 260 }); p.push({ t: 'line', x1: 104, y1: 88, x2: 370, y2: 88, g: .4 });
    T('Curso', 385, 86, 8, { g: .3 }); T(o.course || '', 414, 85, 11, { b: 1, max: 70 }); p.push({ t: 'line', x1: 412, y1: 88, x2: 485, y2: 88, g: .4 });
    T('N°', 495, 86, 8, { g: .3 }); T(o.n || '', 510, 85, 11, { b: 1 }); p.push({ t: 'line', x1: 508, y1: 88, x2: 548, y2: 88, g: .4 });
    out.push(p); return [p, 104];
  };
  const [p, y] = next(); writing(p, wr, y, t, next); return out;
}

/* ---------- PDF mínimo ---------- */
const HW = { ' ': .278, '.': .278, ',': .278, ':': .278, '-': .333, '(': .333, ')': .333, '/': .278, '%': .889, i: .222, j: .222, l: .222, I: .278, f: .278, t: .278, r: .333, m: .833, w: .722, M: .833, W: .944, c: .5, k: .5, s: .5, v: .5, x: .5, y: .5, z: .5, J: .5, '·': .278 };
const cw1 = c => HW[c] ?? (/[A-ZÁÉÍÓÚÑÜ]/.test(c) ? .7 : .556);
const tw = (s, z, b) => [...s].reduce((a, c) => a + cw1(c), 0) * z * (b ? 1.06 : 1);
function fit(s, z, b, max) {
  if (!max || tw(s, z, b) <= max) return s;
  while (s && tw(s + '...', z, b) > max) s = s.slice(0, -1);
  return s + '...';
}
function wrap(s, z, max) {
  const out = ['']; for (let w of s.split(/\s+/)) {
    while (tw(w, z) > max) { let k = w.length; while (tw(w.slice(0, k), z) > max) k--; if (out.at(-1)) out.push(''); out[out.length - 1] = w.slice(0, k); out.push(''); w = w.slice(k); }
    const a = out.at(-1), b = a ? a + ' ' + w : w; if (tw(b, z) <= max) out[out.length - 1] = b; else out.push(w);
  } return out;
}
function pdf(pages) {
  const f = n => (Math.round(n * 100) / 100).toString();
  const enc = s => [...s].map(c => {
    const k = c.charCodeAt(0);
    if (c === '(' || c === ')' || c === '\\') return '\\' + c;
    if (c === '–' || c === '—') return '-';
    return k < 128 ? c : k < 256 ? '\\' + k.toString(8).padStart(3, '0') : '?';
  }).join('');
  const objs = [], add = s => (objs.push(s), objs.length);
  add(''); add('');
  const F1 = add('<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>');
  const F2 = add('<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>');
  const kids = [], im = new Map();
  for (const o of pages.flat()) if (o.t === 'img' && !im.has(o.l.d)) { const b = atob(o.l.d); im.set(o.l.d, add(`<</Type/XObject/Subtype/Image/Width ${o.l.w}/Height ${o.l.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${b.length}>>stream\n${b}\nendstream`)); }
  const xo = im.size ? `/XObject<<${[...im.values()].map(n => `/I${n} ${n} 0 R`).join('')}>>` : '';
  for (const ops of pages) {
    let s = '';
    for (const o of ops) {
      if (o.t === 'rect') s += `${o.g} g ${f(o.x)} ${f(PH - o.y - o.h)} ${f(o.w)} ${f(o.h)} re f\n`;
      else if (o.t === 'img') s += `q ${f(o.w)} 0 0 ${f(o.h)} ${f(o.x)} ${f(PH - o.y - o.h)} cm /I${im.get(o.l.d)} Do Q\n`;
      else if (o.t === 'line') s += `${o.g} G .7 w ${f(o.x1)} ${f(PH - o.y1)} m ${f(o.x2)} ${f(PH - o.y2)} l S\n`;
      else if (o.t === 'circ') {
        const { x, r } = o, y = PH - o.y, k = r * .5523;
        s += `${o.f ? '0 g 0 G' : o.g + ' G'} .8 w ${f(x + r)} ${f(y)} m ${f(x + r)} ${f(y + k)} ${f(x + k)} ${f(y + r)} ${f(x)} ${f(y + r)} c ${f(x - k)} ${f(y + r)} ${f(x - r)} ${f(y + k)} ${f(x - r)} ${f(y)} c ${f(x - r)} ${f(y - k)} ${f(x - k)} ${f(y - r)} ${f(x)} ${f(y - r)} c ${f(x + k)} ${f(y - r)} ${f(x + r)} ${f(y - k)} ${f(x + r)} ${f(y)} c ${o.f ? 'b' : 's'}\n`;
      } else {
        const z = fit(o.s, o.z, o.b, o.max), w = tw(z, o.z, o.b);
        s += `BT ${o.g} g /F${o.b ? 2 : 1} ${o.z} Tf ${f(o.x - (o.a === 'c' ? w / 2 : o.a === 'r' ? w : 0))} ${f(PH - o.y)} Td (${enc(z)}) Tj ET\n`;
      }
    }
    const c = add(`<</Length ${s.length}>>stream\n${s}endstream`);
    kids.push(add(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Resources<</Font<</F1 ${F1} 0 R/F2 ${F2} 0 R>>${xo}>>/Contents ${c} 0 R>>`));
  }
  objs[0] = '<</Type/Catalog/Pages 2 0 R>>';
  objs[1] = `<</Type/Pages/Count ${kids.length}/Kids[${kids.map(k => k + ' 0 R').join(' ')}]>>`;
  let out = '%PDF-1.4\n'; const off = [];
  objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return Uint8Array.from(out, c => c.charCodeAt(0));
}
function paint(ctx, ops, k = 1) {
  ctx.save(); ctx.scale(k, k); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PW, PH);
  const col = g => { const v = Math.round(g * 255); return `rgb(${v},${v},${v})`; };
  for (const o of ops) {
    ctx.fillStyle = ctx.strokeStyle = col(o.g ?? 0); ctx.lineWidth = .8;
    if (o.t === 'rect') ctx.fillRect(o.x, o.y, o.w, o.h);
    else if (o.t === 'img') { if (o.l.el) ctx.drawImage(o.l.el, o.x, o.y, o.w, o.h); }
    else if (o.t === 'line') { ctx.beginPath(); ctx.moveTo(o.x1, o.y1); ctx.lineTo(o.x2, o.y2); ctx.stroke(); }
    else if (o.t === 'circ') { ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 7); if (o.f) { ctx.fillStyle = '#000'; ctx.fill(); } ctx.stroke(); }
    else { ctx.font = `${o.b ? 'bold ' : ''}${o.z}px Helvetica,Arial,sans-serif`; ctx.textAlign = o.a === 'c' ? 'center' : o.a === 'r' ? 'right' : 'left'; ctx.fillText(fit(o.s, o.z, o.b, o.max), o.x, o.y); }
  }
  ctx.restore();
}

/* ---------- lectura ---------- */
function toGray(d, w, h) { // peso alto al rojo: el lápiz pasta azul se ve oscuro y el rojo casi desaparece
  const g = new Uint8Array(w * h);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (d[i] * 154 + d[i + 1] * 77 + d[i + 2] * 25) >> 8;
  return g;
}
function findMarkers(g, w, h) {
  const W = w + 1, I = new Float64Array(W * (h + 1));
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * W + x + 1] = I[y * W + x + 1] + s; } }
  const hw = Math.round(Math.max(w, h) / 22), par = [], st = [];
  const root = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  let prev = [];
  for (let y = 0; y < h; y++) { // componentes conexos por tramos
    const cur = [], y0 = Math.max(0, y - hw), y1 = Math.min(h, y + hw + 1);
    let a = -1, p = 0;
    for (let x = 0; x <= w; x++) {
      let dark = false;
      if (x < w) {
        const x0 = Math.max(0, x - hw), x1 = Math.min(w, x + hw + 1);
        const m = (I[y1 * W + x1] - I[y0 * W + x1] - I[y1 * W + x0] + I[y0 * W + x0]) / ((x1 - x0) * (y1 - y0));
        dark = g[y * w + x] < m * .74;
      }
      if (dark && a < 0) a = x;
      if (!dark && a >= 0) {
        const b = x - 1; let id = -1;
        while (p < prev.length && prev[p][1] < a - 1) p++;
        for (let q = p; q < prev.length && prev[q][0] <= b + 1; q++) {
          const r = root(prev[q][2]);
          if (id < 0) id = r; else if (id !== r) {
            const s = st[id], u = st[r]; par[r] = id;
            s[0] += u[0]; s[1] += u[1]; s[2] += u[2]; s[3] = Math.min(s[3], u[3]); s[4] = Math.max(s[4], u[4]); s[5] = Math.min(s[5], u[5]); s[6] = Math.max(s[6], u[6]);
          }
        }
        if (id < 0) { id = par.length; par.push(id); st.push([0, 0, 0, a, b, y, y]); }
        const s = st[id], n = b - a + 1;
        s[0] += n; s[1] += n * (a + b) / 2; s[2] += n * y; s[3] = Math.min(s[3], a); s[4] = Math.max(s[4], b); s[6] = y;
        cur.push([a, b, id]); a = -1;
      }
    }
    prev = cur;
  }
  const inn = [], ring = [], big = Math.max(w, h) * .12;
  for (let i = 0; i < par.length; i++) if (par[i] === i) {
    const s = st[i], bw = s[4] - s[3] + 1, bh = s[6] - s[5] + 1, sz = Math.max(bw, bh);
    if (sz < 5 || sz > big || Math.min(bw, bh) < sz * .45) continue;
    const c = { x: s[1] / s[0], y: s[2] / s[0], sz, fill: s[0] / (bw * bh) };
    if (c.fill > .45) inn.push(c);
    if (sz > 11 && c.fill > .2 && c.fill < .8) ring.push(c);
  }
  const out = [];
  for (const r of ring) for (const c of inn) {
    const k = c.sz / r.sz;
    if (k > .25 && k < .66 && Math.hypot(c.x - r.x, c.y - r.y) < r.sz * .13) { out.push({ x: c.x, y: c.y, sz: r.sz }); break; }
  }
  return out.sort((a, b) => b.sz - a.sz).slice(0, 9);
}
function homography(p, q) { // p (página) -> q (imagen)
  const A = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = p[i], { x: u, y: v } = q[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let i = 0; i < 8; i++) {
    let m = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[m][i])) m = r;
    [A[i], A[m]] = [A[m], A[i]];
    if (Math.abs(A[i][i]) < 1e-9) return null;
    for (let r = 0; r < 8; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c < 9; c++) A[r][c] -= f * A[i][c]; }
  }
  return A.map((r, i) => r[8] / r[i]);
}
const mapPt = (H, x, y) => { const d = H[6] * x + H[7] * y + 1; return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d]; };
const disc = [[0, 0]], ringIn = [], ringOut = [], halo = [];
for (let i = 0; i < 8; i++) disc.push([Math.cos(i * .785) * R * .33, Math.sin(i * .785) * R * .33]);
for (let i = 0; i < 14; i++) disc.push([Math.cos(i * .4488) * R * .64, Math.sin(i * .4488) * R * .64]);
for (let i = 0; i < 12; i++) { const c = Math.cos(i * .5236), s = Math.sin(i * .5236); ringIn.push([c * R, s * R]); ringOut.push([c * (R + 1.9), s * (R + 1.9)]); }
for (const a of [.785, 2.356, 3.927, 5.498]) halo.push([Math.cos(a) * R * 1.55, Math.sin(a) * R * 1.55]);

const mkW = [], mkD = []; // muestras del anillo blanco (8 pt) y del negro (12 pt) de una marca de esquina
for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]]) { mkW.push([a * 8, b * 8]); mkD.push([a * 12, b * 12]); }
function read(g, w, h, resolve) {
  const m = findMarkers(g, w, h);
  if (m.length < 4) return { err: 'marks', found: m.length, m };
  const at = (H, x, y) => { const p = mapPt(H, x, y), a = Math.round(p[0]), b = Math.round(p[1]); return a < 0 || b < 0 || a >= w || b >= h ? 255 : g[b * w + a]; };
  const mean = (H, x, y, pts) => { let s = 0; for (const p of pts) s += at(H, x + p[0], y + p[1]); return s / pts.length; };
  let best = null;
  const n = m.length;
  search: for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) {
    const q = [m[a], m[b], m[c], m[d]], cx = (q[0].x + q[1].x + q[2].x + q[3].x) / 4, cy = (q[0].y + q[1].y + q[2].y + q[3].y) / 4;
    if (q[0].sz > q[3].sz * 2.4) continue;
    q.sort((u, v) => Math.atan2(u.y - cy, u.x - cx) - Math.atan2(v.y - cy, v.x - cx));
    for (let r = 0; r < 4; r++) {
      const H = homography(MK, [0, 1, 2, 3].map(i => q[(i + r) % 4]));
      if (!H) continue;
      // una figura del logo no puede hacerse pasar por esquina: debe calzar en tamaño y dibujo
      if (MK.some(([x, y]) => { const a = mean(H, x, y, mkW); return a - mean(H, x, y, mkD) < a * .2; })) continue;
      const bits = [];
      for (let i = 0; i < STRIP.n; i++) {
        const x = STRIP.x + (i + .5) * STRIP.w, y = STRIP.y + STRIP.h / 2;
        const v = mean(H, x, y, [[0, 0], [-2, 0], [2, 0], [0, 2], [0, -2]]);
        const wh = Math.max(at(H, x, y - 11), at(H, x + 3, y - 12), at(H, x - 3, y - 12));
        bits.push(v < wh * .62 ? 1 : 0);
      }
      const code = decode(bits);
      if (code && bits.some(x => x)) { best = { H, code }; break search; }
    }
  }
  if (!best) return { err: 'code', found: n, m };
  const { H, code } = best, test = resolve(code);
  if (!test) return { err: 'unknown', code, H };
  if (layoutHash(test) !== code.hash) return { err: 'layout', code, test, H };
  const lay = layout(test);
  const black = MK.reduce((s, [x, y]) => s + mean(H, x, y, [[0, 0], [-2, -2], [2, 2], [-2, 2], [2, -2]]), 0) / 4;
  // corrección local: cada fila busca sus propios círculos impresos (hojas curvas o arrugadas)
  const sc = (r, dx, dy) => { let s = 0; for (const [x, y] of r.b) s += mean(H, x + dx, y + dy, ringOut) - mean(H, x + dx, y + dy, ringIn); return s / r.b.length; };
  const off = lay.rows.map(r => {
    let b = [0, 0], bs = -1e9;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { const s = sc(r, dx, dy) - (Math.abs(dx) + Math.abs(dy)) * .35; if (s > bs) { bs = s; b = [dx, dy]; } }
    return b;
  });
  const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
  const raw = lay.rows.map((r, i) => {
    const nb = lay.rows.map((_, j) => j).filter(j => Math.abs(j - i) < 3 && lay.rows[j].kind === r.kind && Math.abs(lay.rows[j].b[0][0] - r.b[0][0]) < 1);
    const dx = nb.length > 2 ? med(nb.map(j => off[j][0])) : off[i][0], dy = nb.length > 2 ? med(nb.map(j => off[j][1])) : off[i][1];
    const wh = med(r.b.flatMap(([x, y]) => halo.map(p => at(H, x + dx + p[0], y + dy + p[1]))));
    return r.b.map(([x, y]) => (wh - mean(H, x + dx, y + dy, disc)) / Math.max(25, wh - black));
  });
  const all = raw.flat().sort((a, b) => a - b), base = Math.max(0, all[Math.floor(all.length * .25)]);
  const pick = f => { // -> [índice | -1 blanco | -2 doble, dudosa]
    const o = f.map((v, i) => [v - base, i]).sort((a, b) => b[0] - a[0]), a = o[0][0], b = o[1][0];
    if (a < .13) return [-1, false];
    if (a < .27) return [a > b * 2.2 ? o[0][1] : -1, true];
    if (b > .27 && b > a * .62) return [-2, true];
    if (b > .2) return [o[0][1], true];
    return [o[0][1], false];
  };
  const out = { test, code, H, num: null, form: 0, formOk: true, ans: '', dub: [], dev: [], raw, base };
  const dg = [];
  lay.rows.forEach((r, i) => {
    const [k, d] = pick(raw[i]);
    if (r.kind === 'num') dg.push(k);
    else if (r.kind === 'form') { out.form = k < 0 ? 0 : k; out.formOk = k >= 0 && !d; }
    else if (r.kind === 'dev') out.dev.push(k < 0 || d ? null : k);
    else { out.ans += k === -1 ? '-' : k === -2 ? '*' : L[k]; if (d) out.dub.push(r.i); }
  });
  if (dg[1] >= 0 && dg[0] !== -2) { const v = Math.max(0, dg[0]) * 10 + dg[1]; if (v) out.num = v; }
  return out;
}
/* Endereza la foto a un RGBA de PW*k x PH*k */
function rectify(d, w, h, H, k) {
  const W = Math.round(PW * k), T = Math.round(PH * k), o = new Uint8ClampedArray(W * T * 4);
  for (let y = 0, j = 0; y < T; y++) for (let x = 0; x < W; x++, j += 4) {
    const p = mapPt(H, x / k, y / k), a = Math.round(p[0]), b = Math.round(p[1]);
    o[j + 3] = 255;
    if (a < 0 || b < 0 || a >= w || b >= h) { o[j] = o[j + 1] = o[j + 2] = 200; continue; }
    const i = (b * w + a) * 4; o[j] = d[i]; o[j + 1] = d[i + 1]; o[j + 2] = d[i + 2];
  }
  return { data: o, w: W, h: T };
}

/* ---------- puntajes y notas ---------- */
function nota(p, max, t) {
  if (!max) return null;
  const e = t.exig / 100, x = Math.min(1, Math.max(0, p / max));
  const n = x < e ? t.nmin + (t.pass - t.nmin) * x / e : e >= 1 ? t.nmax : t.pass + (t.nmax - t.pass) * (x - e) / (1 - e);
  return Math.round((n + 1e-9) * 10) / 10;
}
/* ¿La respuesta marcada (A = V, B = F) necesita que alguien revise su justificación? */
const needJ = (it, a) => !!(it?.just && it.jp && (a === 'B' || it.jr === 'T' && a === 'A'));
function grade(t, r) {
  const key = t.keys[r.f] || t.keys[0] || [];
  let p = 0, max = 0, good = 0, bad = 0, om = 0, noKey = 0, pj = 0, just = 0; const st = [], tags = {}, Q = t.items ? qinfo(t) : [];
  for (let q = 0; q < t.nQ; q++) {
    const k = key[q] || '', v = t.pts[q] ?? 1, a = r.a[q] || '-';
    if (k === '*') { st.push('x'); continue; }
    if (!k) { st.push('?'); noKey++; continue; }
    // con justificación: la verdadera bien marcada lleva el puntaje completo; la falsa espera el puntaje que anota el docente
    const it = Q[q]?.it, jp = it?.just && it.jp || 0; max += v + jp;
    const ok = k.includes(a), mano = needJ(it, a) && ok; let j = ok ? jp : 0;
    if (mano) { const x = r.j?.[q]; if (x == null) pj++; j = Math.min(jp, x || 0); just += j; }
    if (ok) { p += v + j; good++; } else if (a === '-') om++; else { bad++; p -= v * (t.pen || 0); }
    st.push(ok ? 'ok' : a === '-' ? 'om' : 'no');
    const g = t.tags[q]; if (g) { const z = tags[g] ??= [0, 0]; z[1] += v + jp; if (ok) z[0] += v + j; }
  }
  p = Math.max(0, p); let pd = 0;
  t.dev.forEach((d, i) => { if (!d.max) return; max += d.max; const v = r.d?.[i]; if (v == null) pd++; else { p += v; if (d.sk) { const z = tags[d.sk] ??= [0, 0]; z[0] += v; z[1] += d.max; } } });
  p = Math.round(p * 100) / 100;
  return { p, max, good, bad, om, noKey, pend: pd + pj, pd, pj, just, st, tags, nota: nota(p, max, t), pct: max ? p / max : 0 };
}
G.OMR = { TYPES, INSTR, itemsOf, qinfo, hasDevB, sheetPages, PW, PH, L, R, layout, layoutHash, sheetOps, pdf, paint, toGray, findMarkers, read, rectify, mapPt, nota, grade, needJ, encode, decode };
})(globalThis);
