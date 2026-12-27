/* ================= La prueba: datos, numeración, pauta y páginas =================
   Lo usa el editor (elaborar.html). La app solo recibe el resultado de hoja(). */
'use strict';
const uid = () => Math.random().toString(36).slice(2, 9), LT = 'ABCDEFGHIJ', ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const LUG = ['Primero', 'Segundo', 'Tercero', 'Cuarto', 'Quinto', 'Sexto', 'Séptimo', 'Octavo', 'Noveno'];
const TIPO = {
  alt: { name: 'Selección múltiple', d: 'Preguntas con alternativas, en dos columnas', ins: '' },
  vf: { name: 'Verdadero o falso', d: 'Tabla con una sentencia por fila', ins: 'Marca V si la afirmación es verdadera o F si es falsa.' },
  par: { name: 'Términos pareados', d: 'Conceptos y definiciones, con distractores', ins: 'Marca la letra de la definición que corresponde a cada concepto.' },
  sec: { name: 'Secuencia de hechos', d: 'Hechos desordenados y línea de tiempo', ins: 'Ordena los hechos. En cada espacio de la línea de tiempo, escribe el número del hecho que corresponde y luego márcalo en la hoja de respuestas.' },
  dev: { name: 'Desarrollo', d: 'Respuesta escrita, con rúbrica', ins: 'Escribe tu respuesta en la hoja de respuestas. Revisa la rúbrica antes de responder.' }
};
const nuevo = {
  txt: () => ({ k: 'txt', title: '', body: '', cols: 2, verse: false, num: true }),
  q: n => ({ k: 'q', id: uid(), q: '', a: Array(n).fill(''), ok: null }),
  vf: () => ({ id: uid(), q: '', ok: null }), par: () => ({ id: uid(), c: '', d: '' }), sec: () => ({ id: uid(), t: '' }),
  rub: () => ({ lv: [{ n: 'Logrado', p: 2 }, { n: 'En desarrollo', p: 1 }, { n: 'No logrado', p: 0 }], rows: [{ c: '', d: ['', '', ''] }] }),
  dev: () => ({ id: uid(), q: '', esp: 8, max: 4, rub: nuevo.rub() }),
  item: t => ({ id: uid(), type: t, title: TIPO[t].name, ins: TIPO[t].ins, pts: 1, parts: t === 'alt' ? [nuevo.q(4)] : [], ...(t === 'alt' ? { opt: 4, cols: 2 } : { rows: t === 'sec' || t === 'par' ? [0, 0, 0].map(nuevo[t]) : [nuevo[t]()] }), ...(t === 'par' ? { ext: [] } : t === 'vf' ? { just: 1, jp: 1, jr: 'F' } : {}) }),
  prueba: () => ({ paper: 'oficio', easy: false, title: '', subject: '', prof: '', cole: '', logo: '', obj: '', ind: '', ins: 'Lee cada pregunta con calma. Puedes volver al texto cuando lo necesites.\n<b>Responde en la hoja de respuestas</b>: rellena un solo círculo por pregunta, con lápiz grafito. Lo que marques aquí no tendrá puntaje.', items: [] })
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const rich = s => esc(s).replace(/&lt;(\/?)([biu])&gt;/g, '<$1$2>');           // solo negrita, cursiva y subrayado
const plain = s => String(s ?? '').replace(/<\/?[biu]>/g, '').trim();
const br = s => rich(s).replace(/\n/g, '<br>');
/* Separa en trozos sin dejar etiquetas abiertas entre uno y otro */
function trozos(s, re) {
  let ab = []; return String(s || '').split(re).map(x => { const pre = ab.map(t => `<${t}>`).join(''); for (const m of x.matchAll(/<(\/?)([biu])>/g)) m[1] ? ab.splice(ab.lastIndexOf(m[2]), 1) : ab.push(m[2]); return pre + x + [...ab].reverse().map(t => `</${t}>`).join(''); }).filter(x => plain(x));
}
const lista = s => trozos(s, /\n/).map(x => `<li>${rich(x)}</li>`).join('');
const max1 = d => d.rub ? d.rub.rows.length * Math.max(0, ...d.rub.lv.map(l => +l.p || 0)) : +d.max || 0;
const cuantas = it => it.type === 'alt' ? it.parts.filter(p => p.k === 'q').length : it.rows.length;
const justif = it => it.type === 'vf' && it.just ? +it.jp || 0 : 0; // puntos por justificar cada una; los ingresa el docente
const soloF = it => it.type === 'vf' && it.just && it.jr === 'F'; // solo se justifican las falsas: la verdadera bien marcada lleva el puntaje completo
const reglaVF = it => { const a = +it.pts || 0, j = justif(it); return !j ? '' : soloF(it) ? `Verdadera: ${pl(a + j, 'punto')} al marcar V. Falsa: ${pl(a, 'punto')} al marcar F y ${num(j)} más al justificar bien.` : `Todas: ${pl(a, 'punto')} al marcar bien y ${num(j)} más al justificar bien.`; };
const puntos = it => it.type === 'dev' ? it.rows.reduce((a, d) => a + max1(d), 0) : cuantas(it) * ((+it.pts || 0) + justif(it));
const total = ev => ev.items.reduce((a, it) => a + puntos(it), 0);
const num = x => String(Math.round(x * 100) / 100).replace('.', ','), pl = (n, u) => `${num(n)} ${u}${n === 1 ? '' : 's'}`;
/* Orden en que se imprimen hechos y definiciones: al azar, pero estable mientras no se pida mezclar */
function ordenar(it, mezclar) {
  const ids = [...it.rows, ...(it.ext || [])].map(x => x.id); let o = mezclar ? [] : (it.ord || []).filter(x => ids.includes(x));
  for (const x of ids) if (!o.includes(x)) o.splice(Math.floor(Math.random() * (o.length + 1)), 0, x);
  if (it.type === 'sec' && o.length > 1 && o.every((x, i) => x === ids[i])) o.push(o.shift());
  it.ord = o;
}
function preparar(ev) { let n = 1; for (const it of ev.items) { it.id ??= uid(); for (const x of [...it.parts, ...(it.rows || [])]) if (x.k === 'txt') x.tid ??= uid(); else x.id ??= uid(); if (it.type === 'vf') { it.jp ??= 1; it.jr ??= 'F'; } if (it.type === 'par' || it.type === 'sec') ordenar(it); it.n0 = n; if (it.type !== 'dev') n += cuantas(it); } return ev; }
/* Forma B: los mismos textos y preguntas en el orden de ev.ob. Cada pregunta sigue junto a su texto.
   _j y _a recuerdan el lugar original, para que un clic en la vista previa lleve al campo correcto. */
function formaEv(ev, f) {
  if (!f || !(ev.forms > 1)) return ev;
  const c = JSON.parse(JSON.stringify(ev)), pos = new Map((ev.ob || []).map((x, i) => [x, i])), de = x => pos.get(x) ?? 1e6;
  for (const it of c.items) if (it.type === 'alt') {
    const g = []; it.parts.forEach((p, j) => { p._j = j; if (p.k === 'txt' || !g.length) g.push({ t: p.k === 'txt' ? p : null, q: [] }); if (p.k === 'q') g.at(-1).q.push(p); });
    g.sort((a, b) => (a.t ? de(a.t.tid) : -1) - (b.t ? de(b.t.tid) : -1));
    it.parts = g.flatMap(x => [...(x.t ? [x.t] : []), ...x.q.sort((a, b) => de(a.id) - de(b.id))]);
    if (ev.mix) for (const p of it.parts) if (p.pb && p.pb.length === p.a.length) { p._a = p.pb; p.a = p.pb.map(i => p.a[i]); if (p.ok != null) p.ok = p.pb.indexOf(p.ok); }
  }
  return preparar(c);
}
/* Desarrollo en los ensayos: cada pregunta (r.tid) se imprime junto a su texto. n es su número en la hoja de respuestas. */
function desarrollo(ev) {
  const T = new Set(ev.items.filter(it => it.type === 'alt').flatMap(it => it.parts).filter(p => p.k === 'txt').map(p => p.tid)), m = new Map(), tot = ev.items.reduce((a, it) => a + (it.type === 'dev' ? it.rows.length : 0), 0); let n = 0;
  ev.items.forEach((it, i) => it.type === 'dev' && it.rows.forEach((r, j) => { n++; if (ev.ens && r.tid && T.has(r.tid)) m.set(r.tid, [...(m.get(r.tid) || []), { r, go: `items.${i}.rows.${j}.q`, n, cab: `Desarrollo${tot > 1 ? ' ' + n : ''}` }]); }));
  const puestas = new Set([...m.values()].flat().map(x => x.r)); let k = 0;
  const oculto = it => it.type === 'dev' && it.rows.length > 0 && !it.parts.length && it.rows.every(r => puestas.has(r)); // todo quedó junto a los textos
  return { m, puestas, de: p => m.get(p.tid) || [], en: it => it.parts.flatMap(p => p.k === 'txt' ? m.get(p.tid) || [] : []), oculto, rom: ev.items.map(it => oculto(it) ? '' : ROM[k++]) };
}
const leeY = (desde, k, d) => !k && !d ? 'Lee el texto.' : `Lee el texto y responde ${!k ? (d > 1 ? 'las preguntas de desarrollo' : 'la pregunta de desarrollo') : (k > 1 ? `las preguntas ${desde} a ${desde + k - 1}` : `la pregunta ${desde}`) + (d ? ` y ${d > 1 ? 'las' : 'la'} de desarrollo` : '')}.`;
/* Pauta: siempre se deduce de lo que se escribió */
function pauta(it) {
  if (it.type === 'alt') return it.parts.filter(p => p.k === 'q').map(p => p.ok == null ? null : LT[p.ok]);
  if (it.type === 'vf') return it.rows.map(r => r.ok);
  if (it.type === 'par') return it.rows.map(r => LT[it.ord.indexOf(r.id)]);
  if (it.type === 'sec') return it.rows.map(r => String(it.ord.indexOf(r.id) + 1));
  return [];
}
function avisos(ev) {
  const o = [], w = (m, p) => o.push({ m, p }), RM = desarrollo(ev).rom; let nd = 0; if (!ev.title.trim()) w('Falta el nombre de la prueba.', 'title');
  ev.items.forEach((it, i) => {
    const P = `items.${i}.`; let n = it.n0;
    if (!cuantas(it)) w(`El ítem ${RM[i]} no tiene preguntas.`, P + 'title');
    it.parts.forEach((p, j) => {
      const Q = `${P}parts.${j}.`; if (p.k === 'txt') { if (!plain(p.body) && !p.img) w(`Hay un texto de lectura vacío en el ítem ${RM[i]}.`, Q + 'body'); return; }
      if (!plain(p.q)) w(`Pregunta ${n}: falta el enunciado.`, Q + 'q');
      const v = p.a.map(plain), e = v.findIndex(x => !x); if (e >= 0) w(`Pregunta ${n}: falta la alternativa ${LT[e]}.`, `${Q}a.${e}`);
      const d = v.findIndex((x, k) => x && v.indexOf(x) !== k); if (d >= 0) w(`Pregunta ${n}: la alternativa ${LT[d]} está repetida.`, `${Q}a.${d}`);
      if (p.ok == null) w(`Pregunta ${n}: marca la respuesta correcta.`, Q + 'q'); if (ev.ens && !p.sk) w(`Pregunta ${n}: elige la habilidad.`, Q + 'q'); n++;
    });
    (it.rows || []).forEach((r, j) => {
      const Q = `${P}rows.${j}.`;
      if (it.type === 'vf') { if (!plain(r.q)) w(`Pregunta ${n}: falta la sentencia.`, Q + 'q'); if (!r.ok) w(`Pregunta ${n}: indica si es verdadera o falsa.`, Q + 'q'); }
      if (it.type === 'par') { if (!plain(r.c)) w(`Pregunta ${n}: falta el concepto.`, Q + 'c'); if (!plain(r.d)) w(`Pregunta ${n}: falta la definición.`, Q + 'd'); }
      if (it.type === 'sec' && !plain(r.t)) w(`Secuencia: falta escribir el hecho ${j + 1}.`, Q + 't');
      if (it.type === 'dev') { const N = ev.ens ? ++nd : j + 1; if (!plain(r.q)) w(`Desarrollo ${N}: falta la pregunta.`, Q + 'q'); if (ev.ens && !r.sk) w(`Desarrollo ${N}: elige la habilidad.`, Q + 'q'); if (ev.ens === 'SIMCE' && max1(r) > 2) w(`Desarrollo ${N}: en SIMCE vale 2 puntos como máximo.`, Q + (r.rub ? 'q' : 'max')); if (r.rub?.rows.some(x => !plain(x.c) || x.d.some(y => !plain(y)))) w(`Desarrollo ${N}: hay casillas vacías en la rúbrica.`, Q + 'q'); }
      n++;
    });
    (it.ext || []).forEach((x, j) => plain(x.d) || w('Términos pareados: hay un distractor vacío.', `${P}ext.${j}.d`));
  });
  return o;
}
/* ---------- piezas que se reparten en páginas ---------- */
const vac = (s, t) => plain(s) ? br(s) : `<span class="vac">${t}</span>`;
let verImg = x => x; // la app guarda cada imagen una sola vez y aquí se busca por su clave
const src = x => esc(/^data:/.test(x || '') ? x : verImg(x) || '');
const foto = (p, l) => p.img ? `<img class="im${l ? ' f' + l : ''}" src="${src(p.img)}" style="width:${(l ? { S: 25, M: 38, L: 50 } : { S: 30, M: 55, L: 92 })[p.iw] || (l ? 38 : 55)}%" alt="">` : ''; // l: a la izquierda (i) o derecha (d) del texto
function piezas(ev) {
  const o = [], add = (html, keep, x) => o.push({ html, keep, ...x });
  const l2 = [ev.cole, ev.subject, ev.prof && 'Docente: ' + ev.prof].filter(Boolean).map(esc).join(' · ');
  add(`<div class="top" data-go="title">${src(ev.logo) ? `<img src="${src(ev.logo)}" alt="">` : ''}<div>${l2 ? `<div>${l2}</div>` : ''}<h1>${vac(ev.title, 'Nombre de la prueba')}</h1></div>${ev.fl ? `<b class="fo">Forma ${ev.fl}</b>` : ''}</div>`);
  add(`<div class="id"><div class="f" style="grid-column:1/3">Nombre:<i></i></div><div class="pt"><div>Puntaje ideal<b>${num(total(ev))}</b></div><div>Puntaje final<b></b></div></div><div class="f">Curso:<i></i></div><div class="f">Fecha:<i></i></div></div>`);
  const a = plain(ev.obj), b = plain(ev.ind);
  if (a || b) add(`<div class="bx ${a && b ? 'tw' : ''}">${a ? `<div data-go="obj"><h3>Objetivo de evaluación</h3>${br(ev.obj)}</div>` : ''}${b ? `<div data-go="ind"><h3>Indicadores de evaluación</h3><ul>${lista(ev.ind)}</ul></div>` : ''}</div>`);
  if (plain(ev.ins)) add(`<div class="bx" data-go="ins"><h3>Instrucciones</h3><ul>${lista(ev.ins)}</ul></div>`);
  const DV = desarrollo(ev); let nd = 0;
  const rubrica = r => r.rub ? `<table class="tb"><tr><th style="width:19%">Qué se evalúa</th>${r.rub.lv.map(l => `<th>${esc(l.n)} (${pl(+l.p || 0, 'punto')})</th>`).join('')}</tr>${r.rub.rows.map(x => `<tr><td><b>${vac(x.c, 'Criterio')}</b></td>${x.d.map(y => `<td>${vac(y, '…')}</td>`).join('')}</tr>`).join('')}</table>` : '';
  ev.items.forEach((it, i) => {
    if (DV.oculto(it)) { nd += it.rows.length; return; }
    const P = `items.${i}.`, junto = it.type === 'alt' ? DV.en(it) : [], sueltas = it.type === 'dev' ? it.rows.filter(r => !DV.puestas.has(r)) : null, c = sueltas ? sueltas.length : cuantas(it), pt = sueltas ? sueltas.reduce((a, r) => a + max1(r), 0) : puntos(it) + junto.reduce((a, x) => a + max1(x.r), 0); let n = it.n0;
    const igual = it.type === 'dev' ? '' : soloF(it) ? ` · ${pl((+it.pts || 0) + justif(it), 'punto')} cada una` : justif(it) ? ` · ${pl(+it.pts || 0, 'punto')} por respuesta y ${num(justif(it))} por justificación` : ` · ${pl(+it.pts || 0, 'punto')} cada una`;
    add(`<div class="it" data-go="${P}title"><span>${DV.rom[i]}. ${esc(it.title)}</span><small>${pl(c, 'pregunta')}${c > 1 || justif(it) ? igual : ''}${junto.length ? ` · ${junto.length} de desarrollo` : ''} · ${pl(pt, 'punto')}</small></div>`, 1);
    if (plain(it.ins)) add(`<div class="in" data-go="${P}ins">${br(it.ins)}</div>`, 1);
    if (it.type === 'vf' && it.just) add(`<div class="in" data-go="${P}just">${soloF(it) ? 'Justifica solo las que marques como falsas' : 'Justifica todas tus respuestas'}, en ${it.just > 1 ? 'las líneas' : 'la línea'} de la hoja de respuestas.</div>`, 1);
    const texto = (p, j, desde, k, d = 0) => {
      const m = k > 1 ? `las preguntas ${desde} a ${desde + k - 1}` : `la pregunta ${desde}`;
      add(`<div class="in ${j ? 'm' : ''}">${d ? leeY(desde, k, d) + '</div>' : `Lee el texto${k ? ' y responde ' + (it.type === 'dev' ? (k > 1 ? 'las preguntas' : 'la pregunta') : m) : ''}.</div>`}`, 1); add('', 0, { txt: p, go: `${P}parts.${p._j ?? j}.body` });
    };
    if (it.type === 'alt') {
      const col = ev.easy ? 1 : it.cols; let g = [];
      const sale = () => { if (g.length) add(`<div class="qr ${g.length < 2 ? 'u' : ''}">${g.join('')}</div>`); g = []; };
      let dt = []; const cierra = () => { sale(); for (const x of dt) add(`<div class="dv en" data-go="${x.go}"><table class="tb"><tr><td><b>${x.cab}</b> <small>(${pl(max1(x.r), 'punto')}). Escribe tu respuesta en la hoja de respuestas.</small><br>${vac(x.r.q, 'Escribe la pregunta')}</td></tr></table>${rubrica(x.r)}</div>`); dt = []; };
      it.parts.forEach((p, j) => {
        const Q = `${P}parts.${p._j ?? j}.`;
        if (p.k === 'txt') { cierra(); dt = DV.de(p); let k = 0; while (it.parts[j + 1 + k]?.k === 'q') k++; return texto(p, j, n, k, dt.length); }
        g.push(`<div class="q" data-go="${Q}q"><b class="n">${n++}.</b><p>${vac(p.q, 'Escribe la pregunta')}</p>${foto(p)}${p.a.map((x, k) => `<div class="a" data-go="${Q}a.${p._a?.[k] ?? k}"><b>${LT[k]})</b><span>${vac(x, 'Alternativa')}</span></div>`).join('')}</div>`);
        if (g.length >= col) sale();
      }); cierra(); return;
    }
    it.parts.forEach((p, j) => texto(p, j, n, c));
    if (it.type === 'vf') it.rows.forEach((r, j) => add(`<table class="tb" data-go="${P}rows.${j}.q"><tr><td class="k">${n++}</td><td>${vac(r.q, 'Escribe la sentencia')}</td></tr></table>`));
    if (it.type === 'par') {
      const D = [...it.rows, ...it.ext], N = Math.max(it.rows.length, D.length);
      add(`<table class="tb"><colgroup><col style="width:27pt"><col style="width:28%"><col style="width:27pt"><col></colgroup><tr><th colspan="2">Concepto</th><th colspan="2">Definición</th></tr>${Array.from({ length: N }, (_, k) => { const r = it.rows[k], id = it.ord[k], q = D.findIndex(x => x.id === id), go = q < it.rows.length ? `rows.${q}.d` : `ext.${q - it.rows.length}.d`; return `<tr>${r ? `<td class="k">${n++}</td><td data-go="${P}rows.${k}.c">${vac(r.c, 'Concepto')}</td>` : '<td colspan="2"></td>'}<td class="k">${LT[k]}</td><td data-go="${P}${go}">${vac(D[q].d, 'Definición')}</td></tr>`; }).join('')}</table>`);
    }
    if (it.type === 'sec') add(`<div><table class="tb"><colgroup><col style="width:27pt"><col></colgroup><tr><th colspan="2">Hechos</th></tr>${it.ord.map((id, k) => { const j = it.rows.findIndex(r => r.id === id); return `<tr data-go="${P}rows.${j}.t"><td class="k">${k + 1}</td><td>${vac(it.rows[j].t, 'Escribe el hecho')}</td></tr>`; }).join('')}</table><div class="tl"><div class="g" style="grid-template-columns:repeat(${c},1fr)">${it.rows.map((_, k) => `<div><b>${n++}</b><i></i><small>${LUG[k]}</small></div>`).join('')}</div></div></div>`);
    if (it.type === 'dev') it.rows.forEach((r, j) => { nd++; if (!DV.puestas.has(r)) add(`<div class="dv" data-go="${P}rows.${j}.q"><table class="tb"><tr><td class="k">${ev.ens ? nd : j + 1}</td><td>${vac(r.q, 'Escribe la pregunta')}</td></tr></table>${rubrica(r)}</div>`); });
  });
  return o;
}
function piezasPauta(ev) {
  const o = [`<div class="top"><div><div>Pauta de corrección · uso docente</div><h1>${esc(ev.title)}</h1></div>${ev.fl ? `<b class="fo">Forma ${ev.fl}</b>` : ''}</div>`], RM = desarrollo(ev).rom; let n = 1, nd = 0;
  ev.items.forEach((it, i) => {
    o.push(`<div class="it"><span>${RM[i] ? RM[i] + '. ' : ''}${esc(it.title)}</span><small>${pl(puntos(it), 'punto')}</small></div>`);
    if (it.type === 'dev') it.rows.forEach((r, j) => o.push(`<table class="tb"><tr><td class="k">${ev.ens ? ++nd : j + 1}</td><td>${br(r.q)}${plain(r.crit) ? `<br><b>Respuesta esperada:</b> ${br(r.crit)}` : ''}</td><td style="width:110pt">${pl(max1(r), 'punto')}${r.rub ? ', con rúbrica' : ''}</td></tr></table>`));
    else {
      o.push(`<div class="kg">${pauta(it).map(k => `<span>${n++}. <b>${k || '¿?'}</b></span>`).join('')}</div>`);
      const j = it.type === 'alt' ? it.parts.filter(p => p.k === 'q').map((p, x) => [it.n0 + x, p]).filter(x => plain(x[1].ju)) : [];
      if (j.length) { o.push('<div class="in" style="padding:6pt 0 3pt"><b>Justificación de las claves</b></div>'); for (const [x, p] of j) o.push(`<table class="tb"><tr><td class="k">${x}</td><td><b>${p.ok == null ? '¿?' : LT[p.ok] + ') ' + br(p.a[p.ok])}</b><br>${br(p.ju)}</td></tr></table>`); }
    }
    if (justif(it)) o.push(`<div class="in" style="padding-top:4pt">${reglaVF(it)} Corriges a mano ${soloF(it) ? `solo las falsas bien marcadas: ${it.rows.flatMap((r, k) => r.ok === 'F' ? [it.n0 + k] : []).join(', ') || 'ninguna'}` : 'todas las justificaciones'}.</div>`);
  });
  return o.map((html, i) => ({ html, keep: html.startsWith('<div class="it"') }));
}
/* ---------- paginador: mide de verdad y no corta preguntas ---------- */
const nodo = h => { const d = document.createElement('div'); d.innerHTML = h; return d.firstElementChild; };
function paginar(ev, us, host) {
  const pages = []; let B, lim;
  const nueva = () => { const p = nodo(`<div class="pg ${ev.paper === 'oficio' ? 'of' : ''} ${ev.easy ? 'ez' : ''}${ev.gu ? ' gu' : ''}"><div class="b"></div><div class="no">${pages.length + 1}</div></div>`); host.append(p); pages.push(p); B = p.firstElementChild; lim = B.getBoundingClientRect().bottom - 3; };
  const cabe = e => e.getBoundingClientRect().bottom <= lim; host.replaceChildren(); nueva();
  for (let i = 0; i < us.length; i++) {
    const g = [us[i]]; while (us[i].keep && us[i + 1]) g.push(us[++i]);
    const f = g.at(-1), els = g.filter(x => !x.txt).map(x => { const n = nodo(x.html); if (x.i != null) n.dataset.i = x.i; return n; }), antes = B.childElementCount;
    B.append(...els); let ok = !els.length || cabe(els.at(-1));
    if (ok && f.txt) { const fr = texto(f, true); if (fr) continue; ok = false; }
    if (!ok) { if (antes) { nueva(); B.append(...els); } if (f.txt) texto(f, false); }
  }
  function texto(u, prueba) {
    const t = u.txt, frs = [], cols = ev.easy || t.verse ? 1 : t.cols, lt = ev.gu && !ev.easy && cols == 1 && !t.num && t.img ? t.lad : '';
    const ps = trozos(t.body, t.verse ? /\n\s*\n/ : /\n/).map(x => nodo(`<p class="${t.verse ? 'st' : ''}">${br(x).replace(/—(?=[\p{L}¿¡])[^\s—<]+/gu, '<span class="nw">$&</span>')}</p>`));
    const marco = pri => { const m = nodo(`<div class="tx c${cols}${ev.gu && !t.num ? ' sn' : ''}${pri && lt ? ' fl' : ''}" data-go="${u.go}"${u.i != null ? ` data-i="${u.i}"` : ''}>${pri && t.title.trim() ? `<h3>${esc(t.title)}</h3>` : ''}${pri && t.src?.trim() ? `<div class="sr">${esc(t.src)}</div>` : ''}${pri ? foto(t, lt) : ''}<div class="cs"></div></div>`); B.append(m); frs.push(m); return m; };
    let m = marco(true), c = m.querySelector('.cs');
    if (!ps.length && !t.img) c.append(nodo('<p class="vac">Pega o escribe el texto de lectura</p>'));
    if (prueba && !cabe(m)) { m.remove(); return null; }
    while (ps.length) {
      const p = ps[0]; c.append(p); if (cabe(m)) { ps.shift(); continue; }
      p.remove();
      const L = p.textContent.length, corte = [...p.textContent.matchAll(/\s+/g)].map(x => x.index + x[0].length).filter(x => x < L);
      const parte = (k, ini) => { // copia del párrafo hasta la letra k (ini) o desde ella
        const q = p.cloneNode(true), r = document.createRange(), w = document.createTreeWalker(q, 4); let nd = w.nextNode(), s = k;
        while (s > nd.length) { s -= nd.length; nd = w.nextNode(); }
        if (ini) { r.setStart(nd, s); r.setEnd(q, q.childNodes.length); } else { r.setStart(q, 0); r.setEnd(nd, s); } r.deleteContents(); return q;
      };
      let a = 0, z = corte.length; while (a < z) { const k = (a + z + 1) >> 1, q = parte(corte[k - 1], true); c.append(q); if (cabe(m)) a = k; else z = k - 1; q.remove(); }
      if (a) { c.append(parte(corte[a - 1], true)); ps[0] = parte(corte[a - 1], false); }
      if (prueba && frs.length === 1 && c.offsetHeight < 70) { m.remove(); return null; }
      if (!c.childElementCount) { c.append(p); ps.shift(); continue; } // no cabe ni una palabra: se deja igual
      nueva(); m = marco(false); c = m.querySelector('.cs');
    }
    if (t.num) { let n = 0; for (const f of frs) { const R = f.getBoundingClientRect(); for (const p of f.querySelectorAll('.cs p:not(.vac)')) { const r = document.createRange(); r.selectNodeContents(p); let y = null; for (const q of r.getClientRects()) { if (!q.width || y != null && Math.abs(q.bottom - y) < 7) continue; y = q.bottom; if (++n % 5 === 0) { const s = nodo(`<span class="ln">${n}</span>`); s.style.top = q.top - R.top + 'px'; s.style.left = q.left - R.left - 25 + 'px'; f.append(s); } } } } }
    return frs;
  }
  return pages;
}
/* ---------- la misma prueba, en el formato que usa la hoja de respuestas ----------
   ids: identidad de cada pregunta, para no mezclar respuestas si después cambia el orden. */
