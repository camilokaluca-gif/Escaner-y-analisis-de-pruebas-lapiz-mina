/* ================= Libro de calificaciones =================
   n-<id>            evaluación escrita a mano {title, cont, date, sem, s, on, ac} o acumulativa {k:'a', cerr}
   n-<prueba>_<curso> cómo entra al libro una prueba de Lápiz Mina (solo si se cambió algo)
   r-<id>-<curso>|n  nota escrita a mano {n, v}: va por estudiante, igual que los resultados */
// promedio de notas con un decimal, en décimas enteras para que 3,95 suba siempre a 4,0; x: dos decimales cortados
const prom = l => { const v = l.filter(x => x != null), n = v.length, s = v.reduce((a, x) => a + Math.round(x * 10), 0); return n ? { v: Math.floor((2 * s + n) / (2 * n)) / 10, x: Math.floor(s * 10 / n) / 100 } : null; };
const leeNota = s => { s = s.trim().replace(',', '.'); if (!s) return null; const v = /^\d{2}$/.test(s) ? s / 10 : /^\d+(\.\d*)?$/.test(s) ? +s : NaN; return v >= 1 && v <= 7 ? Math.round((v + 1e-9) * 10) / 10 : NaN; };
const semDe = d => +String(d).slice(5, 7) <= 6 ? 1 : 2, SEM = ['', '1.er semestre', '2.º semestre'], lib = { s: '', y: '' };
const contT = t => t.ens ? (t.tt || []).map(x => x.title).join(', ') : String((get('e-' + t.id)?.ev || {}).obj || '').replace(/<[^>]*>/g, '').trim();
function evals(c) {
  const l = tests().filter(t => t.courses.includes(c.id)).flatMap(t => {
    const rs = results(t, c.id), id = `${t.id}_${c.id}`, m = get('n-' + id) || {}; if (!rs.length) return [];
    return [{ id, k: 't', t, title: t.title, date: t.date || today(), at: t.at || 0, cont: m.cont ?? contT(t), s: m.s ?? t.subject ?? '', sem: m.sem || semDe(t.date || today()), on: m.on ?? (!t.ens && t.nmax === 7), ac: m.ac || '',
      g: Object.fromEntries(rs.map(r => { const g = OMR.grade(t, r), p = !!(g.pend || g.noKey); return [r.n, { v: p ? null : g.nota, p }]; })) }];
  });
  for (const m of all('n-')) if (m.c === c.id && !m.t) l.push({ cont: '', s: '', ac: '', on: true, ...m, k: m.k || 'n', g: { ...get(`r-${m.id}-${c.id}`)?.res } });
  l.sort((a, b) => a.sem - b.sem || a.date.localeCompare(b.date) || a.at - b.at);
  const A = new Map(l.filter(e => e.k === 'a').map(e => [e.id, e])); A.forEach(a => { a.sub = []; a.on = !!a.cerr; });
  for (const e of l) if (e.k !== 'a' && A.has(e.ac)) A.get(e.ac).sub.push(e); else e.ac = '';
  A.forEach(a => c.students.forEach(({ n }) => { const v = a.sub.map(e => e.g[n]?.v ?? null), p = prom(v); a.g[n] = { v: p?.v ?? null, x: p?.x, falta: v.filter(x => x == null).length }; }));
  return l;
}
function libro(c) {
  const ev = evals(c), top = ev.filter(e => !e.ac), ys = [...new Set(top.map(e => e.date.slice(0, 4)))].sort().reverse(), y = ys.includes(lib.y) ? lib.y : ys[0] || today().slice(0, 4), del_ = top.filter(e => e.date.startsWith(y));
  const m = new Map(del_.filter(e => nor(e.s)).map(e => [nor(e.s), e.s.trim()])), uno = m.size === 1 ? [...m.keys()][0] : '', key = e => nor(e.s) || uno; if (del_.some(e => !key(e))) m.set('', 'Sin asignatura');
  const s = m.has(lib.s) ? lib.s : [...m.keys()][0] ?? '', cols = del_.filter(e => key(e) === s), S = [1, 2].map(k => cols.filter(e => e.sem === k));
  const fila = n => { const p = S.map(l => prom(l.filter(e => e.on).map(e => e.g[n]?.v))); return { p, a: p[0] && p[1] ? prom([p[0].v, p[1].v]) : null }; };
  return { ev, ys, y, asig: m, s, cols, S, fila, nom: m.get(s) || '' };
}
const nt = v => v == null ? '–' : nf(v), pval = p => p?.v == null ? '–' : `<b class="${p.v < 4 ? 'low' : ''}">${nf(p.v)}</b><small>${nf(p.x, 2)}</small>`;
const celular = matchMedia('(max-width:640px)'); celular.addEventListener('change', () => cur.v === 'libro' && render());
Object.assign(lib, { sem: 0, ac: '', e: '' }); // sem: 1, 2 o 3 (anual); ac: acumulativa desplegada; e: evaluación a la vista en el celular
const ultimo = { get v() { try { return localStorage.getItem('lm-libro'); } catch { return ''; } }, set v(x) { try { localStorage.setItem('lm-libro', x); } catch {} } };
const lbC = () => C(cur.id) || C(ultimo.v) || courses()[0], lbBusca = id => evals(lbC()).find(e => e.id === id);

