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
const nt = v => v == null ? '–' : nf(v), celda = (e, n) => { const g = e.g[n]; return `<td class="n ${e.on || e.ac ? g?.v < 4 ? 'low' : '' : 'nc'}">${g?.p ? '<span class="s" title="Falta corregir una parte de la prueba">pend.</span>' : nt(g?.v)}</td>`; }, pcel = p => `<td class="n pr">${p ? `<b class="${p.v < 4 ? 'low' : ''}">${nf(p.v)}</b><small>${nf(p.x, 2)}</small>` : '–'}</td>`;
const cab = (c, e) => `<th class="ev n">${e.k === 'a' ? `<a href="#c-${c.id}-ac_${e.id}">${h(e.title)}</a>` : `<button data-a="lbEv" data-id="${h(e.id)}">${h(e.title)}</button>`}<small>${e.k === 'a' ? `Acumulativa${e.cerr ? '' : ', abierta'}` : fecha(e.date)}${!e.on && !e.ac && e.k !== 'a' ? ', no cuenta' : ''}</small></th>`;
const nomb = s => `<td class="n">${s.n}</td><td class="nm">${h(s.name)}</td>`;

function vCourse(c, tab = '') {
  if (tab.startsWith('ac_')) { const a = evals(c).find(e => e.k === 'a' && e.id === tab.slice(3)); if (a) return vAcum(c, a); }
  const est = tab === 'estudiantes' || !c.students.length;
  return `<div class="row sp"><h1>${h(c.name)}</h1><button data-a="renC">Editar curso y logo</button></div><p class="s">${h([c.cole, c.students.length + ' estudiantes', logoOf(c.logo) ? 'con logo' : 'sin logo propio'].filter(Boolean).join(' · '))}</p>
  <div class="tabs"><a href="#c-${c.id}" class="${est ? '' : 'on'}">Calificaciones</a><a href="#c-${c.id}-estudiantes" class="${est ? 'on' : ''}">Estudiantes</a></div>${est ? vLista(c) : vLibro(c)}`;
}
const vLista = c => `${c.students.length ? `<table><thead><tr><th class="n" style="width:48px">N°</th><th>Estudiante</th></tr></thead><tbody>${c.students.map(s => `<tr data-a="stu" data-n="${s.n}" tabindex="0"><td class="n">${s.n}</td><td>${h(s.name)}</td></tr>`).join('')}</tbody></table><p class="s" style="margin-top:8px">Toca un nombre para corregirlo o quitarlo. El número de lista se mantiene, porque une a cada estudiante con sus hojas.</p>` : '<p>Agrega a tus estudiantes para empezar a registrar calificaciones.</p>'}
  <h2>Agregar estudiantes</h2><form id="addS"><label>Uno por línea<textarea id="as_list" rows="4"></textarea></label><div class="row" style="margin-top:12px"><button class="pri">Agregar</button><button type="button" class="lnk" data-a="delC">Eliminar curso</button></div></form>`;
