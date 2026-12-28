/* ================= Editor de guías =================
   Usa los mismos campos y la misma vista previa que el editor de pruebas (campos.js). */
const faltas = () => avisosG(ev), alistar = () => prepG(ev);
let D = { cursos: [] }, guardado = '', bk = null;
function flush() { clearTimeout(gt); gt = 0; if (!ev) return; const j = JSON.stringify(ev); if (j === guardado) return; guardado = j; app.guardar(clone(ev)); }
function abrir() {
  D = app.datos(); const n = D.ev && JSON.stringify(D.ev); if (n && n === guardado || gt) return;
  const [etq, items] = MOLDE[D.mo] || MOLDE.blanco; ev = D.ev ? { ...nuevo.guia(), ...clone(D.ev) } : { ...nuevo.guia(), ...D.def, mo: D.mo, etq, items: items() }; prepG(ev);
  guardado = D.ev ? JSON.stringify(ev) : ''; flush(); hist = []; ultimo = ''; $('#undo').disabled = true; if (open.i >= ev.items.length) open = { i: -2, p: null }; pintar(); ver();
}
/* ---------- panel izquierdo ---------- */
const nombre = (it, r) => `<b>${r}${esc(plain(it.title) || plain(it.bt) || PZ[it.type].name)}</b>`;
const virgen = () => !ev.items.some(it => [it.body, it.img, ...it.parts.flatMap(p => [p.body, p.q]), ...(it.rows || []).flatMap(r => [r.q, r.c, r.d, r.t]), ...(it.tb?.rows || []).flatMap(r => r.c)].some(plain));
const unidad = i => unidades(ev).find(u => u.includes(i)) || [i];
const tras = () => open.i >= 0 && open.i < ev.items.length ? unidad(open.i).at(-1) + 1 : ev.items.length;
const corto = it => { const s = plain(it.title) || plain(it.bt) || PZ[it.type].name; return s.length > 34 ? s.slice(0, 32) + '…' : s; };
const flechas = i => { const u = unidad(i), f = (a, t, x, off) => B(a, t, `data-l="items" data-k="${i}" aria-label="${x} pieza" title="${x}" ${off ? 'disabled' : ''}`, 'ic'); return f('up', '↑', 'Subir', !u[0]) + f('down', '↓', 'Bajar', u.at(-1) === ev.items.length - 1); };
/* Ubicación: sola o al lado de una vecina */
function lugar(it, i) {
  const u = unidad(i); if (u[1]) { const o = ev.items[u[0] === i ? u[1] : u[0]]; return `<div class="lug"><div class="row"><b>Al lado de «${esc(corto(o))}»</b>${B('gira', 'Cambiar de lado')}${B('sepa', 'Separar')}</div>${S(`items.${u[0]}.an`, 'Espacio de cada una', [[50, 'Mitad y mitad'], [67, 'Más ancha la izquierda'], [33, 'Más ancha la derecha']])}${ev.easy ? '<p class="s" style="margin:0">En lectura fácil se imprimen una bajo la otra.</p>' : ''}</div>`; }
  if (!puedeL(it)) return ''; const v = [i - 1, i + 1].filter(k => ev.items[k] && !unidad(k)[1] && puedeL(ev.items[k]));
  return v.length ? `<div class="lug row"><span>Poner al lado de</span>${v.map(k => B('junta', `«${esc(corto(ev.items[k]))}»`, `data-k="${k}"`)).join('')}</div>` : '';
}
function panel(W, mal) {
  if (vista === 'pres') return panelP();
  const rom = romG(ev), lleno = ev.items.length >= MAXI, cs = D.cursos.filter(c => c.cole || c.logo), k = tras();
  return `<section class="card ${open.i === -1 ? 'on' : ''}"><div class="hd">${B('open', `<b>Datos de la guía</b>${mal('title')}<span class="s">${esc(ev.title || 'Sin nombre')}</span>`, `data-i="-1" aria-expanded="${open.i === -1}"`)}</div>${open.i === -1 ? `<div class="bd1">${I('title', 'Nombre de la guía')}<div class="g2">${I('etq', 'Etiqueta de la esquina (opcional)')}${I('nivel', 'Nivel (opcional)', 'placeholder="8° básico"')}</div><div class="g3">${I('cole', 'Establecimiento')}${I('subject', 'Asignatura')}${I('prof', 'Docente')}</div>
<div class="row"><label class="btn" tabindex="0">${ev.logo ? 'Cambiar logo' : 'Agregar logo'}<input type="file" accept="image/*" data-img="logo" hidden></label>${ev.logo ? `<img src="${src(ev.logo)}" alt="Logo actual" style="height:38px">${B('nologo', 'Quitar logo', '', 'lnk')}` : ''}${cs.length ? `<label class="ck">Usar logo y establecimiento de <select id="deC" style="width:auto;margin:0"><option value="">Elige un curso</option>${cs.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label>` : ''}</div>
${R('obj', 'Objetivo', 'Qué aprenderán con esta guía. Si lo dejas vacío, no se imprime')}</div>` : ''}</section>`
    + ev.items.map((it, i) => { const on = open.i === i; return `<section class="card ${on ? 'on' : ''} ${unidad(i)[1] ? unidad(i)[0] === i ? 'j1' : 'j2' : ''}"><div class="hd">${B('open', `${nombre(it, rom[i])}${mal(`items.${i}.`)}<span class="s">${plain(it.title) || plain(it.bt) ? PZ[it.type].name : ''}</span>`, `data-i="${i}" aria-expanded="${on}"`)}${flechas(i)}${copia('items', i, 'pieza')}${quita('items', i, 'pieza')}</div>${on ? `<div class="bd1">${item(it, i, mal)}</div>` : ''}</section>`; }).join('')
    + `<section class="add"><h3>Agregar una pieza</h3>${ev.items.length ? `<p class="s vivo" style="margin:-4px 0 8px">${k < ev.items.length ? `Quedará después de «${esc(plain(ev.items[k - 1].title) || plain(ev.items[k - 1].bt) || PZ[ev.items[k - 1].type].name)}».` : 'Quedará al final.'} Para cambiarla de lugar, usa las flechas o arrástrala en la hoja.</p>` : ''}${GRUPOS.map((g, x) => `<h4>${g}</h4><div class="g">${x === 1 ? B('banco', 'Traer del banco<span>Un texto con las preguntas que elijas</span>', lleno ? 'disabled' : '') : ''}${Object.entries(PZ).filter(e => e[1].g === x).map(([t, z]) => B('add', `${z.name}<span>${z.d}</span>`, `data-t="${t}" ${lleno ? 'disabled' : ''}`)).join('')}</div>`).join('')}${virgen() ? `<p class="s" style="margin:12px 0 0">¿Primera vez? ${B('ejemplo', 'Cargar una guía de ejemplo', '', 'lnk')}</p>` : ''}</section>`;
}
const PISTA = 'Lo que escribas entre [corchetes] saldrá en blanco para el estudiante y aparecerá en tu pauta.';
const blanco = B('hu', 'Dejar en blanco la palabra elegida', 'data-hu="1"');
function tablaEd(P) {
  const t = get(P), n = t.h.length;
  return `<div class="gtw"><table class="ru gt"><tr>${t.h.map((_, j) => `<td class="th">${R(`${P}.h.${j}`, '', 'Título', '', 0)}${B('tcx', '✕', `data-l="${P}" data-k="${j}" aria-label="Eliminar columna ${j + 1}" title="Eliminar columna" ${n < 2 ? 'disabled' : ''}`, 'ic')}</td>`).join('')}<td class="fin0"></td></tr>${t.rows.map((r, k) => `<tr>${r.c.map((_, j) => `<td>${R(`${P}.rows.${k}.c.${j}`, '', '')}</td>`).join('')}<td class="fin0">${quita(P + '.rows', k, `fila ${k + 1}`, t.rows.length < 2)}</td></tr>`).join('')}</table></div>
<div class="row">${B('tf', '+ Fila', `data-l="${P}" ${t.rows.length > 29 ? 'disabled' : ''}`, 'pri')}${B('tc', '+ Columna', `data-l="${P}" ${n > 5 ? 'disabled' : ''}`)}${blanco}</div><div class="row">${K(P + '.num', 'Numerar las filas')}<label class="ck">Casillas en blanco <select data-p="${P}.alto" data-r="1" style="width:auto;margin:0">${Object.entries(ALTO).map(([v, x]) => `<option value="${v}" ${+t.alto === +v ? 'selected' : ''}>${x}</option>`).join('')}</select></label></div><p class="s" style="margin:0">Las casillas vacías quedan para escribir. ${PISTA} También puedes pegar una tabla de Word en la primera casilla.</p>`;
}
function item(it, i, mal) {
  const P = `items.${i}`, t = it.type, n = it.rows?.length, one = n < 2;
  let h = `<div class="tt">${I(P + '.title', t === 'rec' || t === 'exp' || t === 'tab' || t === 'img' || t === 'esp' ? 'Título de la sección (opcional)' : 'Título')}${K(P + '.nro', 'Numerar')}</div>`;
  if (!/^(exp|rec|img)$/.test(t)) h += R(P + '.ins', 'Indicaciones', t === 'pre' ? 'Opcional. Si hay una sola pregunta, puedes escribirla aquí' : 'Opcional');
  if (t === 'exp') h += R(P + '.body', 'Explicación (cada línea nueva es un párrafo)', 'Escribe o pega desde Word. Para hacer una lista, parte cada línea con un guion', 'tall') + `<div class="row">${blanco}</div>` + imagen(P, 1);
  if (t === 'rec') h += `<div class="g2">${I(P + '.bt', 'Título del recuadro')}${S(P + '.est', 'Estilo', Object.entries(REC))}</div>${R(P + '.body', 'Contenido', 'Para hacer una lista, parte cada línea con un guion', 'tall')}${it.tb ? `${tablaEd(P + '.tb')}<div class="row">${B('notb', 'Quitar la tabla', '', 'lnk')}</div>` : `<div class="row">${B('contb', 'Agregar una tabla al recuadro')}${blanco}</div>`}${imagen(P, 1)}`;
  if (t === 'tab') h += tablaEd(P + '.tb');
  if (t === 'img') h += imagen(P) + R(P + '.pie', 'Pie de la imagen (opcional)', 'Qué muestra o de dónde viene');
  if (t === 'txt') h += it.parts.map((p, j) => { const Q = `${P}.parts.${j}`; return `<div class="g2">${I(Q + '.title', 'Título del texto')}${I(Q + '.src', 'Autor o fuente (opcional)')}</div>${R(Q + '.body', p.verse ? 'Poema (deja una línea en blanco entre estrofas)' : 'Texto (cada línea nueva es un párrafo)', 'Pega aquí el texto desde Word', 'tall')}<div class="row">${K(Q + '.verse', 'Es un poema')}${K(Q + '.num', 'Numerar líneas')}${p.verse ? '' : `<label class="ck">Columnas <select data-p="${Q}.cols" data-r="1" style="width:auto;margin:0"><option ${p.cols == 1 ? 'selected' : ''}>1</option><option ${p.cols == 2 ? 'selected' : ''}>2</option></select></label>`}</div>${imagen(Q, (p.verse || p.cols == 1) && !p.num)}`; }).join('') + `<div class="row">${B('banco', 'Traer del banco')}</div>`;
  if (t === 'esp') h += `<div class="g2">${S(P + '.modo', 'Tipo', [['lin', 'Líneas para escribir'], ['cua', 'Recuadro en blanco']])}${I(P + '.n', it.modo === 'cua' ? 'Alto, en líneas (1 a 30)' : 'Cantidad de líneas (1 a 30)', 'type="number" min="1" max="30"')}</div>`;
  if (t === 'pre') h += it.rows.map((r, k) => { const Q = `${P}.rows.${k}`; return `<div class="sub on"><div class="hd"><b style="flex:1;padding-left:12px">${n > 1 ? `Pregunta ${k + 1}` : 'Pregunta'}</b>${mueve(P + '.rows', k, n, 'pregunta')}${copia(P + '.rows', k, 'pregunta')}${quita(P + '.rows', k, 'pregunta', one)}</div><div class="bd1">${R(Q + '.q', '', 'Escribe la pregunta')}<div class="g2">${I(Q + '.esp', 'Líneas para responder', 'type="number" min="0" max="30"')}${S(Q + '.sk', 'Habilidad (opcional)', [['', 'Sin indicar'], ...HAB.map(x => [x, x])])}</div>${R(Q + '.crit', 'Respuesta esperada (solo aparece en tu pauta)', 'Opcional')}</div></div>`; }).join('') + `<div class="row">${B('addr', '+ Pregunta', '', 'pri')}${it.rows.some(r => r.sk) ? K(P + '.hab', 'Mostrar la habilidad sobre las preguntas') : ''}</div>`;
  if (t === 'alt') h += `<div class="g2">${S(P + '.opt', 'Alternativas por pregunta', [2, 3, 4, 5].map(x => [x, `${x} (A a ${LT[x - 1]})`]))}${S(P + '.cols', 'Preguntas en', [[2, 'Dos columnas'], [1, 'Una columna']])}</div>` + it.parts.map((p, j) => { const Q = `${P}.parts.${j}`, on = open.p === j; return `<div class="sub ${on ? 'on' : ''}"><div class="hd">${B('part', `<b>${j + 1}.</b> ${esc(plain(p.q)) || '<i>Pregunta sin escribir</i>'}${mal(Q + '.')}`, `data-j="${j}" aria-expanded="${on}"`)}${mueve(P + '.parts', j, it.parts.length, 'pregunta')}${copia(P + '.parts', j, 'pregunta')}${quita(P + '.parts', j, 'pregunta')}</div>${on ? `<div class="bd1">${R(Q + '.q', '', 'Escribe la pregunta')}<span class="s">Marca el círculo de la alternativa correcta.</span>${p.a.map((_, k) => `<div class="alt"><input type="radio" name="ok" data-ok="${Q}" value="${k}" ${p.ok === k ? 'checked' : ''} aria-label="La correcta es ${LT[k]}"><b>${LT[k]}</b><div style="flex:1">${R(`${Q}.a.${k}`, '', 'Alternativa ' + LT[k], '', 0)}</div></div>`).join('')}${imagen(Q)}<div class="row">${B('abre', 'Pasar a pregunta abierta', `data-k="${j}"`)}</div></div>` : ''}</div>`; }).join('') + `<div class="row">${B('addq', '+ Pregunta', '', 'pri')}${B('pegar', 'Pegar varias desde Word')}</div>`;
  if (t === 'vf') h += S(P + '.just', 'Espacio para corregir', [[0, 'Sin línea'], [1, 'Una línea'], [2, 'Dos líneas']]) + it.rows.map((r, k) => `<div class="li"><b>${k + 1}</b><div style="flex:1">${R(`${P}.rows.${k}.q`, '', 'Sentencia', '', 0)}</div><span class="vf">${['V', 'F'].map(v => B('vf', v, `data-k="${k}" data-v="${v}" aria-pressed="${r.ok === v}" aria-label="${v === 'V' ? 'Verdadera' : 'Falsa'}"`, r.ok === v ? 'on' : '')).join('')}</span>${mueve(P + '.rows', k, n, 'sentencia')}${quita(P + '.rows', k, 'sentencia', one)}</div>${r.ok === 'F' ? `<div class="li"><b></b><div style="flex:1">${R(`${P}.rows.${k}.crit`, '', 'Por qué es falsa (opcional, solo aparece en tu pauta)', '', 0)}</div></div>` : ''}`).join('') + `<div class="row">${B('addr', '+ Sentencia', '', 'pri')}</div>`;
  if (t === 'com') h += R(P + '.body', 'Oraciones o párrafo', 'La sílaba [tónica] es la que suena con más fuerza.', 'tall') + `<div class="row">${blanco}${K(P + '.caja', 'Mostrar las palabras en un recuadro')}</div><p class="s" style="margin:0">${PISTA}</p>`;
  if (t === 'par') h += `<div class="s">Escribe cada concepto junto a su definición correcta. La app las desordena y arma la pauta.</div>` + it.rows.map((r, k) => `<div class="li"><b>${k + 1}</b><div style="flex:1">${R(`${P}.rows.${k}.c`, '', 'Concepto', '', 0)}</div><div style="flex:2">${R(`${P}.rows.${k}.d`, '', 'Su definición', '', 0)}</div>${quita(P + '.rows', k, 'pareja', one)}</div>`).join('') + it.ext.map((r, k) => `<div class="li"><b></b><span class="s" style="flex:1">Distractor</span><div style="flex:2">${R(`${P}.ext.${k}.d`, '', 'Definición que sobra', '', 0)}</div>${quita(P + '.ext', k, 'distractor')}</div>`).join('') + `<div class="row">${B('addr', '+ Pareja', n + it.ext.length > 9 ? 'disabled' : '', 'pri')}${B('addx', '+ Distractor', n + it.ext.length > 9 ? 'disabled' : '')}${B('mix', 'Mezclar de nuevo')}</div>`;
  if (t === 'sec') h += `<div class="s">Escribe los hechos en el orden correcto. La app los desordena y arma la pauta.</div>` + it.rows.map((r, k) => `<div class="li"><b>${k + 1}</b><div style="flex:1">${R(`${P}.rows.${k}.t`, '', `Hecho ${k + 1} en el orden correcto`, '', 0)}</div>${mueve(P + '.rows', k, n, 'hecho')}${quita(P + '.rows', k, 'hecho', n < 3)}</div>`).join('') + `<div class="row">${B('addr', '+ Hecho', n > 8 ? 'disabled' : '', 'pri')}${B('mix', 'Mezclar de nuevo')}</div>`;
  if (t === 'aut') h += `<div class="g3">${it.lv.map((_, k) => I(`${P}.lv.${k}`, `Columna ${k + 1}`)).join('')}</div>` + it.rows.map((r, k) => `<div class="li"><b>${k + 1}</b><div style="flex:1">${R(`${P}.rows.${k}.q`, '', 'Reconozco los tipos de narrador', '', 0)}</div>${mueve(P + '.rows', k, n, 'fila')}${quita(P + '.rows', k, 'fila', one)}</div>`).join('') + `<div class="row">${B('addr', '+ Fila', '', 'pri')}</div>`;
  return h + lugar(it, i);
}
/* ---------- vista previa ---------- */
function ver() {
  clearTimeout(tm); if (modoP()) return verP(); const y = sc.scrollTop, x = sc.scrollLeft, w = avisosG(ev), pau = vista === 'pauta', host = $('#host');
  $('#hojaP').textContent = `@page{size:8.5in ${ev.paper === 'oficio' ? 13 : 11}in;margin:0}`;
  const ps = paginar(pau ? { ...ev, easy: false } : ev, piezasG(ev, pau), host);
  for (const p of ps) { const b = p.firstElementChild, u = b.lastElementChild; if (u && u.getBoundingClientRect().bottom > b.getBoundingClientRect().bottom + 2) w.unshift({ m: `Página ${ps.indexOf(p) + 1}: ${u.matches('.lado') ? 'dos piezas lado a lado no caben en la hoja y se cortan. Sepáralas.' : 'hay una pieza más alta que la hoja y se corta. Divídela en dos.'}`, p: u.dataset.go || u.querySelector('[data-go]')?.dataset.go || '' }); }
  pages.replaceChildren(...ps); sc.scrollTop = y; sc.scrollLeft = x; ajustar(); $('#tot').textContent = pl(ps.length, 'página');
  const al = $('#al'), ab = al.querySelector('details')?.open; al.hidden = !w.length; al.innerHTML = w.length ? `<details ${ab ? 'open' : ''}><summary><b>${w.length === 1 ? 'Falta 1 detalle' : `Faltan ${w.length} detalles`} antes de imprimir</b></summary>${w.map(z => `<button data-ir="${z.p}">${esc(z.m)}</button>`).join('')}</details>` : '';
  for (const b of document.querySelectorAll('[role=tab]')) b.setAttribute('aria-selected', b.dataset.v === vista); marcar();
}
/* ---------- banco: un texto con las preguntas que se elijan ---------- */
const buscar = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function bancoLista() {
  const l = bk.l.filter(x => buscar([x.code, x.title, x.type, x.level].join(' ')).includes(buscar(bk.f)));
  $('#dbC').innerHTML = !bk.l.length ? '<p>Tu banco está vacío. Agrega textos en Ensayos, en el apartado «Banco de textos».</p>' : l.length ? `<ul class="bl">${l.map(x => `<li><button data-a="bkT" data-id="${esc(x.id)}"><b>${esc(x.title)}</b><span class="s">${esc([x.type, x.level, pl(x.qs.length + (x.ds?.length || 0), 'pregunta')].filter(Boolean).join(' · '))}</span></button></li>`).join('')}</ul>` : '<p>No hay textos con ese nombre.</p>';
}
function bancoTexto() {
  const x = bk.t, u = bk.u, fila = (q, id, alt) => `<li><div><b>${esc(plain(q.q))}</b><span class="s">${esc(q.sk || '')}${alt ? ` · Clave: ${LT[q.ok]}) ${esc(plain(q.a[q.ok]))}` : ' · De desarrollo'}</span></div><select data-bq="${esc(id)}" aria-label="Usar esta pregunta"><option value="">No usar</option>${alt ? `<option value="alt" ${u[id] === 'alt' ? 'selected' : ''}>Con alternativas</option>` : ''}<option value="pre" ${u[id] === 'pre' ? 'selected' : ''}>Abierta</option></select></li>`;
  $('#dbC').innerHTML = `<p><b>${esc(x.title)}</b> <span class="s">${esc([x.src, x.type, x.level].filter(Boolean).join(' · '))}</span></p>${x.qs.length || x.ds?.length ? `<div class="row">${x.qs.length ? B('bkAll', 'Todas con alternativas', 'data-v="alt"') : ''}${B('bkAll', 'Todas abiertas', 'data-v="pre"')}${B('bkAll', 'Ninguna', 'data-v=""')}</div><ul class="bl bq">${x.qs.map((q, i) => fila(q, 'q' + i, 1)).join('')}${(x.ds || []).map((q, i) => fila(q, 'd' + i)).join('')}</ul><p class="s" style="margin:0">Al pasarla a abierta se quitan las alternativas y la clave queda como respuesta esperada. Revisa que la pregunta se entienda sin ellas.</p>` : ''}`;
}
const pintaB = () => { $('#dbF').hidden = !!bk.t || !bk.l.length; $('#dbOk').hidden = $('#dbV').hidden = !bk.t; bk.t ? bancoTexto() : bancoLista(); };
const abierta = (q, esp) => { const cl = q.a ? plain(q.a[q.ok] || '') : ''; return { ...nuevo.pre(), q: q.q, sk: q.sk || '', esp: esp || (q.sk === 'Evaluar' ? 5 : q.sk === 'Interpretar' ? 3 : 2), crit: [cl, q.a ? q.ju : q.crit].filter(x => plain(x)).join('\n') }; };
function pegaTabla(e) { // una tabla copiada de Word o Excel llena las casillas desde la elegida
  const c = e.target.closest('.gt .rt'); if (!c) return; const T = new DOMParser().parseFromString(e.clipboardData.getData('text/html') || '', 'text/html').querySelector('table'), tx = e.clipboardData.getData('text/plain').replace(/\r/g, '').replace(/\n$/, '');
  const g = T ? [...T.rows].map(r => [...r.cells].map(x => leer(x, true).replace(/\n/g, ' '))) : /\t/.test(tx) ? tx.split('\n').map(l => l.split('\t').map(x => x.trim())) : null; if (!g || g.length < 2 && g[0]?.length < 2) return;
  e.preventDefault(); e.stopPropagation(); const m = c.dataset.p.match(/^(.+\.tb)\.(?:h|rows\.(\d+)\.c)\.(\d+)$/), P = m[1], f0 = m[2] == null ? -1 : +m[2], c0 = +m[3];
  cambiar(() => {
    const t = get(P), n = Math.min(6, Math.max(t.h.length, c0 + Math.max(...g.map(r => r.length)))); while (t.h.length < n) { t.h.push(''); t.rows.forEach(r => r.c.push('')); }
    g.forEach((r, i) => { const f = f0 + i; if (f > 29) return; while (f >= t.rows.length) t.rows.push({ id: uid(), c: t.h.map(() => '') }); r.forEach((x, j) => { if (c0 + j < n) (f < 0 ? t.h : t.rows[f].c)[c0 + j] = x; }); });
  }); toast('Tabla pegada', true);
}
ed.addEventListener('paste', pegaTabla, true);
/* ---------- mover piezas: con flechas, lado a lado y arrastrando en la hoja ---------- */
function reordenar(fn, m) { const id = ev.items[open.i]?.id; cambiar(() => { fn(ev.items); const k = ev.items.findIndex(x => x.id === id); if (k >= 0) open.i = k; }); if (m) toast(m, true); }
function moverU(d, s) { const us = unidades(ev), a = us.findIndex(u => u.includes(+d.k)), b = a + s; if (!us[b]) return; reordenar(() => { [us[a], us[b]] = [us[b], us[a]]; ev.items = us.flat().map(i => ev.items[i]); }); }
const suelta = it => { delete it.jt; delete it.an; };
function alLado(it, con, lado) { reordenar(l => { suelta(it); l.splice(l.indexOf(it), 1); l.splice(l.indexOf(con) + (lado === 'd' ? 1 : 0), 0, it); it.jt = con.jt = uid(); (lado === 'd' ? con : it).an = 50; }, 'Quedaron lado a lado'); }
function girar(u) { reordenar(l => { const [a, b] = u; l[b].an = 100 - l[a].an; delete l[a].an; [l[a], l[b]] = [l[b], l[a]]; }); }
/* Dónde caería la pieza «si» si se suelta en (x, y) */
function destino(si, x, y) {
  const s = sc.getBoundingClientRect(); if (x < s.left || x > s.right || y < s.top - 40) return null;
  const bl = [...pages.querySelectorAll('.b>[data-i]')].map(e => ({ e, r: e.getBoundingClientRect(), i: +e.dataset.i })); if (!bl.length) return null;
  const dy = r => y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0, b = bl.reduce((m, z) => dy(z.r) < dy(m.r) ? z : m), u = unidad(b.i), it = ev.items[si], f = (x - b.r.left) / b.r.width, dentro = !dy(b.r);
  if (u.length === 1 && u[0] === si) return null; const con = ev.items[u[0]];
  if (u[1] && u.includes(si) && dentro) { const k = u[f * 100 < con.an ? 0 : 1]; return k === si ? null : { t: 'gira', u, r: ladoR(b.r, k === u[0]), m: 'Cambiar de lado' }; }
  if (!u[1] && dentro && !ev.easy && puedeL(it) && puedeL(con) && (f < .22 || f > .78)) return { t: 'lado', con, l: f < .22 ? 'i' : 'd', r: ladoR(b.r, f < .22), m: `Al lado de «${corto(con)}»` };
  const mios = bl.filter(z => u.includes(z.i)), alto = mios.reduce((a, z) => a + z.r.height, 0); let h = 0; for (const z of mios) { if (z === b) { h += Math.max(0, Math.min(z.r.height, y - z.r.top)); break; } h += z.r.height; }
  const antes = h < alto / 2, p = antes ? u[0] : u.at(-1) + 1; if (unidad(si).length === 1 && (p === si || p === si + 1)) return null;
  const q = (antes ? mios[0] : mios.at(-1)).r; return { t: 'pos', p, r: { left: q.left, top: (antes ? q.top : q.bottom) - 2, width: q.width, height: 4 }, m: `${antes ? 'Antes' : 'Después'} de «${corto(ev.items[antes ? u[0] : u.at(-1)])}»` };
}
const ladoR = (r, izq) => ({ left: izq ? r.left - 3 : r.right - 3, top: r.top, width: 6, height: r.height });
let ar = null, noClic = false; const lin = nodo('<div id="lin" hidden></div>'), fan = nodo('<div id="fan" hidden></div>'); document.body.append(lin, fan);
function dibuja() {
  if (!ar?.on) return; const s = sc.getBoundingClientRect(), v = ar.y < s.top + 60 ? ar.y - s.top - 60 : ar.y > s.bottom - 60 ? ar.y - s.bottom + 60 : 0; if (v && ar.x > s.left) sc.scrollTop += v / 4;
  const d = ar.d = destino(ar.i, ar.x, ar.y); lin.hidden = !d; if (d) for (const k in d.r) lin.style[k] = d.r[k] + 'px';
  fan.innerHTML = `<b>${esc(corto(ev.items[ar.i]))}</b><span>${esc(d ? d.m : 'Queda donde está')}</span>`; fan.hidden = false; fan.style.left = Math.min(ar.x + 14, innerWidth - 290) + 'px'; fan.style.top = Math.min(ar.y + 16, innerHeight - 64) + 'px'; ar.f = requestAnimationFrame(dibuja);
}
function finArrastre() { if (ar?.on) { cancelAnimationFrame(ar.f); pages.querySelectorAll('.lleva').forEach(e => e.classList.remove('lleva')); document.body.classList.remove('arr'); lin.hidden = fan.hidden = true; } ar = null; }
sc.addEventListener('pointerdown', e => { noClic = false; const b = e.button === 0 && e.pointerType !== 'touch' && vista === 'prueba' && innerWidth > 860 && e.target.closest('#pages [data-i]'); if (b) ar = { i: +b.dataset.i, x0: e.clientX, y0: e.clientY }; });
addEventListener('pointermove', e => {
  if (!ar) return; if (!e.buttons) return finArrastre(); ar.x = e.clientX; ar.y = e.clientY; if (ar.on || Math.hypot(ar.x - ar.x0, ar.y - ar.y0) < 7) return;
  if (tm) ver(); ar.on = noClic = true; document.body.classList.add('arr'); getSelection().removeAllRanges(); pages.querySelectorAll(`[data-i="${ar.i}"]:not(.lado)`).forEach(z => z.classList.add('lleva')); dibuja();
});
addEventListener('pointerup', () => {
  if (!ar?.on) { ar = null; return; } const { d, i } = ar, it = ev.items[i]; finArrastre(); setTimeout(() => noClic = false); if (!d) return; foco = '';
  if (d.t === 'gira') return girar(d.u); if (d.t === 'lado') return alLado(it, d.con, d.l);
  reordenar(l => { let r = l[d.p]; if (r === it) r = l[d.p + 1]; suelta(it); l.splice(l.indexOf(it), 1); l.splice(r ? l.indexOf(r) : l.length, 0, it); }, `«${corto(it)}» cambió de lugar`);
});
addEventListener('pointercancel', finArrastre); addEventListener('keydown', e => { if (e.key === 'Escape' && ar?.on) { e.preventDefault(); finArrastre(); } }); sc.addEventListener('dragstart', e => e.preventDefault());
document.addEventListener('click', e => { if (noClic) { noClic = false; e.stopPropagation(); e.preventDefault(); } }, true);
const flecha = { up: act.up, down: act.down };
Object.assign(act, {
  up: d => d.l === 'items' ? moverU(d, -1) : flecha.up(d), down: d => d.l === 'items' ? moverU(d, 1) : flecha.down(d),
  junta: d => { const k = +d.k; alLado(ev.items[open.i], ev.items[k], k < open.i ? 'd' : 'i'); }, gira: () => girar(unidad(open.i)), sepa: () => reordenar(() => unidad(open.i).map(i => ev.items[i]).forEach(suelta), 'Separadas'),
  add: d => { const k = tras(), x = { exp: 'body', rec: 'body', tab: 'tb.h.0', img: 'pie', txt: 'parts.0.title', com: 'body', esp: 'title', alt: 'parts.0.q', par: 'rows.0.c', sec: 'rows.0.t' }[d.t] || 'rows.0.q'; cambiar(() => { ev.items.splice(k, 0, nuevo.pieza(d.t)); open = { i: k, p: 0 }; }, `items.${k}.${x}`); foco = `items.${k}.title`; marcar(); },
  tf: d => { const t = get(d.l); cambiar(() => t.rows.push({ id: uid(), c: t.h.map(() => '') }), `${d.l}.rows.${t.rows.length}.c.0`); },
  tc: d => { const t = get(d.l); cambiar(() => { t.h.push(''); t.rows.forEach(r => r.c.push('')); }, `${d.l}.h.${t.h.length}`); },
  tcx: d => { cambiar(() => { const t = get(d.l); t.h.splice(+d.k, 1); t.rows.forEach(r => r.c.splice(+d.k, 1)); }); toast('Columna eliminada', true); },
  contb: () => cambiar(() => { ev.items[open.i].tb = nuevo.tb(['', '', '']); }, `items.${open.i}.tb.h.0`), notb: () => { cambiar(() => { delete ev.items[open.i].tb; }); toast('Tabla eliminada', true); },
  hu: () => {
    const s = getSelection(), e = s.anchorNode?.parentElement?.closest('.rt') || (s.anchorNode?.matches?.('.rt') ? s.anchorNode : null), x = String(s); if (!e || !main.contains(e) || !x.trim()) return toast('Primero selecciona la palabra que quieres dejar en blanco.');
    if (/[\[\]\n]/.test(x)) return toast('Elige palabras de una sola línea y sin corchetes.'); const [, a, b, c] = x.match(/^(\s*)(.*?)(\s*)$/); document.execCommand('insertText', false, `${a}[${b}]${c}`);
  },
  abre: d => {
    const i = open.i, it = ev.items[i], q = it.parts[+d.k]; cambiar(() => {
      it.parts.splice(+d.k, 1); let j = i + 1; if (ev.items[j]?.type !== 'pre') ev.items.splice(j, 0, nuevo.pieza('pre', { rows: [] })); const r = ev.items[j].rows; if (r.length === 1 && !plain(r[0].q)) r.pop(); r.push(abierta(q)); if (!it.parts.length) { ev.items.splice(i, 1); open = { i, p: null }; } else open.p = null;
    }); toast(q.img ? 'Pasada a pregunta abierta, sin su imagen' : 'Pasada a pregunta abierta. Revisa que se entienda sin alternativas.', true);
  },
  banco: () => { bk = { l: app.banco(), f: '', t: null, u: {} }; $('#dbF').value = ''; pintaB(); $('#db').showModal(); },
  bkT: d => { bk.t = bk.l.find(x => x.id === d.id); bk.u = {}; pintaB(); $('#db').scrollTop = 0; }, bkV: () => { bk.t = null; pintaB(); }, bkX: () => $('#db').close(),
  bkAll: d => { bk.t.qs.forEach((_, i) => { bk.u['q' + i] = d.v; }); bk.t.ds?.forEach((_, i) => { bk.u['d' + i] = d.v && 'pre'; }); bancoTexto(); },
  bkOk: () => {
    const x = clone(bk.t), al = x.qs.filter((_, i) => bk.u['q' + i] === 'alt'), pr = [...x.qs.filter((_, i) => bk.u['q' + i] === 'pre').map(q => abierta(q)), ...(x.ds || []).filter((_, i) => bk.u['d' + i] === 'pre').map(q => abierta(q, q.esp))].sort((a, b) => HAB.indexOf(a.sk) - HAB.indexOf(b.sk));
    const libre = f => ev.items.findIndex(f), nt = { ...nuevo.txt(), title: x.title, src: x.src || '', body: x.body || '', cols: x.verse ? 1 : 2, verse: !!x.verse, num: false, ...(x.img ? { img: x.img, iw: x.iw || 'L' } : {}) }; $('#db').close();
    cambiar(() => {
      const act_ = ev.items[open.i], vac_ = it => it.type === 'txt' && !it.parts.some(p => plain(p.body) || p.img); let k = act_ && vac_(act_) ? open.i : libre(vac_);
      if (k >= 0) ev.items[k].parts = [nt]; else { k = tras(); ev.items.splice(k, 0, nuevo.pieza('txt', { parts: [nt] })); }
      if (!plain(ev.title)) ev.title = x.title; open = { i: k, p: null }; let j = k + 1;
      if (al.length) ev.items.splice(j++, 0, nuevo.pieza('alt', { opt: Math.max(...al.map(q => q.a.length)), parts: al.map(q => ({ k: 'q', id: uid(), q: q.q, a: [...q.a, '', '', ''].slice(0, Math.max(...al.map(z => z.a.length))), ok: q.ok })) }));
      if (pr.length) { const v = ev.items.findIndex((it, z) => z > k && it.type === 'pre' && it.rows.some(r => r.sk) && it.rows.every(r => !plain(r.q))); if (v >= 0) ev.items[v].rows = pr; else ev.items.splice(j, 0, nuevo.pieza('pre', { title: 'Comprende', rows: pr })); }
    }); toast(`Texto agregado${al.length + pr.length ? ` con ${pl(al.length + pr.length, 'pregunta')}` : ''}`, true);
  },
  ejemplo: () => { cambiar(() => { const e = ejemploG(ev.mo); ev = { ...ev, ...e, cole: ev.cole, prof: ev.prof, logo: ev.logo, paper: ev.paper }; open = { i: -2, p: null }; }); toast('Ejemplo cargado', true); },
  word: async () => { flush(); const pau = vista === 'pauta'; app.archivo(`${pau ? 'Pauta ' : ''}${plain(ev.title) || 'Guía'}.docx`, await wordGuia(pau ? { ...ev, easy: false } : ev, pau)); },
  print: () => { flush(); print(); }
});
main.addEventListener('mousedown', e => { if (e.target.closest('[data-hu]')) e.preventDefault(); });
main.addEventListener('change', e => { if (e.target.id !== 'deC') return; const c = D.cursos.find(x => x.id === e.target.value); if (c) cambiar(() => { ev.cole = c.cole || ev.cole; ev.logo = c.logo || ev.logo; }); });
$('#dbF').addEventListener('input', e => { bk.f = e.target.value; bancoLista(); }); $('#dbC').addEventListener('change', e => { if (e.target.dataset.bq) bk.u[e.target.dataset.bq] = e.target.value; });
/* ================= Pestaña Presentación ================= */
let abP = ''; // bloque abierto en el panel
function modoP() { // al entrar o salir de la pestaña cambia también el panel izquierdo
  const on = vista === 'pres', b = document.body.classList; if (on && !ev.pr) ev.pr = nuevo.pres(); if (b.contains('pres') !== on) { b.toggle('pres', on); if (on) abP ||= 'x' + (ev.pr.ex[0]?.id || ''); pintar(); ed.scrollTop = 0; } return on;
}
const QUE = { ini: 'Portada', obj: 'Objetivo' };
function panelP() {
  const pr = ev.pr, l = orden(ev), cta = {}; for (const d of laminas(ev)) cta[d.b] = (cta[d.b] || 0) + 1; const nd = k => `<span class="s">${cta[k] ? pl(cta[k], 'diapositiva') : 'Sin diapositivas'}</span>`;
  return `<section class="add" style="margin-bottom:12px"><div class="g2">${S('pr.tema', 'Colores', Object.entries(TEMAS).map(([k, t]) => [k, t.n]))}${S('pr.resp', 'Respuestas', [['clic', 'Aparecen con un clic'], ['notas', 'Solo en las notas del PPT']])}</div><div class="row" style="margin-top:8px">${K('pr.ir', 'Mostrar las ideas de a una')}</div></section>
<p class="s" style="margin:0 0 8px">Marca lo que quieres proyectar. Los textos se cambian en la pestaña Guía.</p>`
    + l.map((b, i) => {
      if (b.e) { const e = b.e, on = abP === b.k; return `<section class="card ex ${on ? 'on' : ''}"><div class="hd">${B('pAb', `<b>${esc(plain(e.title) || plain(e.q).slice(0, 40) || 'Diapositiva propia')}</b>${nd(b.k)}`, `data-k="${b.k}" aria-expanded="${on}"`)}${B('pMv', '↑', `data-id="${e.id}" data-s="-1" aria-label="Subir diapositiva" title="Subir" ${i > 1 ? '' : 'disabled'}`, 'ic')}${B('pMv', '↓', `data-id="${e.id}" data-s="1" aria-label="Bajar diapositiva" title="Bajar" ${i < l.length - 1 ? '' : 'disabled'}`, 'ic')}${B('pRm', '✕', `data-id="${e.id}" aria-label="Eliminar diapositiva" title="Eliminar"`, 'ic')}</div>${on ? `<div class="bd1">${propiaEd(e, b.j)}</div>` : ''}</section>`; }
      const v = b.k === 'ini' || (b.it ? seVe(pr, b.it) : pr.v.obj !== false), n = b.it ? esc(plain(b.it.title) || plain(b.it.bt) || PZ[b.it.type].name) : QUE[b.k];
      return `<div class="pz ${v ? '' : 'off'} ${abP === b.k ? 'act' : ''}" data-b="${b.k}"><label class="ck">${b.k === 'ini' ? '<input type="checkbox" checked disabled>' : `<input type="checkbox" data-ver="${b.k}" ${v ? 'checked' : ''}>`}<b>${n}</b></label>${v ? nd(b.k) : `<span class="s">${b.it ? PZ[b.it.type].name : 'No se proyecta'}</span>`}</div>`;
    }).join('') + `<div class="row" style="margin-top:12px">${B('pAdd', '+ Agregar diapositiva', '', 'pri')}</div><p class="s">Quedará después de lo último que elegiste. Sirve para una motivación, una imagen, un video o una pregunta que no va en la guía.</p>`;
}
function propiaEd(e, j) {
  const P = `pr.ex.${j}`, v = enlace(e.url), f = VIDS.get(e.id), est = e.url ? v ? v.id ? 'Se verá dentro de la presentación. En el PPT se abrirá en el navegador.' : 'No es de YouTube: se abrirá en otra pestaña del navegador.' : 'Ese enlace no parece correcto. Cópialo completo desde el navegador.' : e.vn ? f ? `Listo: «${esc(e.vn)}», ${num(Math.round(f.f.size / 1e5) / 10)} MB. No se guarda en la app: la próxima vez tendrás que elegirlo de nuevo.` : `Elige de nuevo «${esc(e.vn)}»: los videos no se guardan en la app.` : '';
  return `${I(P + '.title', 'Título')}${R(P + '.q', 'Pregunta o frase', 'Opcional. ¿Qué crees que pasó aquí?')}
<div class="row"><label class="btn" tabindex="0">${e.img ? 'Cambiar imagen' : 'Agregar imagen'}<input type="file" accept="image/*" data-img="${P}" hidden></label>${e.img ? B('noimg', 'Quitar imagen', `data-l="${P}"`, 'lnk') : ''}</div>
${e.img && plain(e.q) ? `<div class="g2">${S(P + '.modo', 'Cómo se ve la imagen', [['auto', 'Automático'], ['llena', 'Pantalla completa'], ['lado', 'Al lado de la pregunta']])}${S(P + '.pos', 'En pantalla completa, la pregunta va', [['b', 'Abajo'], ['a', 'Arriba']])}</div>` : ''}
${I(P + '.url', 'Video: pega el enlace de YouTube', 'placeholder="https://www.youtube.com/watch?v=…" inputmode="url"')}
<div class="row"><span class="s">o</span><label class="btn" tabindex="0">${e.vn && !e.url ? 'Cambiar archivo de video' : 'Elegir un archivo de video'}<input type="file" accept="video/mp4,.mp4,.m4v" data-vid="${e.id}" hidden></label>${e.vn || e.url ? B('pNv', 'Quitar video', `data-id="${e.id}"`, 'lnk') : ''}</div><p class="s vivo" style="margin:0" role="status">${est}</p>`;
}
/* Vista previa: todas las diapositivas, con las respuestas a la vista */
function verP() {
  const y = sc.scrollTop, falta = idsImg(ev).some(i => !DIM[i] && verImg(i)); if (falta) return void medir(ev).then(() => vista === 'pres' && verP()); const ls = laminas(ev); $('#hojaP').textContent = '@page{size:13.333in 7.5in;margin:0}';
  pages.replaceChildren(...ls.map((d, i) => { const n = nodo(`<div class="mini" data-b="${d.b}" data-n="${i}"><div class="r"><b>${i + 1}</b>${d.np ? `<span>${pl(d.np, 'clic')}</span>` : ''}${d.nt ? '<span>Con notas</span>' : ''}<button data-a="pDesde" data-n="${i}">Proyectar desde aquí</button></div><div class="mk"></div></div>`); n.lastElementChild.append(dibujaL(d, i, ev.pr.tema)); return n; }));
  $('#al').hidden = true; sc.scrollTop = y; ajustar(); $('#tot').textContent = pl(ls.length, 'diapositiva'); for (const b of document.querySelectorAll('[role=tab]')) b.setAttribute('aria-selected', b.dataset.v === vista); marcaP();
}
const marcaP = sube => { const l = [...pages.querySelectorAll('.mini')]; l.forEach(e => e.classList.toggle('act', e.dataset.b === abP)); if (sube) l.find(e => e.dataset.b === abP)?.scrollIntoView({ block: 'nearest' }); };
function alBloque(b, i) { abP = b; pintar(); marcaP(); pages.querySelectorAll('.mini')[i]?.scrollIntoView({ block: 'center' }); }
async function traeVideo(id, f) { // solo se comprueba que el navegador lo lea y se saca una imagen para la portada
  if (!/\.(mp4|m4v)$/i.test(f.name) && f.type !== 'video/mp4') return toast('Usa un video MP4: es el formato que PowerPoint también reproduce.'); if (f.size > 2e8) return toast('Ese video pesa más de 200 MB. Usa uno más corto o un enlace.');
  const url = URL.createObjectURL(f), v = document.createElement('video'), en = (n, t = 8000) => new Promise((r, x) => { v.addEventListener(n, r, { once: true }); v.addEventListener('error', x, { once: true }); setTimeout(x, t); });
  try {
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url; await en('loadeddata'); if (!v.videoWidth) throw 0; const s = en('seeked'); v.currentTime = Math.min(1, (v.duration || 2) / 3); await s;
    const c = document.createElement('canvas'), k = Math.min(1, 1280 / v.videoWidth); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    const a = VIDS.get(id); if (a) URL.revokeObjectURL(a.url); VIDS.set(id, { f, url, w: v.videoWidth, h: v.videoHeight, po: c.toDataURL('image/jpeg', .85) }); cambiar(() => { const e = ev.pr.ex.find(e => e.id === id); if (e) { e.vn = f.name; e.url = ''; } });
  } catch { URL.revokeObjectURL(url); toast('No se pudo leer ese video. Prueba con otro MP4 o con un enlace.'); }
}
const faltaV = () => ev.pr.ex.filter(e => e.vn && !e.url && !VIDS.has(e.id));
Object.assign(act, {
  pAb: d => { abP = abP === d.k ? '' : d.k; pintar(); marcaP(true); },
  pMv: d => cambiar(() => moverLam(ev, d.id, +d.s)), pRm: d => { cambiar(() => { ev.pr.ex = ev.pr.ex.filter(e => e.id !== d.id); }); toast('Diapositiva eliminada', true); },
  pAdd: () => { const l = orden(ev), i = l.findIndex(b => b.k === abP), a = i < 0 ? l.at(-1) : l[i], e = nuevo.lam(a.e ? 'ini' : a.k); if (a.e) { let u = 'ini'; for (const b of l) { if (b === a) break; if (!b.e) u = b.k; } e.tras = u; } cambiar(() => { const k = a.e ? ev.pr.ex.findIndex(x => x.id === a.e.id) + 1 : ev.pr.ex.findIndex(x => x.tras === e.tras); ev.pr.ex.splice(k < 0 ? ev.pr.ex.length : k, 0, e); abP = 'x' + e.id; }, `pr.ex.${ev.pr.ex.length}.title`); const n = main.querySelector('.card.ex.on input'); n?.focus(); },
  pNv: d => cambiar(() => { const e = ev.pr.ex.find(e => e.id === d.id); e.url = e.vn = ''; }),
  pDesde: async d => { await medir(ev); proyectar(+d.n); }, pres: async () => { flush(); await medir(ev); proyectar(0); if (faltaV().length) toast(`Falta elegir el archivo «${faltaV()[0].vn}».`); },
  ppt: async () => { flush(); await medir(ev); const f = faltaV()[0]; app.archivo(`${plain(ev.title) || 'Presentación'}.pptx`, await pptx(ev)); if (f) toast(`El PPT quedó sin el video «${f.vn}»: elígelo en su diapositiva y descarga de nuevo.`); }
});
main.addEventListener('change', e => { const t = e.target; if (t.dataset.ver) cambiar(() => { ev.pr.v[t.dataset.ver] = t.checked; abP = t.dataset.ver; }); if (t.dataset.vid && t.files[0]) traeVideo(t.dataset.vid, t.files[0]); });
main.addEventListener('click', e => { const z = e.target.closest('.pz'); if (!z || e.target.closest('label')) return; abP = z.dataset.b; marcaP(true); main.querySelectorAll('.pz').forEach(x => x.classList.toggle('act', x === z)); });
pages.addEventListener('click', e => { const m = e.target.closest('.mini'); if (!m || e.target.closest('button')) return; abP = m.dataset.b; pintar(); marcaP(); main.querySelector(`.card.ex.on,[data-b="${abP}"]`)?.scrollIntoView({ block: 'center' }); });
addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
abrir(); document.fonts.ready.then(ver); Promise.all(["11pt 'Atkinson Hyperlegible Next'", "700 11pt 'Atkinson Hyperlegible Next'", '700 11pt Lexend'].map(f => document.fonts.load(f))).then(ver);