function vCourse(c) {
  return `<div class="row sp"><h1>${h(c.name)}</h1><button data-a="renC">Editar curso y logo</button></div><p class="s">${h([c.cole, c.students.length + ' estudiantes', logoOf(c.logo) ? 'con logo' : 'sin logo propio'].filter(Boolean).join(' · '))}</p>
  ${c.students.length ? `<p><a href="#libro-${c.id}" style="color:var(--red);font-weight:600">Ver sus notas en el Libro</a></p><table><thead><tr><th class="n" style="width:48px">N°</th><th>Estudiante</th></tr></thead><tbody>${c.students.map(s => `<tr data-a="stu" data-n="${s.n}" tabindex="0"><td class="n">${s.n}</td><td>${h(s.name)}</td></tr>`).join('')}</tbody></table><p class="s" style="margin-top:8px">Toca un nombre para corregirlo o quitarlo. El número de lista se mantiene, porque une a cada estudiante con sus hojas.</p>` : ''}
  <h2>Agregar estudiantes</h2><form id="addS"><label>Uno por línea<textarea id="as_list" rows="4"></textarea></label><div class="row" style="margin-top:12px"><button class="pri">Agregar</button><button type="button" class="lnk" data-a="delC">Eliminar curso</button></div></form>`;
}
function vLibro() {
  const c = lbC(), tit = '<h1>Libro de notas</h1>'; if (!c) return `${tit}<p>Primero crea un curso con su lista de estudiantes.</p><a class="btn pri" href="#cursos">Ir a Cursos</a>`;
  ultimo.v = c.id; const b = libro(c), sel = (id, l, v, t) => `<label>${t}<select data-c="${id}">${l.map(([k, x]) => opt(k, x, v)).join('')}</select></label>`;
  if (!lib.sem) { const k = semDe(today()); lib.sem = b.S[k - 1].length || !b.S[2 - k].length ? k : 3 - k; }
  const arriba = `${tit}<div class="row lbf">${sel('lbCu', courses().map(x => [x.id, x.name]), c.id, 'Curso')}${b.asig.size > 1 ? sel('lbS', [...b.asig], b.s, 'Asignatura') : ''}${b.ys.length > 1 ? sel('lbY', b.ys.map(y => [y, y]), b.y, 'Año') : ''}</div>`;
  if (!c.students.length) return `${arriba}<p style="margin-top:18px">Este curso aún no tiene estudiantes.</p><a class="btn pri" href="#c-${c.id}">Agregar estudiantes</a>`;
  const k = lib.sem, l = b.S[k - 1] || [], barra = `<div class="row sp lbb"><div class="seg" role="group" aria-label="Período">${['1.er semestre', '2.º semestre', 'Anual'].map((x, i) => `<button data-a="lbSem" data-v="${i + 1}" aria-pressed="${k === i + 1}">${x}</button>`).join('')}</div><div class="row">${b.cols.length ? '<button data-a="lbXls">Descargar Excel</button>' : ''}${k < 3 ? '<button class="pri" data-a="lbNew">Agregar</button>' : ''}</div></div>`;
  const nom = s => `<td class="nm"><i>${s.n}</i>${h(s.name)}</td>`, tabla = (cab, fila) => `<div class="scroll lb"><table><thead><tr><th class="nm"><i>N°</i>Estudiante</th>${cab}</tr></thead><tbody>${c.students.map(s => `<tr data-n="${s.n}">${nom(s)}${fila(s.n)}</tr>`).join('')}</tbody></table></div>`;
  if (k === 3) return arriba + barra + (b.cols.length ? tabla(['1.er sem.', '2.º sem.', 'Anual'].map((x, i) => `<th class="n ${i > 1 ? 'pr' : ''}">${x}</th>`).join(''), n => { const f = b.fila(n); return [...f.p, f.a].map((p, i) => `<td class="n ${i > 1 ? 'pr' : ''}">${pval(p)}</td>`).join(''); }) + '<p class="s lbp">El promedio anual sale de los dos semestres ya aproximados. Aparece cuando hay notas en ambos.</p>' : '<p class="lbv">Todavía no hay notas este año.</p>');
  if (!l.length) return `${arriba}${barra}<div class="lbv"><p><b>Aún no hay notas en el ${SEM[k]}.</b></p><p>Toca «Agregar» para crear la primera evaluación. Las pruebas de Lápiz Mina aparecen solas cuando corriges la primera hoja.</p></div>`;
  // en el celular se ve una evaluación a la vez; en el computador, todas, con la acumulativa desplegada al lado
  const plano = l.flatMap(e => [e, ...(e.sub || [])]), cel = celular.matches, uno = cel ? plano.find(e => e.id === lib.e) || l.at(-1) : null, ab = cel ? (uno.k === 'a' ? uno : plano.find(e => e.id === uno.ac)) : l.find(e => e.id === lib.ac && e.k === 'a');
  const ver = cel ? [uno, ...(uno.ac ? [ab] : [])] : l.flatMap(e => e === ab ? [e, ...e.sub] : [e]);
  const caja = ab ? `<div class="box lba"><p><b>${h(ab.title)}</b> es una acumulativa ${ab.cerr ? '<b>cerrada</b>: su resultado cuenta como una nota.' : '<b>abierta</b>: todavía no cuenta para el promedio.'}</p><div class="row">${ab.cerr ? '<button data-a="lbAbre">Volver a abrir</button>' : `<button data-a="lbNewA">Agregar nota</button><button data-a="lbCierra">Cerrar y contar</button>`}<button class="lnk" data-a="lbEd" data-id="${ab.id}">Editar datos</button>${ab.cerr ? '' : lbOtras(b, ab)}</div></div>` : '';
  const bloq = e => e.ac && plano.find(x => x.id === e.ac)?.cerr;
  return `${arriba}${barra}${cel ? sel('lbE', plano.map(e => [e.id, `${e.ac ? '· ' : ''}${e.title}${e.k === 'a' ? ' (acumulativa)' : ''}`]), uno.id, 'Evaluación') : ''}${caja}
  <p class="s lbp">${ver.some(e => e.k === 'n' && !bloq(e)) ? `Toca una casilla y escribe la nota: 55 es 5,5. Con Enter ${cel ? 'pasas a la siguiente' : 'bajas'}. ` : ''}Toca el nombre de una evaluación para ${ver.some(e => e.k === 'a') ? 'abrirla o ' : ''}editarla.</p>
  ${tabla(ver.map(e => `<th class="n ev ${e.ac ? 'sub' : ''}"><button data-a="${e.k === 'a' ? 'lbVer' : 'lbEd'}" data-id="${h(e.id)}" ${e.k === 'a' ? `aria-expanded="${e === ab}"` : ''}>${h(e.title)}</button><small>${e.k === 'a' ? cel ? 'resultado' : e === ab ? 'ocultar notas' : `ver ${e.sub.length} ${e.sub.length === 1 ? 'nota' : 'notas'}` : fecha(e.date)}${e.k === 't' ? ' · Lápiz Mina' : ''}</small>${e.on || e.ac ? '' : '<small class="nq">no cuenta</small>'}</th>`).join('') + (cel && uno.ac ? '' : '<th class="n pr">Promedio</th>'), n => {
    const f = b.fila(n); return ver.map(e => { const g = e.g[n], v = g?.v, t = v == null ? '' : nf(v), cl = `n ${e.ac ? 'sub' : ''} ${v < 4 ? 'low' : ''} ${e.k === 't' ? 'lm' : ''}`;
      return e.k === 'a' ? `<td class="n ac" data-r="${e.id}">${pval(g)}</td>` : e.k === 't' ? `<td class="${cl}">${g?.p ? '<span class="s" title="Falta corregir una parte de la prueba">pend.</span>' : nt(v)}</td>` : bloq(e) ? `<td class="${cl}">${nt(v)}</td>` : `<td class="${cl} in"><input data-c="lbN" data-e="${e.id}" data-k="${c.id}" data-n="${n}" data-o="${t}" value="${t}" inputmode="decimal" autocomplete="off" maxlength="4" enterkeyhint="next" aria-label="${h(`${e.title}, ${c.students.find(s => s.n === n).name}`)}"></td>`; }).join('') + (cel && uno.ac ? '' : `<td class="n pr" data-r="pr">${pval(f.p[k - 1])}</td>`); })}`;
}
const lbOtras = (b, a) => { const l = b.ev.filter(e => e.k !== 'a' && !e.ac && e.date.slice(0, 4) === a.date.slice(0, 4) && (!nor(e.s) || !nor(a.s) || nor(e.s) === nor(a.s))); return l.length ? `<select data-c="lbTrae" aria-label="Incluir una nota que ya existe" style="width:auto;max-width:100%;margin:0">${opt('', 'Incluir una que ya existe…', '')}${l.map(e => opt(e.id, `${e.title} (${fecha(e.date)})`, '')).join('')}</select>` : ''; };
const lbR = () => { const x = $('.lb')?.scrollLeft || 0; render(); const e = $('.lb'); if (e) e.scrollLeft = x; };

