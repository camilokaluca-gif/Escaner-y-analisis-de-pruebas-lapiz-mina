/* ================= Editor de pruebas =================
   Vive en su propio marco dentro de la app. La app entrega y guarda los datos por medio de «app». */
const $ = (s, e = document) => e.querySelector(s), clone = x => JSON.parse(JSON.stringify(x)), app = parent.elaborar;
const ed = $('#ed'), main = $('#main'), pages = $('#pages'), sc = $('#sc');
let ev, over = false, open = { i: -1, p: null }, vista = 'prueba', zoom = 0, foco = '', hist = [], ultimo = '', tm = 0;
const get = p => p.split('.').reduce((o, k) => o?.[k], ev);
const set = (p, v) => { const k = p.split('.'), l = k.pop(); k.reduce((o, x) => o[x], ev)[l] = v; };
/* ---------- conexión con la app ---------- */
let fv = 0; // forma que se está viendo
let D = { base: {}, cursos: [], n: 0 }, est = {}, cid = '', guardado = '', gt = 0;
verImg = app.img;
const guardar = () => { clearTimeout(gt); gt = setTimeout(flush, 900); };
function flush() { clearTimeout(gt); gt = 0; if (!ev) return; const j = JSON.stringify(ev); if (j === guardado) return; guardado = j; est = app.guardar(clone(ev), hoja(ev, D.base)); estado(); }
/* El establecimiento y el logo del curso mandan sobre los de la prueba */
const paraImprimir = () => { const c = D.cursos.find(x => x.id === cid) || D.cursos[0]; return { ...ev, cole: c?.cole || ev.cole, logo: c?.logo || ev.logo, ...(ev.forms > 1 ? { fl: LT[fv] } : {}) }; };
function abrir() {
  D = app.datos(); est = D.est; if (!(ev?.forms > 1)) fv = 0; const n = D.ev && JSON.stringify(D.ev); if (n && n === guardado || gt) return estado(), cursos(), void ver();
  ev = D.ev ? { ...nuevo.prueba(), ...clone(D.ev) } : { ...nuevo.prueba(), ...D.def }; preparar(ev); guardado = D.ev && (est.bloq || est.n || hoja(ev, D.base).fir === D.fir) ? JSON.stringify(ev) : ''; if (D.ev && !guardado) flush(); hist = []; ultimo = ''; $('#undo').disabled = true;
  if (open.i >= ev.items.length || open.i === -1) open = { i: ev.items.length ? -2 : -1, p: null }; cursos(); estado(); pintar(); ver();
}
function cursos() { const d = new Set(D.cursos.map(c => c.cole + '|' + c.logo)).size > 1; $('#cuL').hidden = !d; if (!D.cursos.some(c => c.id === cid)) cid = D.cursos[0]?.id || ''; $('#cu').innerHTML = D.cursos.map(c => `<option value="${esc(c.id)}" ${c.id === cid ? 'selected' : ''}>${esc(c.name)}</option>`).join(''); }
function estado() {
  const e = $('#est'); e.hidden = !est.bloq && !est.reimp;
  e.innerHTML = est.bloq ? `<b>Ya hay ${pl(est.n, 'hoja')} corregida${est.n === 1 ? '' : 's'} con la versión anterior.</b> Este cambio modifica el orden o el formato de las preguntas, así que aún no se aplica a la corrección. <div class="row" style="margin-top:6px">${B('copia', 'Seguir en una copia nueva', '', 'pri')}${B('volver', 'Volver a la versión corregida')}${B('forzar', 'Aplicar a esta prueba')}</div>`
    : est.reimp ? 'Cambió el orden o el formato después de imprimir. <b>Imprime de nuevo la prueba y las hojas de respuestas.</b>' : '';
}
function foto0() { hist.push(JSON.stringify(ev)); if (hist.length > 40) hist.shift(); $('#undo').disabled = false; }
function toast(m, des) { const t = $('#toast'); t.innerHTML = `<span>${esc(m)}</span>${des ? '<button data-a="undo">Deshacer</button>' : ''}`; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 6000); }
function cambiar(fn, irA) { foto0(); ultimo = ''; fn(); preparar(ev); guardar(); pintar(irA); ver(); }