function vLibro(c) {
  const b = libro(c), dos = b.S[0].length && b.S[1].length, sel = (id, l, v, t) => `<label>${t}<select data-c="${id}" style="min-width:180px">${l.map(([k, x]) => opt(k, x, v)).join('')}</select></label>`;
  return `<div class="row" style="align-items:end">${b.asig.size > 1 ? sel('lbS', [...b.asig], b.s, 'Asignatura') : ''}${b.ys.length > 1 ? sel('lbY', b.ys.map(y => [y, y]), b.y, 'Año') : ''}<button class="pri" data-a="lbNew">Agregar calificación</button><button data-a="lbAc">Crear acumulativa</button>${b.cols.length ? '<button data-a="lbXls">Descargar Excel</button>' : ''}</div>
  ${!b.cols.length ? '<p style="margin-top:18px">Aún no hay calificaciones. Las pruebas de Lápiz Mina aparecen solas cuando corriges la primera hoja. Las demás se agregan aquí.</p>' : `<div class="scroll lb"><table><thead><tr><th colspan="2" class="nm0"></th>${b.S.map((l, i) => l.length ? `<th class="gs" colspan="${l.length + 1}">${SEM[i + 1]}</th>` : '').join('')}${dos ? '<th class="gs"></th>' : ''}</tr><tr><th class="n">N°</th><th class="nm">Estudiante</th>${b.S.map(l => l.length ? l.map(e => cab(c, e)).join('') + '<th class="n pr">Promedio</th>' : '').join('')}${dos ? '<th class="n pr">Anual</th>' : ''}</tr></thead><tbody>${c.students.map(s => { const f = b.fila(s.n); return `<tr>${nomb(s)}${b.S.map((l, i) => l.length ? l.map(e => celda(e, s.n)).join('') + pcel(f.p[i]) : '').join('')}${dos ? pcel(f.a) : ''}</tr>`; }).join('')}</tbody></table></div>
  <p class="s" style="margin-top:10px">Toca el nombre de una evaluación para abrirla. Los promedios se aproximan a un decimal; abajo, en pequeño, van con dos decimales sin aproximar.${b.cols.some(e => e.k === 't') ? ' Las notas de Lápiz Mina se corrigen en su prueba.' : ''}</p>`}`;
}
function vAcum(c, a) {
  const b = libro(c), otras = a.cerr ? [] : b.ev.filter(e => e.k !== 'a' && !e.ac && e.date.slice(0, 4) === a.date.slice(0, 4) && (!nor(e.s) || !nor(a.s) || nor(e.s) === nor(a.s)));
  return `<p><a href="#c-${c.id}" style="color:var(--red);font-weight:600">Volver a calificaciones</a></p><h1>${h(a.title)}</h1><p class="s">${h([`Acumulativa de ${c.name}`, a.s, SEM[a.sem], a.cont].filter(Boolean).join(' · '))}</p>
  <div class="box" style="margin:14px 0"><p style="margin:0 0 12px">${a.cerr ? '<b>Cerrada.</b> Su resultado cuenta como una nota en el promedio del semestre.' : '<b>Abierta.</b> Todavía no cuenta para el promedio. Ciérrala cuando estén todas sus notas.'}</p><div class="row">${a.cerr ? '<button data-a="lbAbre">Volver a abrir</button>' : `<button class="pri" data-a="lbNew">Agregar calificación</button><button data-a="lbCierra">Cerrar acumulativa</button>`}<button data-a="lbEdA">Editar datos</button><button class="lnk" data-a="lbDelA">Eliminar</button></div></div>
  ${otras.length ? `<label style="max-width:420px">Incluir una evaluación que ya está en el libro<select data-c="lbTrae">${opt('', 'Elegir…', '')}${otras.map(e => opt(e.id, `${e.title} (${fecha(e.date)})`, '')).join('')}</select></label>` : ''}
  ${a.sub.length ? `<div class="scroll lb"><table><thead><tr><th class="n">N°</th><th class="nm">Estudiante</th>${a.sub.map(e => cab(c, e)).join('')}<th class="n pr">Resultado</th></tr></thead><tbody>${c.students.map(s => { const g = a.g[s.n]; return `<tr>${nomb(s)}${a.sub.map(e => e.g[s.n]?.v == null ? '<td class="n"><span class="tag">falta</span></td>' : celda(e, s.n)).join('')}${pcel(g.v == null ? null : g)}</tr>`; }).join('')}</tbody></table></div><p class="s" style="margin-top:10px">Se promedian las notas que cada estudiante tiene. Si a una que falta le corresponde un 1,0, escríbelo.</p>` : '<p>Aún no tiene calificaciones.</p>'}`;
}