/* ---------- agregar y editar ---------- */
function lbForm(e, nuevo) { // k = t (Lápiz Mina), n (a mano), a (acumulativa)
  const c = lbC(), b = libro(c), ac = b.ev.filter(x => x.k === 'a' && (!x.cerr || x.id === e.ac)), en = nuevo && e.ac && ac.find(x => x.id === e.ac), va = e.ac ? 'ac:' + e.ac : e.on ? 'si' : 'no';
  const conA = e.k === 'a' ? '' : `<label>Promedio<select id="lb_v" data-c="lbV">${opt('si', 'Cuenta para el promedio', va)}${opt('no', 'Se muestra, pero no cuenta', va)}${ac.map(x => opt('ac:' + x.id, `Dentro de «${x.title}» (acumulativa)`, va)).join('')}</select></label>`;
  const mas = `<div class="grid g2">${en ? `<input type="hidden" id="lb_v" value="${va}">` : conA}<label data-sem ${e.ac ? 'hidden' : ''}>Semestre<select id="lb_s">${[1, 2].map(k => opt(k, SEM[k], e.sem)).join('')}</select></label><label data-sem ${e.ac ? 'hidden' : ''}>Asignatura<input id="lb_a" maxlength="60" value="${h(e.s)}" list="lb_l"><datalist id="lb_l">${[...b.asig].filter(x => x[0]).map(x => `<option value="${h(x[1])}">`).join('')}</datalist></label></div><label style="margin-top:12px">Contenido<textarea id="lb_c" rows="2" maxlength="400" placeholder="Qué se evaluó">${h(e.cont)}</textarea></label>`;
  dlg.innerHTML = `<form id="lbF" data-id="${h(e.id)}" data-k="${e.k}" data-nuevo="${nuevo ? 1 : ''}"><h2 style="margin:0 0 12px">${en ? `Agregar nota a «${h(en.title)}»` : nuevo ? `Agregar al ${SEM[e.sem]}` : h(e.title)}</h2>
  ${nuevo && !en ? `<fieldset class="tipo"><legend class="s">¿Qué quieres agregar?</legend><label><input type="radio" name="lbk" value="n" data-c="lbK" checked><span><b>Una nota</b><small>Prueba, disertación, trabajo…</small></span></label><label><input type="radio" name="lbk" value="a" data-c="lbK"><span><b>Una acumulativa</b><small>Varias notas chicas que valen como una</small></span></label></fieldset>` : ''}
  ${e.k === 't' ? '' : `<div class="grid g2"><label>Nombre<input id="lb_t" required maxlength="60" value="${h(e.title)}"></label><label>Fecha<input id="lb_d" type="date" required value="${h(e.date)}"></label></div>`}
  ${nuevo ? `<details style="margin-top:12px"><summary>Más opciones</summary><div style="margin-top:10px">${mas}</div></details>` : `<div style="margin-top:12px">${mas}</div>`}
  <div class="row" style="margin-top:16px"><button class="pri">${nuevo ? 'Agregar' : 'Guardar'}</button><button type="button" data-a="closeD">Cancelar</button>${e.k === 't' ? `<a class="btn" href="#p-${e.t.id}-resultados">Abrir la prueba</a>` : nuevo ? '' : `<button type="button" class="lnk" data-a="${e.k === 'a' ? 'lbDelA' : 'lbDel'}" data-id="${h(e.id)}">Eliminar</button>`}</div></form>`; if (!dlg.open) dlg.showModal(); if (nuevo) $('#lb_t').focus();
}
const lbCambia = (id, x) => put('n-' + id, { ...get('n-' + id), ...x });
const lbMete = (e, x) => e.k === 't' ? put('n-' + e.id, { cont: e.cont, s: e.s, sem: e.sem, on: e.on, ac: e.ac, ...get('n-' + e.id), id: e.id, t: e.t.id, c: lbC().id, ...x }) : lbCambia(e.id, x);
const lbQuita = (id, cid) => { if (get(`r-${id}-${cid}`)) del(`r-${id}-${cid}`); del('n-' + id); };
// recalcula solo la fila escrita, para no mover la casilla en que se está escribiendo
function lbFila(n) { const c = lbC(), tr = main.querySelector(`.lb tr[data-n="${n}"]`); if (cur.v !== 'libro' || !tr) return; const b = libro(c); tr.querySelectorAll('[data-r]').forEach(x => x.innerHTML = pval(x.dataset.r === 'pr' ? b.fila(n).p[lib.sem - 1] : b.ev.find(e => e.id === x.dataset.r)?.g[n])); }
// lo que quedó a medio escribir se guarda antes de cambiar de pantalla
const lbGuarda = () => { const e = document.activeElement; if (e?.dataset?.c === 'lbN' && e.value !== e.dataset.o && !Number.isNaN(leeNota(e.value))) chg.lbN(e); };
addEventListener('pagehide', lbGuarda); document.addEventListener('visibilitychange', () => document.hidden && lbGuarda());
const lbNueva = (ac = '') => { const c = lbC(), b = libro(c), a = ac && b.ev.find(e => e.id === ac); lbForm({ id: uid(), k: 'n', title: '', date: today(), sem: a?.sem || (lib.sem < 3 ? lib.sem : semDe(today())), s: a?.s || (b.s ? b.nom : ''), on: true, ac, cont: '' }, 1); };
const lbAb = () => { const c = lbC(), l = evals(c), u = l.find(e => e.id === lib.e); return celular.matches ? u?.k === 'a' ? u : l.find(e => e.id === u?.ac) || libro(c).S[lib.sem - 1].at(-1) : l.find(e => e.id === lib.ac); };
Object.assign(act, {
  lbSem(b) { lib.sem = +b.dataset.v; lib.e = ''; render(); },
  lbVer(b) { if (celular.matches) return lbForm(lbBusca(b.dataset.id)); lib.ac = lib.ac === b.dataset.id ? '' : b.dataset.id; lbR(); main.querySelector(`.lb [data-id="${b.dataset.id}"]`)?.focus(); },
  lbEd(b) { const e = lbBusca(b.dataset.id); if (!e) return; if (e.ac && get('n-' + e.ac)?.cerr) return toast('La acumulativa está cerrada. Vuelve a abrirla para cambiar esta nota.'); lbForm(e); },
  lbNew() { lbNueva(); }, lbNewA() { lbNueva(lbAb().id); },
  async lbDel(b) { const e = lbBusca(b.dataset.id); if (!await ask(`Se eliminará «${e.title}» con sus notas. No se puede deshacer.`, 'Eliminar')) return; lbQuita(e.id, lbC().id); dlg.close(); lib.e = e.ac; lbR(); },
  async lbDelA(b) {
    const a = lbBusca(b.dataset.id), n = a.sub.length; if (!await ask(`Se eliminará la acumulativa «${a.title}».${n ? ` ${n === 1 ? 'Su nota no se borra: queda' : `Sus ${n} notas no se borran: quedan`} en el libro, sin contar para el promedio.` : ''}`, 'Eliminar')) return;
    a.sub.forEach(e => lbMete(e, { ac: '', on: false, sem: a.sem })); del('n-' + a.id); dlg.close(); lib.ac = lib.e = ''; lbR();
  },
  async lbCierra() {
    const a = lbAb(), f = lbC().students.filter(s => a.g[s.n].falta).length; if (!a.sub.length) return toast('Agrega al menos una nota antes de cerrarla.');
    if (f && !await ask(`${f === 1 ? 'A 1 estudiante le falta' : `A ${f} estudiantes les falta`} alguna nota. Se promediarán las que tienen. Si corresponde un 1,0, escríbelo antes de cerrar.`, 'Cerrar de todos modos')) return;
    lbCambia(a.id, { cerr: true }); lbR(); toast('Listo: la acumulativa ya cuenta para el promedio.');
  },
  lbAbre() { lbCambia(lbAb().id, { cerr: false }); lbR(); toast('Acumulativa abierta. No cuenta hasta que la cierres.'); },
  lbXls() { lbExcel(lbC()); }
});
Object.assign(chg, {
  lbCu(e) { lib.s = lib.y = lib.ac = lib.e = ''; lib.sem = 0; location.hash = 'libro-' + e.value; }, lbS(e) { lib.s = e.value; lib.ac = lib.e = ''; render(); }, lbY(e) { lib.y = e.value; lib.ac = lib.e = ''; render(); }, lbE(e) { lib.e = e.value; render(); },
  lbK(e) { $('#lbF').dataset.k = e.value; const p = $('#lb_v').closest('label'); p.hidden = e.value === 'a'; if (e.value === 'a') { $('#lb_v').value = 'si'; chg.lbV($('#lb_v')); } },
  lbV(e) { dlg.querySelectorAll('[data-sem]').forEach(x => x.hidden = e.value.startsWith('ac:')); },
  lbTrae(e) { if (!e.value) return; const a = lbAb(); lbMete(lbBusca(e.value), { ac: a.id }); lib.e = a.id; e.blur(); lbR(); },
  lbN(e) {
    const { e: id, k, n, o } = e.dataset, v = leeNota(e.value), mal = Number.isNaN(v); e.setAttribute('aria-invalid', mal); if (mal) return toast('Escribe una nota de 1,0 a 7,0.');
    e.value = v == null ? '' : nf(v); if (e.value === o) return; e.dataset.o = e.value; e.parentElement.classList.toggle('low', v != null && v < 4); // solo se guarda lo escrito aquí: lo demás pudo cambiar en otro equipo
    if (get('n-' + id)) { change([[`r-${id}-${k}|${n}`, v == null ? null : { n: +n, v }]]); lbFila(+n); }
  }
});
document.addEventListener('submit', e => {
  const f = e.target; if (f.id !== 'lbF') return; const { id, k, nuevo } = f.dataset, v = x => $('#lb_' + x)?.value.trim(), x = { cont: v('c'), sem: +v('s'), s: v('a') };
  if (k !== 't') { x.title = v('t') || 'Sin nombre'; x.date = v('d') || today(); lib.y = x.date.slice(0, 4); }
  if (k !== 'a') { const p = v('v'); x.ac = p.startsWith('ac:') ? p.slice(3) : ''; x.on = x.ac ? true : p === 'si'; const a = x.ac && get('n-' + x.ac); if (a) { x.sem = a.sem; x.s = a.s; lib.y = a.date.slice(0, 4); } }
  if (nuevo) put('n-' + id, { id, c: lbC().id, at: Date.now(), ...(k === 'a' ? { k, cerr: false } : {}), ...x }); else lbMete(lbBusca(id), x);
  lib.s = nor(x.s); lib.sem = x.sem; lib.e = id; if (k === 'a' || x.ac) lib.ac = x.ac || id; dlg.close(); lbR();
  const i = nuevo && main.querySelector(`[data-c=lbN][data-e="${id}"]`); if (i) { i.scrollIntoView({ block: 'nearest', inline: 'center' }); i.focus({ preventScroll: true }); }
});
document.addEventListener('keydown', e => {
  const t = e.target; if (t.dataset?.c !== 'lbN') return; if (e.key === 'Escape') { t.value = t.dataset.o; t.setAttribute('aria-invalid', false); return; }
  const d = e.key === 'Enter' ? e.shiftKey ? -1 : 1 : { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); if (t.value !== t.dataset.o) chg.lbN(t); if (t.getAttribute('aria-invalid') === 'true') return;
  const l = [...main.querySelectorAll(`[data-c=lbN][data-e="${t.dataset.e}"]`)], x = l[l.indexOf(t) + d]; if (x) x.focus(); else if (e.key === 'Enter') t.blur();
});
document.addEventListener('focusin', e => { if (e.target.dataset?.c === 'lbN') e.target.select(); });