/* ---------- campos ---------- */
const R = (p, lab, ph = '', cl = '', multi = 1) => `<div class="fld">${lab ? `<span>${lab}</span>` : ''}<div class="rt ${cl}" contenteditable="true" role="textbox" ${multi ? 'aria-multiline="true" data-m="1"' : ''} aria-label="${esc(lab || ph)}" data-p="${p}" data-ph="${esc(ph)}">${rich(get(p))}</div></div>`;
const I = (p, lab, x = '') => `<label>${lab}<input data-p="${p}" value="${esc(get(p))}" ${x}></label>`;
const S = (p, lab, op) => `<label>${lab}<select data-p="${p}" data-r="1">${op.map(([v, t]) => `<option value="${v}" ${String(get(p)) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
const K = (p, lab) => `<label class="ck"><input type="checkbox" data-p="${p}" data-r="1" ${get(p) ? 'checked' : ''}>${lab}</label>`;
const B = (a, t, x = '', c = '') => `<button type="button" class="${c}" data-a="${a}" ${x}>${t}</button>`;
const mueve = (l, k, n, q) => `${B('up', '↑', `data-l="${l}" data-k="${k}" aria-label="Subir ${q}" title="Subir" ${k ? '' : 'disabled'}`, 'ic')}${B('down', '↓', `data-l="${l}" data-k="${k}" aria-label="Bajar ${q}" title="Bajar" ${k < n - 1 ? '' : 'disabled'}`, 'ic')}`;
const quita = (l, k, q, off) => B('rm', '✕', `data-l="${l}" data-k="${k}" aria-label="Eliminar ${q}" title="Eliminar" ${off ? 'disabled' : ''}`, 'ic');
const copia = (l, k, q) => B('dup', '⧉', `data-l="${l}" data-k="${k}" aria-label="Duplicar ${q}" title="Duplicar"`, 'ic');
const imagen = p => `<div class="row"><label class="btn" tabindex="0">${get(p).img ? 'Cambiar imagen' : 'Agregar imagen'}<input type="file" accept="image/*" data-img="${p}" hidden></label>${get(p).img ? `<select data-p="${p}.iw" data-r="1" aria-label="Tamaño de la imagen" style="width:auto;margin:0">${[['S', 'Pequeña'], ['M', 'Mediana'], ['L', 'Grande']].map(([v, t]) => `<option value="${v}" ${get(p).iw === v ? 'selected' : ''}>${t}</option>`).join('')}</select>${B('noimg', 'Quitar imagen', `data-l="${p}"`, 'lnk')}` : ''}</div>`;

/* ---------- panel izquierdo ---------- */
const marca = W => p => W.some(w => w.p.startsWith(p)) ? '<i class="dot" title="Falta completar algo"></i>' : '';
function pintar(irA) {
  const y = ed.scrollTop, W = avisos(ev), mal = marca(W);
  main.innerHTML = panel(W, mal); ed.scrollTop = y; if (irA) enfocar(irA);
}
function panel(W, mal) {
  return `<section class="card ${open.i < 0 ? 'on' : ''}"><div class="hd">${B('open', `<b>Datos de la prueba</b>${mal('title')}<span class="s">${esc(ev.title || 'Sin nombre')}</span>`, `data-i="-1" aria-expanded="${open.i < 0}"`)}</div>${open.i < 0 ? `<div class="bd1">${I('title', 'Nombre de la prueba')}<div class="g3">${I('cole', 'Establecimiento')}${I('subject', 'Asignatura')}${I('prof', 'Docente')}</div>
<div class="row"><label class="btn" tabindex="0">${ev.logo ? 'Cambiar logo' : 'Agregar logo'}<input type="file" accept="image/*" data-img="logo" hidden></label>${ev.logo ? `<img src="${src(ev.logo)}" alt="Logo actual" style="height:38px">${B('nologo', 'Quitar logo', '', 'lnk')}` : ''}${D.cursos.some(c => c.cole || c.logo) ? '<span class="s">Al imprimir se usan el establecimiento y el logo de cada curso, si los tiene.</span>' : ''}</div>
${R('obj', 'Objetivo de evaluación', 'Qué aprendizaje evalúa la prueba')}${R('ind', 'Indicadores de evaluación (uno por línea)', 'Escribe o pega los indicadores')}${R('ins', 'Instrucciones (una por línea)', 'Instrucciones generales')}<p class="s" style="margin:0">Si dejas vacío un recuadro, no se imprime.</p>${ev.ens ? `<div class="row"><b>Ensayo ${esc(ev.ens)}</b><label class="ck">Formas <select data-p="forms" data-r="1" style="width:auto;margin:0"><option value="1">Una</option><option value="2" ${ev.forms > 1 ? 'selected' : ''}>A y B</option></select></label>${ev.forms > 1 ? B('mezB', 'Mezclar de nuevo la forma B') : ''}</div>` : ''}</div>` : ''}</section>`
    + ev.items.map((it, i) => { const on = open.i === i, rm = desarrollo(ev).rom[i]; return `<section class="card ${on ? 'on' : ''}"><div class="hd">${B('open', `<b>${rm ? rm + '. ' : ''}${esc(it.title)}</b>${mal(`items.${i}.`)}<span class="s">${pl(cuantas(it), 'pregunta')} · ${pl(puntos(it), 'punto')}</span>`, `data-i="${i}" aria-expanded="${on}"`)}${mueve('items', i, ev.items.length, 'ítem')}${copia('items', i, 'ítem')}${quita('items', i, 'ítem')}</div>${on ? `<div class="bd1">${item(it, i, mal)}</div>` : ''}</section>`; }).join('')
    + `<section class="add"><h3>Agregar un ítem</h3><div class="g">${Object.entries(TIPO).map(([k, t]) => B('add', `${t.name}<span>${t.d}</span>`, `data-t="${k}" ${ev.items.length > 7 ? 'disabled' : ''}`)).join('')}</div>${ev.items.length ? '' : `<p class="s" style="margin:12px 0 0">¿Primera vez? ${B('ejemplo', 'Cargar una prueba de ejemplo', '', 'lnk')}</p>`}</section>`;
}
/* Al escribir se actualizan solo los resúmenes, sin tocar el campo activo */
function resumenes() {
  const W = avisos(ev), t = document.createElement('template'); t.innerHTML = panel(W, marca(W)); const q = '.hd>button:first-child,.vivo', a = main.querySelectorAll(q), b = t.content.querySelectorAll(q);
  if (a.length === b.length) a.forEach((e, i) => { if (e.innerHTML !== b[i].innerHTML) e.innerHTML = b[i].innerHTML; });
}
function item(it, i, mal) {
  const P = `items.${i}`, n = it.rows?.length, one = n < 2; let q = it.n0;
  let h = `<div class="g2">${I(P + '.title', 'Título del ítem')}${it.type === 'dev' ? '<span></span>' : I(P + '.pts', it.type === 'vf' ? 'Puntos por marcar bien V o F' : 'Puntos por pregunta', 'type="number" min="0" max="20" step="0.5"')}</div>${R(P + '.ins', 'Indicaciones', it.type === 'alt' ? 'Opcional. Si hay un texto, la app agrega sola «Lee el texto y responde las preguntas…»' : '')}`;
  const texto = (p, j) => { const Q = `${P}.parts.${j}`, on = open.p === j; return `<div class="sub tx ${on ? 'on' : ''}"><div class="hd">${B('part', `<b>Texto:</b> ${esc(p.title || plain(p.body).slice(0, 60) || 'vacío')}${mal(Q + '.')}`, `data-j="${j}" aria-expanded="${on}"`)}${mueve(P + '.parts', j, it.parts.length, 'texto')}${quita(P + '.parts', j, 'texto')}</div>${on ? `<div class="bd1"><div class="g2">${I(Q + '.title', 'Título del texto')}${I(Q + '.src', 'Autor o fuente (opcional)')}</div>${R(Q + '.body', p.verse ? 'Poema (deja una línea en blanco entre estrofas)' : 'Texto (cada línea nueva es un párrafo)', 'Pega aquí el texto desde Word', 'tall')}<div class="row">${K(Q + '.verse', 'Es un poema')}${K(Q + '.num', 'Numerar líneas')}${p.verse ? '' : `<label class="ck">Columnas <select data-p="${Q}.cols" data-r="1" style="width:auto;margin:0"><option ${p.cols == 1 ? 'selected' : ''}>1</option><option ${p.cols == 2 ? 'selected' : ''}>2</option></select></label>`}</div>${imagen(Q)}</div>` : ''}</div>`; };
  if (it.type === 'alt') {
    h += `<div class="g2">${S(P + '.opt', 'Alternativas por pregunta', [2, 3, 4, 5].map(x => [x, `${x} (A a ${LT[x - 1]})`]))}${S(P + '.cols', 'Preguntas en', [[2, 'Dos columnas'], [1, 'Una columna']])}</div>`;
    h += it.parts.map((p, j) => {
      if (p.k === 'txt') return texto(p, j);
      const Q = `${P}.parts.${j}`, on = open.p === j; return `<div class="sub ${on ? 'on' : ''}"><div class="hd">${B('part', `<b>${q++}.</b> ${esc(plain(p.q)) || '<i>Pregunta sin escribir</i>'}${mal(Q + '.')}`, `data-j="${j}" aria-expanded="${on}"`)}${mueve(P + '.parts', j, it.parts.length, 'pregunta')}${copia(P + '.parts', j, 'pregunta')}${quita(P + '.parts', j, 'pregunta')}</div>${on ? `<div class="bd1">${R(Q + '.q', '', 'Escribe la pregunta')}${ev.ens ? S(Q + '.sk', 'Habilidad', [['', 'Elige'], ...['Localizar', 'Interpretar', 'Evaluar'].map(x => [x, x])]) : ''}<span class="s">Marca el círculo de la alternativa correcta.</span>${p.a.map((_, k) => `<div class="alt"><input type="radio" name="ok" data-ok="${Q}" value="${k}" ${p.ok === k ? 'checked' : ''} aria-label="La correcta es ${LT[k]}"><b>${LT[k]}</b><div style="flex:1">${R(`${Q}.a.${k}`, '', 'Alternativa ' + LT[k], '', 0)}</div></div>`).join('')}${ev.ens ? R(Q + '.ju', 'Justificación de la clave (solo aparece en tu pauta)', 'Opcional: por qué es la correcta') : ''}${imagen(Q)}</div>` : ''}</div>`;
    }).join('') + `<div class="row">${B('addq', '+ Pregunta', '', 'pri')}${B('addt', '+ Texto de lectura')}${B('pegar', 'Pegar varias desde Word')}</div>`;
    return h;
  }
  h += it.parts.map(texto).join('');
  if (it.type === 'vf') h += `<div class="g2">${S(P + '.just', 'Espacio para justificar', [[0, 'Sin justificación'], [1, 'Una línea por pregunta'], [2, 'Dos líneas por pregunta']])}${it.just ? S(P + '.jr', 'Qué se justifica', [['F', 'Solo las falsas'], ['T', 'Todas']]) : '<span></span>'}</div>${it.just ? `<div class="g2">${I(P + '.jp', 'Puntos por justificar', 'type="number" min="0" max="20" step="0.5"')}<p class="s vivo" style="margin:0;align-self:end">${reglaVF(it)}</p></div>` : ''}<div class="s">Elige V o F para dejar lista la pauta. Enter agrega otra sentencia.</div>` + it.rows.map((r, k) => `<div class="li"><b>${q++}</b><div style="flex:1">${R(`${P}.rows.${k}.q`, '', 'Sentencia', '', 0)}</div><span class="vf">${['V', 'F'].map(v => B('vf', v, `data-k="${k}" data-v="${v}" aria-pressed="${r.ok === v}" aria-label="${v === 'V' ? 'Verdadera' : 'Falsa'}"`, r.ok === v ? 'on' : '')).join('')}</span>${mueve(P + '.rows', k, n, 'sentencia')}${quita(P + '.rows', k, 'sentencia', one)}</div>`).join('') + `<div class="row">${B('addr', '+ Sentencia', '', 'pri')}`;
  if (it.type === 'par') h += `<div class="s">Escribe cada concepto junto a su definición correcta. La app las desordena y arma la pauta.</div>` + it.rows.map((r, k) => `<div class="li"><b>${q++}</b><div style="flex:1">${R(`${P}.rows.${k}.c`, '', 'Concepto', '', 0)}</div><div style="flex:2">${R(`${P}.rows.${k}.d`, '', 'Su definición', '', 0)}</div>${quita(P + '.rows', k, 'pareja', one)}</div>`).join('') + it.ext.map((r, k) => `<div class="li"><b></b><span class="s" style="flex:1">Distractor</span><div style="flex:2">${R(`${P}.ext.${k}.d`, '', 'Definición que sobra', '', 0)}</div>${quita(P + '.ext', k, 'distractor')}</div>`).join('') + `<div class="row">${B('addr', '+ Pareja', n + it.ext.length > 9 ? 'disabled' : '', 'pri')}${B('addx', '+ Distractor', n + it.ext.length > 9 ? 'disabled' : '')}${B('mix', 'Mezclar de nuevo')}`;
  if (it.type === 'sec') h += `<div class="s">Escribe los hechos en el orden correcto. La app los desordena y arma la pauta.</div>` + it.rows.map((r, k) => `<div class="li"><b>${k + 1}</b><div style="flex:1">${R(`${P}.rows.${k}.t`, '', `Hecho ${k + 1} en el orden correcto`, '', 0)}</div>${mueve(P + '.rows', k, n, 'hecho')}${quita(P + '.rows', k, 'hecho', n < 3)}</div>`).join('') + `<div class="row">${B('addr', '+ Hecho', n > 8 ? 'disabled' : '', 'pri')}${B('mix', 'Mezclar de nuevo')}`;
  if (it.type === 'dev') h += it.rows.map((r, k) => { const Q = `${P}.rows.${k}`; return `<div class="sub on"><div class="hd"><b style="flex:1;padding-left:12px">Pregunta ${k + 1} · ${pl(max1(r), 'punto')}</b>${mueve(P + '.rows', k, n, 'pregunta')}${copia(P + '.rows', k, 'pregunta')}${quita(P + '.rows', k, 'pregunta', one)}</div><div class="bd1">${R(Q + '.q', '', 'Escribe la pregunta')}${ev.ens ? `<div class="g2">${S(Q + '.sk', 'Habilidad', [['', 'Elige'], ...['Localizar', 'Interpretar', 'Evaluar'].map(x => [x, x])])}${S(Q + '.tid', 'Se imprime', [['', 'Al final de la prueba'], ...ev.items.filter(x => x.type === 'alt').flatMap(x => x.parts).filter(x => x.k === 'txt').map(x => [x.tid, 'Junto a: ' + esc(plain(x.title) || 'Texto sin título')])])}</div>` : ''}<div class="g2">${I(Q + '.esp', 'Renglones para responder', 'type="number" min="0" max="28"')}${r.rub ? '<span></span>' : I(Q + '.max', 'Puntaje', `type="number" min="1" max="${ev.ens === 'SIMCE' ? 2 : 40}"`)}</div>${ev.ens ? R(Q + '.crit', 'Respuesta esperada (solo aparece en tu pauta)', 'Qué debe incluir una buena respuesta') : ''}
<label class="ck"><input type="checkbox" data-rub="${Q}" ${r.rub ? 'checked' : ''}>Incluir rúbrica</label>${r.rub ? `<table class="ru"><tr><td style="width:20%"></td>${r.rub.lv.map((l, z) => `<td><div class="lv"><div style="flex:1">${R(`${Q}.rub.lv.${z}.n`, '', 'Nivel', '', 0)}</div><input type="number" min="0" max="20" step="0.5" data-p="${Q}.rub.lv.${z}.p" value="${l.p}" aria-label="Puntos del nivel ${esc(l.n)}"></div></td>`).join('')}<td style="width:36px"></td></tr>${r.rub.rows.map((x, z) => `<tr><td>${R(`${Q}.rub.rows.${z}.c`, '', 'Qué se evalúa', '', 0)}</td>${x.d.map((_, w) => `<td>${R(`${Q}.rub.rows.${z}.d.${w}`, '', 'Descripción', '', 0)}</td>`).join('')}<td>${quita(`${Q}.rub.rows`, z, 'criterio', r.rub.rows.length < 2)}</td></tr>`).join('')}</table><div class="row">${B('addcr', '+ Criterio', `data-l="${Q}.rub"`)}<span class="s">Los números son los puntos de cada nivel.</span></div>` : ''}</div></div>`; }).join('') + `<div class="row">${B('addr', '+ Pregunta', '', 'pri')}`;
  return h + `${it.parts.length ? '' : B('addt', '+ Texto de lectura')}</div>`;
}
function enfocar(p) {
  const e = main.querySelector(`[data-p="${p}"]`); if (!e) return; e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'center' });
  if (e.isContentEditable) { const s = getSelection(); s.selectAllChildren(e); s.collapseToEnd(); }
}
function irA(p) { const k = p.split('.'); open = k[0] === 'items' ? { i: +k[1], p: k[2] === 'parts' ? +k[3] : null } : { i: -1, p: null }; pintar(p); marcar(); }