/* ---------- ventanas ---------- */
const acumDe = c => (cur.tab || '').startsWith('ac_') ? evals(c).find(e => e.id === cur.tab.slice(3)) : null;
function lbForm(e, nuevo) { // datos de una evaluación: k = t (Lápiz Mina), n (a mano), a (acumulativa)
  const c = C(cur.id), b = libro(c), ac = b.ev.filter(x => x.k === 'a' && (!x.cerr || x.id === e.ac)), va = e.ac ? 'ac:' + e.ac : e.on ? 'si' : 'no';
  dlg.innerHTML = `<form id="lbF" data-id="${h(e.id)}" data-k="${e.k}" data-nuevo="${nuevo ? 1 : ''}"><h2 style="margin:0 0 12px">${nuevo ? e.k === 'a' ? 'Crear acumulativa' : 'Agregar calificación' : h(e.title)}</h2>${e.k === 'a' && nuevo ? '<p class="s">Reúne varias notas, las promedia y entra al semestre como una sola.</p>' : ''}
  <div class="grid g2">${e.k === 't' ? '' : `<label>Nombre<input id="lb_t" required maxlength="60" value="${h(e.title)}" placeholder="${e.k === 'a' ? 'Controles de lectura' : 'Disertación'}"></label><label>${e.k === 'a' ? 'Fecha' : 'Fecha de evaluación'}<input id="lb_d" type="date" required value="${h(e.date)}" data-c="lbD"></label>`}
  ${e.k === 'a' ? '' : `<label>Promedio<select id="lb_v" data-c="lbV">${opt('si', 'Cuenta para el promedio', va)}${opt('no', 'Se muestra, pero no cuenta', va)}${ac.map(x => opt('ac:' + x.id, `Dentro de «${x.title}» (acumulativa)`, va)).join('')}</select></label>`}
  <label data-sem ${e.ac ? 'hidden' : ''}>Semestre<select id="lb_s">${[1, 2].map(k => opt(k, SEM[k], e.sem)).join('')}</select></label><label data-sem ${e.ac ? 'hidden' : ''}>Asignatura<input id="lb_a" maxlength="60" value="${h(e.s)}" list="lb_l"><datalist id="lb_l">${[...b.asig].filter(x => x[0]).map(x => `<option value="${h(x[1])}">`).join('')}</datalist></label></div>
  <label style="margin-top:12px">Contenido (opcional)<textarea id="lb_c" rows="2" maxlength="400">${h(e.cont)}</textarea></label>
  <div class="row" style="margin-top:14px"><button class="pri">${nuevo && e.k === 'n' ? 'Guardar y poner notas' : 'Guardar'}</button><button type="button" data-a="closeD">Cancelar</button>${e.k === 't' ? `<a class="btn" href="#p-${e.t.id}-resultados">Abrir la prueba</a>` : ''}</div></form>`; if (!dlg.open) dlg.showModal();
}
function lbNotas(c, e) {
  const a = e.ac && get('n-' + e.ac), no = a?.cerr;
  dlg.innerHTML = `<h2 style="margin:0 0 6px">${h(e.title)}</h2><p class="s">${h([fecha(e.date), a && `Dentro de «${a.title}»`, !a && SEM[e.sem], !a && !e.on && 'No cuenta para el promedio', e.cont].filter(Boolean).join(' · '))}</p>
  <p>${no ? 'La acumulativa está cerrada. Vuelve a abrirla para cambiar estas notas.' : 'Escribe 55 para poner 5,5. Las notas se guardan solas; deja vacío lo pendiente. Con Enter pasas a la siguiente.'}</p>
  <table><tbody>${c.students.map(s => `<tr><td class="n" style="width:44px">${s.n}</td><td>${h(s.name)}</td><td style="width:104px"><input data-c="lbN" data-e="${h(e.id)}" data-k="${c.id}" data-n="${s.n}" inputmode="decimal" autocomplete="off" maxlength="4" style="width:84px;margin:0;text-align:right" value="${e.g[s.n]?.v == null ? '' : nf(e.g[s.n].v)}" data-o="${e.g[s.n]?.v == null ? '' : nf(e.g[s.n].v)}" ${no ? 'disabled' : ''} aria-label="Nota de ${h(s.name)}"></td></tr>`).join('')}</tbody></table>
  <div class="row pie"><button class="pri" data-a="closeD">Listo</button>${no ? '' : `<button data-a="lbEd" data-id="${h(e.id)}">Editar datos</button><button class="lnk" data-a="lbDel" data-id="${h(e.id)}">Eliminar</button>`}</div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; dlg.querySelector('input:enabled')?.focus();
}
const lbBusca = id => evals(C(cur.id)).find(e => e.id === id), lbCambia = (id, x) => put('n-' + id, { ...get('n-' + id), ...x });
const lbMete = (e, x) => e.k === 't' ? put('n-' + e.id, { cont: e.cont, s: e.s, sem: e.sem, on: e.on, ac: e.ac, ...get('n-' + e.id), id: e.id, t: e.t.id, c: cur.id, ...x }) : lbCambia(e.id, x);
const lbQuita = (id, cid) => { if (get(`r-${id}-${cid}`)) del(`r-${id}-${cid}`); del('n-' + id); };
Object.assign(act, {
  lbEv(b) { const e = lbBusca(b.dataset.id); if (!e) return; if (e.k !== 't') return lbNotas(C(cur.id), e); if (e.ac && get('n-' + e.ac)?.cerr) return toast('La acumulativa está cerrada. Vuelve a abrirla para cambiar esta evaluación.'); lbForm(e); },
  lbEd(b) { lbForm(lbBusca(b.dataset.id)); },
  lbNew() { const c = C(cur.id), a = acumDe(c), b = libro(c); lbForm({ id: uid(), k: 'n', title: '', date: today(), sem: a?.sem || semDe(today()), s: a?.s || b.nom.replace('Sin asignatura', ''), on: true, ac: a?.id || '', cont: '' }, 1); },
  lbAc() { lbForm({ id: uid(), k: 'a', title: '', date: today(), sem: semDe(today()), s: libro(C(cur.id)).nom.replace('Sin asignatura', ''), cont: '' }, 1); },
  lbEdA() { lbForm(acumDe(C(cur.id))); },
  async lbDel(b) { const e = lbBusca(b.dataset.id); if (!await ask(`Se eliminará «${e.title}» con sus notas. No se puede deshacer.`, 'Eliminar')) return; lbQuita(e.id, cur.id); dlg.innerHTML = ''; dlg.close(); render(); },
  async lbDelA() {
    const a = acumDe(C(cur.id)), n = a.sub.length; if (!await ask(`Se eliminará la acumulativa «${a.title}».${n ? ` ${n === 1 ? 'Su evaluación no se borra: queda' : `Sus ${n} evaluaciones no se borran: quedan`} en el libro, sin contar para el promedio.` : ''}`, 'Eliminar')) return;
    a.sub.forEach(e => lbMete(e, { ac: '', on: false, sem: a.sem })); del('n-' + a.id); location.hash = 'c-' + cur.id;
  },
  async lbCierra() {
    const a = acumDe(C(cur.id)), f = C(cur.id).students.filter(s => a.g[s.n].falta).length; if (!a.sub.length) return toast('Agrega al menos una calificación antes de cerrarla.');
    if (f && !await ask(`${f === 1 ? 'A 1 estudiante le falta' : `A ${f} estudiantes les falta`} alguna nota. Se promediarán las que tienen. Si corresponde un 1,0, escríbelo antes de cerrar.`, 'Cerrar de todos modos')) return;
    lbCambia(a.id, { cerr: true }); render(); toast('Acumulativa cerrada. Ya cuenta para el promedio.');
  },
  lbAbre() { lbCambia(cur.tab.slice(3), { cerr: false }); render(); toast('Acumulativa abierta. No cuenta hasta que la cierres.'); },
  lbXls() { lbExcel(C(cur.id)); }
});
Object.assign(chg, {
  lbS(e) { lib.s = e.value; render(); }, lbY(e) { lib.y = e.value; render(); },
  lbD(e) { if (e.value) $('#lb_s').value = semDe(e.value); },
  lbV(e) { dlg.querySelectorAll('[data-sem]').forEach(x => x.hidden = e.value.startsWith('ac:')); },
  lbTrae(e) { if (!e.value) return; lbMete(lbBusca(e.value), { ac: cur.tab.slice(3) }); render(); },
  lbN(e) {
    const { e: id, k, n } = e.dataset, v = leeNota(e.value), old = get(`r-${id}-${k}`)?.res[n]?.v ?? null; e.setAttribute('aria-invalid', Number.isNaN(v)); if (Number.isNaN(v)) return toast('Escribe una nota de 1,0 a 7,0.');
    e.value = e.dataset.o = v == null ? '' : nf(v); if (v !== old && get('n-' + id)) change([[`r-${id}-${k}|${n}`, v == null ? null : { n: +n, v }]]);
  }
});
document.addEventListener('submit', e => {
  const f = e.target; if (f.id !== 'lbF') return; const { id, k, nuevo } = f.dataset, v = x => $('#lb_' + x)?.value.trim(), x = { cont: v('c'), sem: +v('s'), s: v('a') };
  if (k !== 't') { x.title = v('t') || 'Sin nombre'; x.date = v('d') || today(); lib.y = x.date.slice(0, 4); }
  if (k !== 'a') { const p = v('v'); x.ac = p.startsWith('ac:') ? p.slice(3) : ''; x.on = x.ac ? true : p === 'si'; const a = x.ac && get('n-' + x.ac); if (a) { x.sem = a.sem; x.s = a.s; } }
  if (nuevo) put('n-' + id, { id, c: cur.id, at: Date.now(), ...(k === 'a' ? { k, cerr: false } : {}), ...x }); else lbMete(lbBusca(id), x);
  if (!x.ac) lib.s = nor(x.s); if (nuevo && k === 'n') return lbNotas(C(cur.id), lbBusca(id));
  dlg.close(); if (nuevo) location.hash = `c-${cur.id}-ac_${id}`; else render();
});
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.target.dataset?.c !== 'lbN') return; e.preventDefault(); const l = [...dlg.querySelectorAll('[data-c=lbN]')], x = l[l.indexOf(e.target) + 1]; if (x) { x.focus(); x.select(); } else e.target.blur(); });
dlg.addEventListener('close', () => { const l = dlg.querySelectorAll('[data-c=lbN]:enabled'); if (dlg.open || !l.length) return; l.forEach(e => { if (e.value !== e.dataset.o && !Number.isNaN(leeNota(e.value))) chg.lbN(e); }); /* solo lo escrito aquí: lo demás pudo cambiar en otro equipo */ dlg.innerHTML = ''; if (cur.v === 'c') render(); });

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