function hoja(ev, base = {}) {
  const its = ev.items.filter(it => it.type !== 'dev' && cuantas(it)), dev = ev.items.filter(it => it.type === 'dev').flatMap(it => it.rows);
  const letra = (it, k) => k == null ? '' : it.type === 'vf' ? { V: 'A', F: 'B' }[k] || '' : it.type === 'sec' ? LT[k - 1] : k;
  const items = its.map(it => ({ type: it.type, n: cuantas(it), opt: it.type === 'alt' ? it.opt : it.type === 'vf' ? 2 : it.ord.length,
    ...(it.type === 'vf' && it.just ? { just: +it.just, jp: justif(it), jr: it.jr } : {}), ...(it.ord ? { ord: it.ord } : {}),
    title: it.type === 'sec' ? it.title + ': marca el número del hecho que va en cada lugar' : it.type === 'vf' && it.just ? it.title + (soloF(it) ? ': justifica solo las que marques como falsas' : ': marca y justifica tu respuesta') : it.type === 'par' ? it.title + ': marca la letra que corresponde a cada número' : it.title }));
  const idsDe = x => x.items.filter(it => it.type !== 'dev' && cuantas(it)).flatMap(it => it.type === 'alt' ? it.parts.filter(p => p.k === 'q').map(p => p.id) : it.type === 'sec' ? it.rows.map((_, k) => it.id + '_' + k) : it.rows.map(r => r.id));
  const ids = idsDe(ev), fb = ev.forms > 1 ? formaEv(ev, 1) : null, qb = fb && new Map(fb.items.flatMap(it => it.parts).filter(p => p.k === 'q').map(p => [p.id, p._a || null]));
  const tx = its.flatMap(it => { let a = it.type === 'alt' ? '' : it.parts[0]?.tid || ''; return it.type === 'alt' ? it.parts.flatMap(p => p.k === 'txt' ? (a = p.tid, []) : [a]) : Array(cuantas(it)).fill(a); });
  // ens: ensayo; tx y sk: texto y habilidad de cada pregunta; ofs y oas: orden de preguntas y alternativas en la forma B
  const ex = { ...(ev.ens ? { ens: ev.ens, tx, sk: its.flatMap(it => it.type === 'alt' ? it.parts.filter(p => p.k === 'q').map(p => p.sk || '') : Array(cuantas(it)).fill('')), tt: Object.fromEntries(ev.items.flatMap(it => it.parts).filter(p => p.k === 'txt').map(p => [p.tid, { title: plain(p.title) || 'Texto sin título', type: p.tt || '' }])) } : {}),
    ...(fb ? { ofs: [null, idsDe(fb).map(x => ids.indexOf(x))], ...(ev.mix ? { oas: [null, ids.map(x => qb.get(x) || null)] } : {}) } : {}) };
  const t = { code: 1, instr: '', date: '', tags: [], ...base, title: plain(ev.title) || 'Prueba sin nombre', subject: ev.subject, prof: ev.prof, cole: ev.cole, logo: ev.logo, forms: fb ? 2 : 1, devB: false, items, ...ex,
    nQ: items.reduce((a, i) => a + i.n, 0), nOpt: items[0]?.opt || 4, keys: [its.flatMap(it => pauta(it).map(k => letra(it, k)))], pts: its.flatMap(it => Array(cuantas(it)).fill(+it.pts || 0)),
    ids,
    dev: dev.map((r, i) => ({ id: r.id, ...(ev.ens ? { sk: r.sk || '', tx: ex.tt[r.tid] ? r.tid : '' } : {}), name: `${dev.length > 1 ? i + 1 + '. ' : ''}${plain(r.q).replace(/\s+/g, ' ')}`, max: max1(r), esp: Math.min(28, +r.esp || 0), rub: r.rub ? r.rub.rows.map(x => `${plain(x.c)}: ${x.d.map((d, k) => `${r.rub.lv[k].p} = ${plain(d)}`).join('; ')}`).join('\n') : plain(r.crit) })) };
  // si esta firma cambia, las hojas ya impresas dejan de servir
  t.fir = JSON.stringify([OMR.layoutHash(t), items.map(i => [i.type, i.n, i.opt, i.just || 0, i.ord || 0]), t.ids, t.dev.map(d => [d.id, d.max]), ...(fb ? [t.ofs, t.oas || 0] : [])]);
  return t;
}
/* Preguntas pegadas desde Word: "1. …" y luego "A) …". Un asterisco marca la correcta. */
function leerPegado(s) {
  const o = []; let q = null;
  for (let l of s.replace(/\r/g, '').split('\n')) {
    l = l.replace(/\u00a0/g, ' ').trim(); if (!l) continue;
    const a = l.match(/^(\*?)\s*([a-eA-E])\s*[).\-–]\s*(\*?)\s*(.+)$/), n = l.match(/^\d{1,3}\s*[).\-–]+\s*(.+)$/);
    if (a && q) { const x = a[4].replace(/\*$/, '').trim(); if (a[1] || a[3] || a[4].endsWith('*')) q.ok = q.a.length; q.a.push(x); }
    else if (n || !q || q.a.length) o.push(q = { k: 'q', id: uid(), q: n ? n[1] : l, a: [], ok: null });
    else q.q += '\n' + l;
  }
  return o.filter(x => x.a.length > 1).map(x => ({ ...x, a: x.a.slice(0, 5), ok: x.ok > 4 ? null : x.ok }));
}