/* ---------- vista previa ---------- */
const luego = () => { clearTimeout(tm); tm = setTimeout(() => { ver(); resumenes(); }, 280); };
let gen = 0;
async function ver() {
  if (!(ev.forms > 1)) fv = 0;
  clearTimeout(tm); const y = sc.scrollTop, x = sc.scrollLeft, w = avisos(ev), g = ++gen, im0 = paraImprimir(), t0 = hoja(im0, D.base), im = formaEv(im0, fv); let ps;
  $('#foL').hidden = !(ev.forms > 1); $('#fo').value = fv;
  over = !!t0.items.length && OMR.layout(t0).over; const pagH = t0.dev.length || t0.nQ ? OMR.sheetPages(t0).length : 0;
  if (pagH > 2) w.unshift({ m: `El desarrollo no cabe en el reverso: cada estudiante usaría ${pagH} páginas. Reduce los renglones.`, p: 'dev' });
  if (over) w.unshift({ m: 'Hay demasiadas preguntas para una sola hoja de respuestas. Quita líneas de justificación o preguntas.', p: '' });
  $('#hojaP').textContent = `@page{size:8.5in ${vista === 'hoja' ? 11 : ev.paper === 'oficio' ? 13 : 11}in;margin:0}`;
  if (vista === 'hoja') {
    const t = t0; let logo = null; if (im.logo && verImg(im.logo)) { const el = new Image(); el.src = verImg(im.logo); await el.decode().catch(() => {}); if (g !== gen) return; if (el.naturalWidth) logo = { d: 'x', w: el.naturalWidth, h: el.naturalHeight, el }; }
    ps = pagH ? OMR.sheetPages(t, { logo, form: ev.forms > 1 ? fv : null }).map((o, i) => { const c = document.createElement('canvas'), d = nodo('<div class="pg sh"><img></div>'); c.width = 1700; c.height = 2200; OMR.paint(c.getContext('2d'), o, 1700 / 612); d.firstChild.src = c.toDataURL(); d.firstChild.alt = 'Hoja de respuestas, página ' + (i + 1); return d; }) : [nodo('<div class="pg"><p>Agrega un ítem con preguntas para ver su hoja de respuestas.</p></div>')];
  } else ps = paginar(vista === 'pauta' ? { ...im, easy: false } : im, vista === 'pauta' ? piezasPauta(im) : piezas(im), $('#host'));
  const otra = ev.forms > 1 ? `<b>Forma ${LT[fv]}.</b> Imprime también la forma ${LT[1 - fv]}. <button data-a="forma">Ver forma ${LT[1 - fv]}</button> ` : '';
  $('#nota').hidden = vista !== 'hoja' && !otra; $('#nota').innerHTML = vista !== 'hoja' ? otra : otra + (pagH > 1 ? '<b>Imprime por ambos lados:</b> los círculos van adelante y el desarrollo al reverso. <button data-a="hojas">Hojas con nombre</button>' : 'Hoja en blanco para fotocopiar. <button data-a="hojas">Hojas con nombre</button>');
  pages.replaceChildren(...ps); sc.scrollTop = y; sc.scrollLeft = x; ajustar();
  $('#tot').textContent = `${pl(ps.length, 'página')} · ${pl(total(ev), 'punto')}`;
  const al = $('#al'); al.hidden = !w.length; al.innerHTML = w.length ? `<b>${w.length === 1 ? 'Falta 1 detalle' : `Faltan ${w.length} detalles`} antes de imprimir</b>${w.map(z => z.p ? `<button data-ir="${z.p}">${esc(z.m)}</button>` : `<div>${esc(z.m)}</div>`).join('')}` : '';
  for (const b of document.querySelectorAll('[role=tab]')) b.setAttribute('aria-selected', b.dataset.v === vista); marcar();
}
const ajustar = () => { const z = zoom || Math.min(1.3, (sc.clientWidth - 34) / 816); pages.style.zoom = z; $('#zz').textContent = Math.round(z * 100) + ' %'; };
function marcar() {
  pages.querySelectorAll('.now').forEach(e => e.classList.remove('now')); if (!foco || vista !== 'prueba') return;
  const f = foco.split('.'); let m = 0, best = [];
  for (const e of pages.querySelectorAll('[data-go]')) { const g = e.dataset.go.split('.'); let k = 0; while (k < g.length && g[k] === f[k]) k++; if (k > m) { m = k; best = [e]; } else if (k === m && k) best.push(e); }
  if (f[0] === 'items' && m < (f[2] === 'parts' ? 4 : 2)) return; if (!m) return;
  const b = best[0]; b.classList.add('now'); const r = b.getBoundingClientRect(), s = sc.getBoundingClientRect(); if (r.bottom < s.top + 30 || r.top > s.bottom - 60) sc.scrollTop += r.top - s.top - 90;
}