function lbExcel(c) {
  if (!window.XLSX) return toast('El módulo de Excel aún se está cargando. Inténtalo en unos segundos.');
  const b = libro(c), wb = XLSX.utils.book_new(), us = new Set(), T_ = s => /^[=+@-]/.test(s) ? "'" + s : s;
  const hoja = (n, a, w, z) => { n = n.replace(/[\\/?*[\]:']/g, ' ').trim().slice(0, 28) || 'Hoja'; let m = n, i = 2; while (us.has(m.toLowerCase())) m = `${n} ${i++}`; us.add(m.toLowerCase()); const s = XLSX.utils.aoa_to_sheet(a.map(r => r.map(x => typeof x === 'string' ? T_(x) : x ?? ''))); if (z) for (const k in s) if (k[0] !== '!' && s[k].t === 'n' && !/^A\d/.test(k)) s[k].z = '0.0'; s['!cols'] = w.map(wch => ({ wch })); XLSX.utils.book_append_sheet(wb, s, m); };
  const dia = d => d.split('-').reverse().join('-'), dos = b.S[0].length && b.S[1].length, val = (e, n) => e.g[n]?.p ? 'Pendiente' : e.g[n]?.v ?? '', K = b.S.flatMap((l, i) => l.length ? [...l, { pr: i }] : []);
  hoja('Calificaciones', [[[c.name, b.nom, b.y].filter(Boolean).join(' · ')], ['', 'Semestre', ...K.map(e => SEM[e.sem || e.pr + 1]), ...(dos ? [''] : [])], ['', 'Fecha', ...K.map(e => e.date ? dia(e.date) : ''), ...(dos ? [''] : [])], ['', 'Promedio', ...K.map(e => e.pr != null ? '' : e.on ? 'Cuenta' : e.k === 'a' ? 'Acumulativa abierta' : 'No cuenta')], ['N°', 'Estudiante', ...K.map(e => e.title || 'Promedio semestre'), ...(dos ? ['Promedio anual'] : [])],
    ...c.students.map(s => { const f = b.fila(s.n); return [s.n, s.name, ...K.map(e => e.pr != null ? f.p[e.pr]?.v ?? '' : val(e, s.n)), ...(dos ? [f.a?.v ?? ''] : [])]; })], [5, 32, ...K.map(() => 18), 16], 1);
  const E_ = b.cols.flatMap(e => [e, ...(e.sub || [])]);
  hoja('Evaluaciones', [['Evaluación', 'Tipo', 'Fecha', 'Semestre', 'Contenido', 'Promedio'], ...E_.map(e => { const a = e.ac && b.cols.find(x => x.id === e.ac); return [e.title, e.k === 'a' ? 'Acumulativa' : e.k === 't' ? 'Lápiz Mina' : 'Ingresada a mano', dia(e.date), SEM[(a || e).sem], e.cont, a ? `Dentro de «${a.title}»` : e.on ? 'Cuenta' : e.k === 'a' ? 'Abierta: aún no cuenta' : 'No cuenta']; })], [32, 18, 12, 15, 50, 30]);
  for (const a of b.cols.filter(e => e.k === 'a')) hoja(a.title, [[`Acumulativa: ${a.title}${a.cerr ? '' : ' (abierta)'}`], ['', 'Fecha', ...a.sub.map(e => dia(e.date))], ['N°', 'Estudiante', ...a.sub.map(e => e.title), 'Resultado'], ...c.students.map(s => [s.n, s.name, ...a.sub.map(e => val(e, s.n)), a.g[s.n].v ?? ''])], [5, 32, ...a.sub.map(() => 18), 12], 1);
  save(`Calificaciones ${[c.name, b.nom, b.y].filter(Boolean).join(' ')}.xlsx`, XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
}