/* ---------- lectura de campos ---------- */
function leer(root, pegado) {
  let o = ''; const bl = /^(P|DIV|LI|H\d|TR|BLOCKQUOTE)$/, corta = () => { if (o && !/\n(<[biu]>)*$/.test(o)) o += '\n'; };
  const baja = n => {
    if (n.nodeType === 3) { o += pegado ? n.data.replace(/\s+/g, ' ') : n.data.replace(/\u00a0/g, ' '); return; }
    if (n.nodeType !== 1 || /^(STYLE|SCRIPT|META|TITLE|HEAD|LINK|XML)$/i.test(n.tagName)) return;
    if (n.tagName === 'BR') { o += '\n'; return; }
    const b = bl.test(n.tagName), st = n.style || {}, g = []; if (b) corta();
    if (/^(B|STRONG)$/.test(n.tagName) && st.fontWeight !== 'normal' || +st.fontWeight >= 600 || st.fontWeight === 'bold') g.push('b');
    if (/^(I|EM)$/.test(n.tagName) || st.fontStyle === 'italic') g.push('i'); if (n.tagName === 'U' || /underline/.test(st.textDecoration || st.textDecorationLine || '')) g.push('u');
    o += g.map(x => `<${x}>`).join(''); n.childNodes.forEach(baja); o += g.reverse().map(x => `</${x}>`).join(''); if (b && pegado) corta();
  }; root.childNodes.forEach(baja);
  o = o.replace(/<([biu])><\/\1>/g, ''); return pegado ? o.split('\n').map(x => x.trim()).filter(Boolean).join('\n') : o.replace(/\n$/, '');
}
main.addEventListener('input', e => {
  const t = e.target, p = t.dataset.p; if (!p) return; if (p !== ultimo) { foto0(); ultimo = p; }
  if (t.dataset.r) { set(p, t.type === 'checkbox' ? t.checked : /opt$|cols$|just$|^forms$/.test(p) ? +t.value : t.value); const m = p.match(/^(items\.\d+)\.opt$/); if (m) get(m[1]).parts.forEach(q => { if (q.k === 'q') { while (q.a.length < +t.value) q.a.push(''); q.a.length = +t.value; if (q.ok >= +t.value) q.ok = null; } }); if (p === 'forms' && ev.forms > 1 && !ev.ob?.length) ev.ob = ev.items.flatMap(it => it.parts.map(x => x.tid || x.id)).reverse(); preparar(ev); pintar(); ver(); guardar(); return; }
  if (t.isContentEditable) { const v = leer(t); if (!plain(v) && !v.includes('\n')) t.innerHTML = ''; set(p, v); } else set(p, t.type === 'number' ? Math.max(0, +t.value || 0) : t.value);
  preparar(ev); guardar(); luego();
});
main.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.ok) { foto0(); ultimo = ''; get(t.dataset.ok).ok = +t.value; guardar(); ver(); }
  if (t.dataset.rub) cambiar(() => { const r = get(t.dataset.rub); if (r.rub) { r.max = max1(r); r.rub = null; } else r.rub = nuevo.rub(); });
  if (t.dataset.img && t.files[0]) { const p = t.dataset.img; try { const d = await app.subir(t.files[0], p === 'logo'); cambiar(() => { if (p === 'logo') ev.logo = d; else Object.assign(get(p), { img: d, iw: get(p).iw || 'M' }); }); } catch { toast('No se pudo abrir esa imagen. Usa PNG o JPG.'); } }
});
main.addEventListener('paste', e => {
  const t = e.target.closest('.rt'); if (!t) return; e.preventDefault(); const h = e.clipboardData.getData('text/html');
  let s = h ? leer(new DOMParser().parseFromString(h, 'text/html').body, true) : esc(e.clipboardData.getData('text/plain').replace(/\r/g, '')).replace(/&lt;/g, '‹').replace(/&gt;/g, '›').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  if (!t.dataset.m) s = s.replace(/\s*\n\s*/g, ' ').trim(); document.execCommand('insertHTML', false, br(s));
});
main.addEventListener('keydown', e => {
  const t = e.target; if (e.key !== 'Enter' || !t.isContentEditable) return; e.preventDefault();
  if (t.dataset.m || e.shiftKey) return document.execCommand('insertLineBreak');
  const p = t.dataset.p, m = p.match(/^(items\.(\d+))\.(parts|rows)\.(\d+)\.(a\.(\d+)|[qct])$/), all = [...main.querySelectorAll('.rt[data-p]')], sig = all[all.indexOf(t) + 1];
  if (m?.[6] != null && +m[6] === get(m[1]).opt - 1) { const i = +m[2], j = +m[4]; if (j === get(m[1]).parts.length - 1) return act.addq(); }
  if (m?.[3] === 'rows' && +m[4] === get(m[1]).rows.length - 1 && /^(vf|sec)$/.test(get(m[1]).type)) return act.addr();
  if (sig) enfocar(sig.dataset.p);
});
main.addEventListener('focusin', e => { if (e.target.dataset.p) { foco = e.target.dataset.p; marcar(); } });

/* ---------- acciones ---------- */
const act = {
  open: d => { const i = +d.i; open = { i: open.i === i ? -2 : i, p: null }; if (open.i >= 0 && ev.items[i].type === 'alt' && ev.items[i].parts.length === 1) open.p = 0; pintar(); main.querySelector('.card.on')?.scrollIntoView({ block: 'nearest' }); if (open.i >= 0) { foco = `items.${i}.title`; marcar(); } },
  part: d => { open.p = open.p === +d.j ? null : +d.j; pintar(); if (open.p != null) { foco = `items.${open.i}.parts.${open.p}.q`; marcar(); } },
  add: d => cambiar(() => { ev.items.push(nuevo.item(d.t)); open = { i: ev.items.length - 1, p: 0 }; }, `items.${ev.items.length}.${d.t === 'alt' ? 'parts.0.q' : d.t === 'par' ? 'rows.0.c' : d.t === 'sec' ? 'rows.0.t' : 'rows.0.q'}`),
  addq: () => { const it = ev.items[open.i], j = it.parts.length; cambiar(() => { it.parts.push(nuevo.q(it.opt)); open.p = j; }, `items.${open.i}.parts.${j}.q`); },
  addt: () => { const it = ev.items[open.i], j = it.type === 'alt' && plain(it.parts[0]?.q) ? it.parts.length : 0; cambiar(() => { it.parts.splice(j, 0, nuevo.txt()); open.p = j; }, `items.${open.i}.parts.${j}.title`); },
  addr: () => { const it = ev.items[open.i], j = it.rows.length; if (it.type === 'sec' && j > 8 || it.type === 'par' && j + it.ext.length > 9) return; cambiar(() => it.rows.push(nuevo[it.type]()), `items.${open.i}.rows.${j}.${{ par: 'c', sec: 't' }[it.type] || 'q'}`); },
  addx: () => { const it = ev.items[open.i]; cambiar(() => it.ext.push({ id: uid(), d: '' }), `items.${open.i}.ext.${it.ext.length}.d`); },
  addcr: d => cambiar(() => { const r = get(d.l); r.rows.push({ c: '', d: r.lv.map(() => '') }); }, `${d.l}.rows.${get(d.l).rows.length}.c`),
  mix: () => cambiar(() => ordenar(ev.items[open.i], true)),
  vf: d => cambiar(() => { ev.items[open.i].rows[+d.k].ok = d.v; }),
  up: d => mover(d, -1), down: d => mover(d, 1),
  dup: d => cambiar(() => { const l = get(d.l), k = +d.k, c = clone(l[k]); if (d.l === 'items') { const m = {}; [...(c.rows || []), ...(c.ext || [])].forEach(r => { if (r.id) r.id = m[r.id] = uid(); }); c.id = uid(); c.parts.forEach(x => { if (x.id) x.id = uid(); }); if (c.ord) c.ord = c.ord.map(x => m[x]); if (l.length > 7) return; open = { i: k + 1, p: null }; } else { if (c.id) c.id = uid(); if (d.l.endsWith('parts')) open.p = k + 1; } l.splice(k + 1, 0, c); }),
  rm: d => { cambiar(() => { get(d.l).splice(+d.k, 1); if (d.l === 'items') open = { i: -2, p: null }; else if (d.l.endsWith('parts')) open.p = null; }); toast('Eliminado', true); },
  noimg: d => cambiar(() => { delete get(d.l).img; }), nologo: () => cambiar(() => { ev.logo = ''; }),
  undo: () => { if (!hist.length) return; ev = JSON.parse(hist.pop()); ultimo = ''; $('#undo').disabled = !hist.length; $('#toast').hidden = true; if (open.i >= ev.items.length) open = { i: -2, p: null }; preparar(ev); guardar(); pintar(); ver(); },
  ejemplo: () => { cambiar(() => { ev = { ...clone(EJEMPLO), cole: ev.cole, prof: ev.prof, logo: ev.logo, paper: ev.paper }; open = { i: 0, p: null }; }); toast('Ejemplo cargado', true); },
  copia: () => { flush(); app.copia(); }, volver: () => { flush(); app.volver(); guardado = ''; abrir(); toast('Volviste a la versión corregida'); }, forzar: async () => { flush(); if (await app.forzar(hoja(ev, D.base))) { D = app.datos(); est = D.est; estado(); toast('Cambios aplicados a la prueba'); } },
  hojas: () => { flush(); app.ir('hojas'); }, word: async () => { flush(); const b = await word(formaEv(paraImprimir(), fv)); app.archivo((plain(ev.title) || 'Prueba') + (ev.forms > 1 ? ' forma ' + LT[fv] : '') + '.docx', b); },
  forma: () => { fv = 1 - fv; sc.scrollTop = 0; ver(); }, mezB: () => { cambiar(() => { const i = [...(ev.ob || [])]; for (let k = i.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [i[k], i[j]] = [i[j], i[k]]; } ev.ob = i; }); toast('Forma B mezclada', true); },
  pegar: () => { $('#pt').value = ''; $('#pr').textContent = ''; $('#dp').showModal(); },
  cerrar: () => $('#dp').close(),
  pegarOk: () => { const l = leerPegado($('#pt').value); if (!l.length) return; const it = ev.items[open.i], v = it.parts.length === 1 && it.parts[0].k === 'q' && !plain(it.parts[0].q); $('#dp').close(); cambiar(() => { if (v) it.parts = []; it.opt = Math.max(it.parts.some(p => p.k === 'q') ? it.opt : 2, ...l.map(q => q.a.length)); it.parts.push(...l); it.parts.forEach(q => { if (q.k === 'q') while (q.a.length < it.opt) q.a.push(''); }); open.p = null; }); toast(`${pl(l.length, 'pregunta')} agregada${l.length === 1 ? '' : 's'}`, true); },
  zin: () => { zoom = Math.min(2, (zoom || pages.style.zoom * 1) + .15); ajustar(); }, zout: () => { zoom = Math.max(.3, (zoom || pages.style.zoom * 1) - .15); ajustar(); }, zfit: () => { zoom = 0; ajustar(); },
  print: () => {
    flush(); if (est.bloq) return toast('Primero decide qué hacer con las hojas ya corregidas.');
    if (over && vista === 'hoja') return toast('La hoja de respuestas no cabe en una página. Revisa los avisos.');
    if (vista !== 'pauta') est = app.impreso(), estado(); print();
  }, fmt: d => { document.execCommand('styleWithCSS', false, false); document.execCommand(d.c); }
};
function mover(d, s) { cambiar(() => { const l = get(d.l), k = +d.k; [l[k], l[k + s]] = [l[k + s], l[k]]; if (d.l === 'items') { if (open.i === k) open.i = k + s; else if (open.i === k + s) open.i = k; } else if (d.l.endsWith('parts') && open.p != null) { if (open.p === k) open.p = k + s; else if (open.p === k + s) open.p = k; } }); }
document.addEventListener('click', e => {
  const v = e.target.closest('[data-v][role=tab]'); if (v) { vista = v.dataset.v; sc.scrollTop = 0; return void ver(); }
  const b = e.target.closest('[data-a]'); if (b) return void act[b.dataset.a](b.dataset);
  const g = e.target.closest('[data-ir]') || e.target.closest('#pages [data-go]'); if (g) irA(g.dataset.ir === 'dev' ? `items.${ev.items.findIndex(i => i.type === 'dev')}.rows.0.esp` : g.dataset.ir || g.dataset.go);
});
$('#bar').addEventListener('mousedown', e => { if (e.target.closest('[data-c]')) e.preventDefault(); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('label.btn')) e.target.querySelector('input').click(); });
$('#papel').addEventListener('change', e => cambiar(() => { ev.paper = e.target.value; })); $('#facil').addEventListener('change', e => cambiar(() => { ev.easy = e.target.checked; }));
$('#pt').addEventListener('input', e => { const l = leerPegado(e.target.value), k = l.filter(q => q.ok != null).length; $('#pr').textContent = l.length ? `Reconocí ${pl(l.length, 'pregunta')}, ${k} con respuesta marcada.` : 'Aún no reconozco preguntas con alternativas.'; });
addEventListener('beforeprint', () => $('#print').replaceChildren(...[...pages.children].map(p => { const c = p.cloneNode(true); c.querySelectorAll('.now').forEach(x => x.classList.remove('now')); return c; })));
new ResizeObserver(ajustar).observe(sc);
const pintar0 = pintar; pintar = function (p) { pintar0(p); $('#papel').value = ev.paper; $('#facil').checked = ev.easy; };
$('#fo').addEventListener('change', e => { fv = +e.target.value; ver(); });
$('#cu').addEventListener('change', e => { cid = e.target.value; ver(); });
addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
abrir(); document.fonts.ready.then(ver); Promise.all(["11pt 'Atkinson Hyperlegible Next'", "700 11pt 'Atkinson Hyperlegible Next'", '700 11pt Lexend'].map(f => document.fonts.load(f))).then(ver);
