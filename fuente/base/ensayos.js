/* ================= Ensayos PAES y SIMCE =================
   b-<id> guarda cada texto del banco con sus preguntas. Un ensayo es una prueba normal del editor que además
   recuerda de qué texto viene cada pregunta (t.tx); de ahí salen los resultados por texto y habilidad. */
const HAB = ['Localizar', 'Interpretar', 'Evaluar'];
/* Tabla oficial DEMRE: PAES Regular de Competencia Lectora, admisión 2026, forma 103. Posición = respuestas correctas de 60. */
const TABLA_PAES = [100, 159, 184, 206, 228, 249, 267, 284, 299, 316, 333, 350, 364, 376, 387, 397, 410, 424, 440, 455, 467, 477, 484, 492, 500, 511, 525, 540, 555, 567, 576, 583, 590, 597, 607, 619, 634, 650, 663, 674, 682, 690, 699, 710, 725, 740, 756, 770, 782, 794, 808, 823, 841, 860, 878, 896, 916, 938, 963, 989, 1000];
const NOTA_PAES = 'El puntaje PAES es una estimación: lleva el logro en las alternativas a la tabla oficial de la PAES Regular, admisión 2026 (forma 103).';
const paes = g => { const n = g.good + g.bad + g.om; return TABLA_PAES[Math.round((n ? g.good / n : 0) * 60)]; }; // solo alternativas, como la prueba oficial
const extra = (t, g) => !t.ens || (t.ens === 'PAES' ? !t.nQ : g.pend) || t.nQ && g.noKey === t.nQ ? '' : `<span class="ex2">${t.ens === 'PAES' ? paes(g) + ' PAES' : pc(g.pct) + ' de logro'}</span>`;
const promEns = (t, l) => { const v = l.filter(x => t.ens === 'PAES' || !x.g.pend).map(x => t.ens === 'PAES' ? paes(x.g) : x.g.pct); if (!v.length) return '–'; const m = v.reduce((a, b) => a + b) / v.length; return t.ens === 'PAES' ? Math.round(m) : pc(m); };
/* Logro de una hoja en cada texto, en puntos. El desarrollo sin corregir no cuenta. */
function textosDe(t, r, g) {
  if (!t.ens || !t.tx) return []; const m = new Map();
  const suma = (x, ok, n) => { const z = m.get(x) || { id: x, title: t.tt[x]?.title || 'Texto', ok: 0, n: 0 }; z.n += n; z.ok += ok; m.set(x, z); };
  t.tx.forEach((x, q) => { if (x && g.st[q] !== 'x' && g.st[q] !== '?') suma(x, g.st[q] === 'ok' ? peso(t, q) : 0, peso(t, q)); });
  t.dev.forEach((d, i) => { if (d.tx && d.max && r.d?.[i] != null) suma(d.tx, r.d[i], d.max); }); return [...m.values()];
}
const porTexto = (t, r, g) => { const l = textosDe(t, r, g); return l.length ? `<h3 style="margin-top:14px">Por texto</h3><div class="grid">${l.map(x => `<div class="s">${h(x.title)}: ${pc(x.ok / x.n)}<div class="bar"><i style="width:${x.ok / x.n * 100}%"></i></div></div>`).join('')}</div>` : ''; };
const peso = (t, q) => +t.pts[q] || 1;
const MAXD = 2; // en SIMCE, cada pregunta de desarrollo va de 0 a 2 puntos
const banco = () => all('b-').sort((a, b) => a.code.localeCompare(b.code, 'es', { numeric: true }) || a.title.localeCompare(b.title, 'es'));
const lim = () => ({ rep: 50, ref: 70, ...get('o-ens') });

/* ---------- uso y desempeño de cada texto en un curso ---------- */
function usos(cid, ens, n) {
  const m = new Map();
  for (const t of tests().filter(t => t.ens && t.tx && (!ens || t.ens === ens) && t.courses.includes(cid)).reverse()) {
    const rs = rowsOf(t, cid).filter(x => x.r && (!n || x.s.n === n)), ap = {};
    const nuevo = x => ap[x] ??= { t, ok: 0, n: 0, sk: {}, q: [], hojas: rs.length, est: {}, pe: 0 };
    const suma = (a, d, y, sk, k, m, id) => { const z = a.sk[sk] ??= { ok: 0, n: 0, q: new Set() }, e = a.est[y.s.n] ??= [y.s.name, 0, 0]; d.ok += k; d.n += m; a.ok += k; a.n += m; z.ok += k; z.n += m; z.q.add(id); e[1] += k; e[2] += m; };
    t.tx.forEach((x, q) => {
      if (!x) return; const a = nuevo(x), d = { q, ok: 0, n: 0 }, m = peso(t, q); a.q.push(d);
      for (const y of rs) { const s = y.g.st[q]; if (s !== 'x' && s !== '?') suma(a, d, y, t.tags[q], s === 'ok' ? m : 0, m, q); }
    });
    t.dev.forEach((v, i) => {
      if (!v.tx || !v.max) return; const a = nuevo(v.tx), d = { dv: i, ok: 0, n: 0 }; a.q.push(d);
      for (const y of rs) { const k = y.r.d?.[i]; k == null ? a.pe++ : suma(a, d, y, v.sk, k, v.max, 'd' + i); }
    });
    for (const [x, a] of Object.entries(ap)) { const u = m.get(x) || { id: x, ap: [] }; u.title = t.tt[x]?.title || 'Texto'; u.type = t.tt[x]?.type || ''; u.ap.push(a); m.set(x, u); }
  }
  return [...m.values()].map(u => { const c = u.ap.filter(a => a.n), a = c.at(-1), b = c.at(-2); return { ...u, act: a, p: a ? a.ok / a.n : null, antes: b ? b.ok / b.n : null }; });
}
function sugerir(u) {
  if (u.p == null) return null; const { rep, ref } = lim(), l = HAB.filter(k => u.act.sk[k]?.n).map(k => [k, u.act.sk[k].ok / u.act.sk[k].n]).sort((a, b) => a[1] - b[1]), w = l[0], tot = u.p * 100;
  if (tot < rep) return ['↻', 'Conviene repetirlo', w ? `Partir por «${w[0]}»` : '', 2];
  if (w && (tot < ref || w[1] * 100 < rep)) return ['!', `Reforzar «${w[0]}»`, 'No hace falta repetirlo completo', 1];
  if (tot < ref) return ['!', 'Reforzar', 'No hace falta repetirlo completo', 1];
  return ['✓', 'No hace falta repetirlo', 'Buen resultado', 0];
}
const calor = p => p * 100 < lim().rep ? 'c3' : p * 100 < lim().ref ? 'c2' : 'c1';
const fecha = d => (d || '').split('-').reverse().slice(0, 2).join('-');

/* ---------- pantallas ---------- */
let vt = { c: '', ens: '', n: '' };
const arma = { ens: 'SIMCE', title: '', cs: null, sel: new Set(), nivel: '', meta: 30, foco: '', dev: 2, forms: 2, mix: false, nuevas: false };
function vEns(tab) {
  const b = banco(); tab = ['banco', 'armar', 'textos'].includes(tab) ? tab : !b.length ? 'banco' : tests().some(t => t.ens && t.courses.some(c => C(c) && results(t, c).length)) ? 'textos' : 'armar';
  return `<h1>Ensayos PAES y SIMCE</h1><div class="tabs">${[['textos', 'Textos trabajados'], ['armar', 'Armar un ensayo'], ['banco', 'Banco de textos']].map(([k, n]) => `<a href="#ensayos-${k}" class="${k === tab ? 'on' : ''}">${n}</a>`).join('')}</div>` + { banco: vBanco, armar: vArmar, textos: vTextos }[tab]();
}
const cuenta = b => HAB.map(k => [k, b.qs.filter(q => q.sk === k).length]).filter(x => x[1]).map(([k, n]) => `${k}: ${n}`).concat(b.ds?.length ? `Desarrollo: ${b.ds.length}` : []).join(' · ');
function vBanco() {
  const b = banco(), n = b.reduce((a, x) => a + x.qs.length, 0), nd = b.reduce((a, x) => a + (x.ds?.length || 0), 0);
  return `<p>${b.length ? `Tienes ${b.length} ${b.length === 1 ? 'texto' : 'textos'} y ${n} preguntas${nd ? `, más ${nd} de desarrollo` : ''}.` : 'Tu banco está vacío. Llena la plantilla de Excel con tus textos y preguntas, y cárgala aquí.'}</p>
  <div class="row"><label class="btn pri" for="bk">Cargar Excel</label><input type="file" id="bk" accept=".xlsx,.xls" data-c="banco" hidden><a class="btn" href="plantilla-ensayos.xlsx" download="Plantilla banco de ensayos.xlsx">Descargar plantilla</a>${b.length ? '' : '<button data-a="bkEj">Probar con dos textos de ejemplo</button>'}</div>
  ${b.length ? `<p class="s" style="margin-top:10px">Si vuelves a cargar tu Excel, los textos con el mismo código y título se actualizan y no se repiten. Los ensayos ya creados no cambian.</p><ul class="lt">${b.map(x => `<li>${logoOf(x.img) ? `<img alt="" src="data:image/jpeg;base64,${logoOf(x.img).d}">` : ''}<div><b>${h(x.code)}. ${h(x.title)}</b><small>${h([x.type, x.level, x.para !== 'Ambos' && x.para, `${x.qs.length} preguntas`].filter(Boolean).join(' · '))}<br>${h(cuenta(x))}${!x.body && !x.img ? '<br><span class="tag">Falta el texto o su imagen</span>' : ''}</small></div><button data-a="bkVer" data-id="${x.id}">Ver</button></li>`).join('')}</ul>` : ''}`;
}
/* Textos que se pueden usar con lo elegido en pantalla */
const aptos = () => banco().filter(b => (b.para === 'Ambos' || b.para === arma.ens) && (!arma.nivel || b.level === arma.nivel) && (b.qs.length || b.ds?.length));
const cursosA = () => { arma.cs ??= courses().length === 1 ? [courses()[0].id] : []; return arma.cs = arma.cs.filter(C); };
function vistas() { const s = new Set(); for (const c of cursosA()) for (const t of tests()) if (t.ens && t.courses.includes(c)) Object.values(t.qid || {}).forEach(x => s.add(x)); return s; }
const nuevas = (t, v) => { const l = arma.nuevas ? t.filter(q => !v.has(q.id)) : t; return l.length ? l : t; };
const preg = (b, v) => nuevas(b.qs, v), pdev = (b, v) => nuevas(b.ds || [], v);
function vArmar() {
  const b = aptos(), cs = courses(), us = new Map(cursosA().flatMap(c => usos(c, '').map(u => [u.id, u]))), v = vistas(), sel = b.filter(x => arma.sel.has(x.id)), qs = sel.flatMap(x => preg(x, v)), hayD = b.some(x => x.ds?.length), nd = Math.min(arma.dev, sel.reduce((a, x) => a + pdev(x, v).length, 0)), niv = [...new Set(banco().map(x => x.level).filter(Boolean))].sort();
  if (!banco().length) return `<p>Primero agrega textos en el <a href="#ensayos-banco">Banco de textos</a>.</p>`;
  return `<div class="grid g2"><label>Tipo de ensayo<select data-c="arE" data-k="ens">${opt('SIMCE', 'SIMCE', arma.ens)}${opt('PAES', 'PAES', arma.ens)}</select></label><label>Nombre<input data-c="arE" data-k="title" maxlength="80" value="${h(arma.title)}" placeholder="Ensayo ${arma.ens} ${tests().filter(t => t.ens === arma.ens).length + 1}"></label>${niv.length > 1 ? `<label>Nivel<select data-c="arE" data-k="nivel">${opt('', 'Todos', arma.nivel)}${niv.map(x => opt(x, x, arma.nivel)).join('')}</select></label>` : ''}<label>Formas<select data-c="arE" data-k="forms">${opt(2, 'A y B, en distinto orden', arma.forms)}${opt(1, 'Una sola', arma.forms)}</select></label>${hayD ? `<label>Preguntas de desarrollo<select data-c="arE" data-k="dev">${opt(0, 'Ninguna', arma.dev)}${[1, 2, 3, 4, 5, 6].map(x => opt(x, `Hasta ${x}`, arma.dev)).join('')}</select></label>` : ''}</div>${hayD && arma.dev ? `<p class="s" style="margin-top:8px">Las corriges a mano. Cuentan para la nota y el logro${arma.ens === 'PAES' ? ', pero no para el puntaje PAES, porque la prueba oficial solo tiene alternativas' : ''}.</p>` : ''}
  ${cs.length ? `<h2>Cursos</h2><div class="row">${cs.map(c => `<label class="ck"><input type="checkbox" data-c="arC" value="${c.id}" ${arma.cs.includes(c.id) ? 'checked' : ''}>${h(c.name)}</label>`).join('')}</div>` : '<p class="s" style="margin-top:12px">Aún no tienes cursos. Puedes asignarlos después en Ajustes.</p>'}
  <h2>Textos</h2><div class="box"><b>Que la app elija</b><div class="grid g2" style="margin:8px 0 12px"><label>Cantidad de preguntas<input type="number" min="1" max="120" data-c="arE" data-k="meta" value="${arma.meta}"></label><label>Dar más espacio a<select data-c="arE" data-k="foco">${opt('', 'Todas las habilidades por igual', arma.foco)}${HAB.map(x => opt(x, x, arma.foco)).join('')}</select></label></div><button data-a="arAuto">Elegir textos por mí</button><p class="s" style="margin:8px 0 0">Prefiere los que el curso no ha trabajado y los que conviene repetir. Después puedes cambiarlos.</p></div>
  ${b.length ? `<ul class="lt">${b.map(x => { const u = us.get(x.id), s = u && sugerir(u), k = preg(x, v).length; return `<li><label><input type="checkbox" data-c="arT" value="${x.id}" ${arma.sel.has(x.id) ? 'checked' : ''}><span><b>${h(x.title)}</b><small>${h([x.type, x.level, k < x.qs.length ? `${k} preguntas nuevas de ${x.qs.length}` : `${k} preguntas`, cuenta(x)].filter(Boolean).join(' · '))}<br>${u ? `Ya trabajado (${fecha(u.ap.at(-1).t.date)})${u.p == null ? ', aún sin hojas corregidas' : `: ${pc(u.p)} de logro. ${s[1]}`}` : arma.cs.length ? 'Aún no trabajado' : ''}</small></span></label></li>`; }).join('')}</ul>` : '<p style="margin-top:12px">No hay textos para este tipo de ensayo y nivel.</p>'}
  <label class="ck"><input type="checkbox" data-c="arK" data-k="mix" ${arma.mix ? 'checked' : ''}>Mezclar también las alternativas</label>${arma.mix ? '<p class="s">No se mezclan las que dependen del orden, como «Todas las anteriores» o «A y B».</p>' : ''}
  <label class="ck"><input type="checkbox" data-c="arK" data-k="nuevas" ${arma.nuevas ? 'checked' : ''}>Al repetir un texto, usar solo preguntas que el curso no ha respondido, si hay</label>
  <div class="row sp pie"><span><b>${sel.length} ${sel.length === 1 ? 'texto' : 'textos'}, ${qs.length} preguntas${nd ? ` y ${nd} de desarrollo` : ''}</b><br><span class="s">${HAB.map(k => `${k}: ${qs.filter(q => q.sk === k).length}`).join(' · ')}</span></span><button class="pri" data-a="arOk" ${qs.length ? '' : 'disabled'}>Armar ensayo</button></div>`;
}
function vTextos() {
  const cs = courses(); if (!cs.length) return '<p>Agrega un curso en <a href="#cursos">Cursos</a> para ver sus resultados.</p>';
  if (!C(vt.c)) vt.c = cs.find(c => tests().some(t => t.ens && t.courses.includes(c.id) && results(t, c.id).length))?.id || cs[0].id;
  const c = C(vt.c), n = c.students.some(s => s.n === +vt.n) ? +vt.n : 0, l = usos(vt.c, vt.ens, n), con = l.filter(u => u.p != null).sort((a, b) => a.p - b.p), sin = l.filter(u => u.p == null), { rep, ref } = lim();
  const ens = new Set(l.flatMap(u => u.ap.map(a => a.t.id))).size, sk = HAB.map(k => { const z = l.flatMap(u => u.ap).map(a => a.sk[k]).filter(Boolean), t = z.reduce((a, x) => a + x.n, 0); return [k, t ? z.reduce((a, x) => a + x.ok, 0) / t : null]; }).filter(x => x[1] != null).sort((a, b) => a[1] - b[1]), r = con.filter(u => sugerir(u)[3] === 2);
  return `<div class="grid g2"><label>Curso<select data-c="vt" data-k="c">${cs.map(x => opt(x.id, x.name, vt.c)).join('')}</select></label><label>Ensayo<select data-c="vt" data-k="ens">${opt('', 'PAES y SIMCE', vt.ens)}${opt('SIMCE', 'SIMCE', vt.ens)}${opt('PAES', 'PAES', vt.ens)}</select></label><label>Ver<select data-c="vt" data-k="n">${opt('', 'Todo el curso', vt.n)}${c.students.map(s => opt(String(s.n), `${s.n}. ${s.name}`, vt.n)).join('')}</select></label></div>
  ${!l.length ? '<p style="margin-top:16px">Este curso aún no tiene ensayos. <a href="#ensayos-armar">Arma el primero</a>.</p>' : `<p style="margin-top:16px">${ens} ${ens === 1 ? 'ensayo' : 'ensayos'} y ${l.length} ${l.length === 1 ? 'texto' : 'textos'}.${con.length ? ' Ordenados desde el que más atención necesita.' : ''}</p>`}
  ${con.length ? `<div class="grid g2"><div class="box">Habilidad por trabajar<br>${sk.length ? `<b class="big" style="font-size:22px">${sk[0][0]}: ${pc(sk[0][1])} de logro</b><br>${sk.slice(1).map(([k, p]) => `${k}: ${pc(p)}`).join(' · ')}` : 'Las preguntas no tienen habilidad.'}</div><div class="box">${r.length > 1 ? 'Textos que conviene repetir' : 'Texto que conviene repetir'}<br><b class="big" style="font-size:22px">${r.length ? h(r.slice(0, 3).map(u => u.title).join(', ')) + (r.length > 3 ? ` y ${r.length - 3} más` : '') : 'Ninguno por ahora'}</b></div></div>
  <h2>Desempeño por texto y habilidad</h2><div class="scroll"><table class="heat"><thead><tr><th>Texto</th><th>Logro total</th>${HAB.map(k => `<th>${k}</th>`).join('')}<th>Sugerencia</th></tr></thead><tbody>${con.map(u => { const s = sugerir(u); return `<tr data-a="vtx" data-id="${h(u.id)}" tabindex="0"><td><b>${h(u.title)}</b><small>${h([u.type, u.act.t.title, fecha(u.act.t.date)].filter(Boolean).join(' · '))}</small></td><td><b>${pc(u.p)}</b>${u.antes != null ? `<small>antes ${pc(u.antes)}</small>` : ''}${u.act.pe ? '<small>Falta corregir desarrollo</small>' : ''}</td>${HAB.map(k => { const z = u.act.sk[k]; return z?.n ? `<td class="h ${calor(z.ok / z.n)}"><b>${pc(z.ok / z.n)}</b><small>${z.q.size} ${z.q.size === 1 ? 'pregunta' : 'preguntas'}</small></td>` : '<td class="h"><small>Sin preguntas</small></td>'; }).join('')}<td><div class="sg"><i>${s[0]}</i><div><b style="font-size:16px">${s[1]}</b><small>${s[2]}</small></div></div></td></tr>`; }).join('')}</tbody></table></div>
  <div class="ley s"><span><i class="h c3"></i>Menos de ${rep} %: repetir</span><span><i class="h c2"></i>${rep} a ${ref - 1} %: reforzar</span><span><i class="h c1"></i>${ref} % o más: logrado</span></div>
  <p class="s" style="margin-top:10px">Toca un texto para ver sus preguntas. Con una o dos preguntas por habilidad, el porcentaje es solo una señal: mira las preguntas antes de decidir.</p>
  <details><summary>Cambiar los límites</summary><div class="grid g2" style="margin-top:8px"><label>Repetir con menos de (%)<input type="number" min="1" max="98" data-c="lim" data-k="rep" value="${rep}"></label><label>Logrado desde (%)<input type="number" min="2" max="100" data-c="lim" data-k="ref" value="${ref}"></label></div></details>` : ''}
  ${sin.length ? `<h2>Trabajados, aún sin hojas corregidas</h2><ul class="st">${sin.map(u => `<li>${h(u.title)} (${h(u.ap.at(-1).t.title)})</li>`).join('')}</ul>` : ''}`;
}
function verTexto(id) {
  const u = usos(vt.c, vt.ens, +vt.n || 0).find(x => x.id === id), a = u?.act; if (!a) return; const t = a.t, ev = get('e-' + t.id), P = new Map((ev?.base || ev?.ev)?.items.flatMap(i => i.parts).filter(p => p.k === 'q').map(p => [p.id, p]) || []), rs = rowsOf(t, vt.c).filter(x => x.r && (!+vt.n || x.s.n === +vt.n)), lim1 = s => s.replace(/<\/?[biu]>/g, '');
  const err = q => { const m = {}; rs.forEach(x => { const c = x.r.a[q]; if (x.g.st[q] === 'no' && c !== '*') m[c] = (m[c] || 0) + 1; }); const w = Object.entries(m).sort((x, y) => y[1] - x[1])[0]; if (!w) return '–'; const s = P.get(t.ids[q])?.a?.[L.indexOf(w[0])]; return `${w[0]}${s ? `: ${h(lim1(s))}` : ''} (${w[1]} de ${rs.length})`; };
  const just = p => p?.ju && lim1(p.ju).trim() ? `<details class="s"><summary>Clave y justificación</summary><b style="font-size:inherit">${L[p.ok] || ''}) ${h(lim1(p.a[p.ok] || ''))}</b><br><span style="white-space:pre-line">${h(lim1(p.ju))}</span></details>` : '';
  const baj = Object.values(a.est).map(([n, o, m]) => [n, o / m]).filter(x => x[1] * 100 < lim().rep).sort((x, y) => x[1] - y[1]);
  dlg.innerHTML = `<h1>${h(u.title)}</h1><p class="s">${h([u.type, t.title, fecha(t.date), C(vt.c).name].filter(Boolean).join(' · '))} · <b>${pc(u.p)} de logro</b></p>${u.ap.filter(x => x.n).length > 1 ? `<p>Veces trabajado: ${u.ap.filter(x => x.n).map(x => `${fecha(x.t.date)}: <b>${pc(x.ok / x.n)}</b>`).join(' → ')}</p>` : ''}
  <h2>Preguntas, desde la que más costó</h2><div class="scroll"><table class="heat"><thead><tr><th>N°</th><th>Pregunta</th><th>Habilidad</th><th>Logro</th><th>Error más marcado</th></tr></thead><tbody>${a.q.filter(x => x.n).sort((x, y) => x.ok / x.n - y.ok / y.n).map(x => x.dv != null ? `<tr><td>D${x.dv + 1}</td><td>${h(t.dev[x.dv].name.replace(/^\d+\. /, ''))}</td><td>${h(t.dev[x.dv].sk)}</td><td class="h ${calor(x.ok / x.n)}"><b>${pc(x.ok / x.n)}</b></td><td>Desarrollo: promedio ${pt(x.ok / (x.n / t.dev[x.dv].max))} de ${pt(t.dev[x.dv].max)} puntos</td></tr>` : `<tr><td>${x.q + 1}${enB(t, x.q)}</td><td>${h(lim1(P.get(t.ids[x.q])?.q || ''))}${just(P.get(t.ids[x.q]))}</td><td>${h(t.tags[x.q])}</td><td class="h ${calor(x.ok / x.n)}"><b>${pc(x.ok / x.n)}</b></td><td>${err(x.q)}</td></tr>`).join('')}</tbody></table></div>
  ${!+vt.n ? `<h2>Estudiantes con menos de ${lim().rep} % en este texto</h2><p>${baj.length ? baj.map(([n, p]) => `${h(n)} (${pc(p)})`).join(', ') : 'Ninguno.'}</p>` : ''}
  <div class="row" style="margin-top:16px">${get('b-' + id) ? `<button class="pri" data-a="vtRep" data-id="${h(id)}">Usarlo en un ensayo nuevo</button>` : ''}<button data-a="closeD">Cerrar</button></div>`; dlg.showModal(); dlg.scrollTop = 0;
}

/* ---------- leer el Excel ---------- */
const nor = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const liso = s => nor(s).replace(/\s+/g, ' '), sinH = s => s ? `no reconozco la habilidad «${s}». Usa Localizar, Interpretar o Evaluar.` : 'falta la habilidad.';
function leerBanco(wb) {
  const aj = [], av = [], vis = new Map(), rep = (hj, fila, k, txt) => { if (vis.has(k)) av.push(`${hj}, fila ${fila}: ${txt} que la fila ${vis.get(k)}.`); else vis.set(k, fila); return vis.get(k) !== fila; }; // av: posibles repetidos, solo se avisan
  const hoja = n => wb.Sheets[wb.SheetNames.find(x => nor(x) === n)], err = [];
  const filas = (n, cols) => {
    const s = hoja(n); if (!s) throw `No encontré la hoja «${n[0].toUpperCase() + n.slice(1)}». Usa la plantilla sin cambiar los nombres de sus hojas.`;
    const a = XLSX.utils.sheet_to_json(s, { header: 1, blankrows: true, defval: '' }), hd = (a[0] || []).map(nor), ix = Object.fromEntries(Object.entries(cols).map(([k, m]) => [k, hd.findIndex(x => m.some(y => x === y || x.startsWith(y + ' ')))]));
    return [ix, a.slice(1).map((r, i) => ({ fila: i + 2, ...Object.fromEntries(Object.entries(ix).map(([k, j]) => [k, j < 0 ? '' : String(r[j] ?? '').replace(/\r\n?/g, '\n').replace(/_x000D_/g, '').trim()])) }))];
  };
  const [it, T1] = filas('textos', { code: ['codigo'], title: ['titulo'], src: ['autor'], type: ['tipo'], level: ['nivel'], para: ['ensayo'], body: ['texto'] }), [iq, Q1] = filas('preguntas', { code: ['codigo'], q: ['pregunta'], A: ['a'], B: ['b'], C: ['c'], D: ['d'], E: ['e'], ok: ['correcta'], sk: ['habilidad'], ju: ['justificacion'] });
  if (it.code < 0 || it.title < 0 || it.body < 0 || iq.code < 0 || iq.q < 0 || iq.A < 0 || iq.ok < 0) throw 'Faltan columnas. Usa la plantilla sin cambiar sus títulos.';
  const conD = !!hoja('desarrollo'), [, D1] = conD ? filas('desarrollo', { code: ['codigo'], q: ['pregunta'], sk: ['habilidad'], max: ['puntaje'], esp: ['renglones'], crit: ['respuesta'] }) : [0, []], hab = s => /^loc/.test(nor(s)) ? HAB[0] : /^(inter|infer)/.test(nor(s)) ? HAB[1] : /^(eval|refl)/.test(nor(s)) ? HAB[2] : '';
  const m = new Map();
  for (const x of T1) {
    if (!x.code && !x.title && !x.body) continue; const w = e => err.push(`Textos, fila ${x.fila}: ${e}`);
    if (!x.code) { w('falta el código.'); continue; } if (m.has(nor(x.code))) { w(`el código ${x.code} está repetido.`); continue; }
    m.set(nor(x.code), { code: x.code, title: x.title || x.code, src: x.src, type: x.type, level: x.level, para: /paes/i.test(x.para) ? 'PAES' : /simce/i.test(x.para) ? 'SIMCE' : 'Ambos', body: x.body, verse: /^lir|poe/.test(nor(x.type)), qs: [], ...(conD ? { ds: [] } : {}) });
    (x.body && rep('Textos', x.fila, 'c|' + liso(x.body), 'tiene el mismo texto')) || (x.title && rep('Textos', x.fila, 't|' + liso(x.title), 'tiene el mismo título'));
  }
  for (const x of Q1) {
    const a = ['A', 'B', 'C', 'D', 'E'].map(k => x[k]); if (!x.code && !x.q && a.every(y => !y)) continue; const w = e => err.push(`Preguntas, fila ${x.fila}: ${e}`), t = m.get(nor(x.code)); while (a.length && !a.at(-1)) a.pop();
    const ok = 'ABCDE'.indexOf(x.ok.toUpperCase().replace(/[^A-E]/g, '')[0] || '?'), sk = hab(x.sk);
    if (!t) { w(x.code ? `el texto ${x.code} no existe.` : 'falta el código del texto.'); continue; } if (!x.q) { w('falta la pregunta.'); continue; } if (a.length < 2 || a.some(y => !y)) { w('faltan alternativas.'); continue; } if (ok < 0 || ok >= a.length) { w('falta la respuesta correcta.'); continue; } if (!sk) { w(sinH(x.sk)); continue; }
    t.qs.push({ q: x.q, a, ok, sk, ...(iq.ju < 0 ? {} : { ju: x.ju }) }); rep('Preguntas', x.fila, `q|${nor(x.code)}|${liso(x.q)}`, 'tiene la misma pregunta');
  }
  for (const x of D1) {
    if (!x.code && !x.q && !x.crit) continue; const w = e => err.push(`Desarrollo, fila ${x.fila}: ${e}`), t = m.get(nor(x.code)), sk = hab(x.sk), pide = Math.round(num(x.max, 0) * 2) / 2, max = Math.min(MAXD, pide);
    if (!t) { w(x.code ? `el texto ${x.code} no existe.` : 'falta el código del texto.'); continue; } if (!x.q) { w('falta la pregunta.'); continue; } if (!sk) { w(sinH(x.sk)); continue; } if (!(max > 0 && max <= 40)) { w('falta el puntaje (1 o 2).'); continue; } if (pide > max) aj.push(x.fila);
    t.ds.push({ q: x.q, sk, max, esp: Math.min(28, Math.max(1, Math.round(num(x.esp, 6)) || 6)), crit: x.crit }); rep('Desarrollo', x.fila, `d|${nor(x.code)}|${liso(x.q)}`, 'tiene la misma pregunta');
  }
  const l = [...m.values()].filter(t => t.qs.length || t.ds?.length || (err.push(`${t.code}: no tiene preguntas completas.`), 0)); return { l, err, aj, av };
}
async function cargarBanco(buf) {
  if (!window.XLSX) return toast('El módulo de Excel aún se está cargando. Inténtalo en unos segundos.');
  let r; try { r = leerBanco(XLSX.read(buf)); } catch (e) { return toast(typeof e === 'string' ? e : 'No se pudo leer ese archivo.'); }
  if (!r.l.length) return toast(r.err[0] || 'Ese archivo no tiene textos con preguntas.');
  const b = banco(), igual = t => b.find(x => nor(x.code) === nor(t.code) && (nor(x.title) === nor(t.title) || t.body && x.body.slice(0, 80) === t.body.slice(0, 80))), nue = r.l.filter(t => !igual(t)).length, n = r.l.reduce((a, t) => a + t.qs.length, 0), nd = r.l.reduce((a, t) => a + (t.ds?.length || 0), 0);
  // el mismo texto con otro código dividiría su historial
  for (const t of r.l) if (!igual(t)) { const x = b.find(x => t.body ? liso(x.body) === liso(t.body) : liso(x.title) === liso(t.title)); if (x) r.av.push(`«${t.title}» (${t.code}) parece ser el texto ${x.code} de tu banco. Si es el mismo, usa el código ${x.code} para no dividir su historial.`); }
  dlg.innerHTML = `<h1>Cargar al banco</h1><p>${r.l.length} ${r.l.length === 1 ? 'texto' : 'textos'} con ${n} preguntas${nd ? ` y ${nd} de desarrollo` : ''}: ${nue} ${nue === 1 ? 'nuevo' : 'nuevos'} y ${r.l.length - nue} que ya tenías y se actualizan.</p>${r.err.length ? `<div class="box"><b>${r.err.length === 1 ? 'Hay 1 fila' : `Hay ${r.err.length} filas`} con problemas. No se cargarán:</b><ul>${r.err.slice(0, 15).map(e => `<li>${h(e)}</li>`).join('')}</ul>${r.err.length > 15 ? `<p>Y ${r.err.length - 15} más.</p>` : ''}</div>` : ''}${r.aj.length ? `<p class="s">Desarrollo, ${r.aj.length === 1 ? 'fila' : 'filas'} ${r.aj.join(', ')}: el puntaje se ajustó a ${MAXD}, el máximo de SIMCE. Revisa que la respuesta esperada calce.</p>` : ''}${r.av.length ? `<div class="box" style="margin-top:12px"><b>${r.av.length === 1 ? 'Hay 1 posible repetición' : `Hay ${r.av.length} posibles repeticiones`}. Se cargará igual:</b><ul>${r.av.slice(0, 15).map(e => `<li>${h(e)}</li>`).join('')}</ul>${r.av.length > 15 ? `<p>Y ${r.av.length - 15} más.</p>` : ''}</div>` : ''}<div class="row" style="margin-top:14px"><button class="pri" id="bkOk">Cargar</button><button data-a="closeD">Cancelar</button></div>`;
  $('#bkOk').onclick = () => {
    change(r.l.map(t => { const o = igual(t), ids = (l, v) => { const u = new Set(); return l.map(q => { const c = (v || []).filter(x => !u.has(x.id) && nor(x.q) === nor(q.q)), z = c.find(x => JSON.stringify(x.a) === JSON.stringify(q.a)) || c[0], id = z?.id || uid(); u.add(id); return { ...(z?.ju ? { ju: z.ju } : {}), ...q, id }; }); }, qs = ids(t.qs, o?.qs), ds = t.ds ? ids(t.ds, o?.ds) : o?.ds || [], id = o?.id || uid(); return ['b-' + id, { ...(o?.img ? { img: o.img, iw: o.iw } : {}), ...t, id, qs, ds }]; }));
    dlg.close(); location.hash === '#ensayos-banco' ? render() : location.hash = 'ensayos-banco'; toast('Banco actualizado');
  }; if (!dlg.open) dlg.showModal();
}

/* ---------- elegir, mezclar y armar ---------- */
const baraja = l => { l = [...l]; for (let k = l.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [l[k], l[j]] = [l[j], l[k]]; } return l; };
function elegir() {
  const b = aptos(), us = new Map(cursosA().flatMap(c => usos(c, '').map(u => [u.id, u]))), v = vistas(), meta = Math.max(1, +arma.meta || 1); let best = null;
  const D = b.map(x => { const u = us.get(x.id), q = preg(x, v), s = u && sugerir(u); return { id: x.id, type: x.type, n: q.length, h: HAB.map(k => q.filter(y => y.sk === k).length), c: !u ? 0 : !s ? 6 : [8, 3, 1][s[3]] }; });
  const w = HAB.map(k => arma.foco ? k === arma.foco ? .5 : .25 : 1 / 3);
  for (let i = 0; i < 600; i++) {
    const s = []; let n = 0; for (const x of baraja(D)) { if (n >= meta) break; if (n + x.n > meta && Math.abs(n + x.n - meta) > Math.abs(meta - n)) continue; s.push(x); n += x.n; }
    const hs = HAB.map((_, k) => s.reduce((a, x) => a + x.h[k], 0)), sc = Math.abs(n - meta) * 3 + hs.reduce((a, x, k) => a + Math.abs(x - w[k] * n), 0) + s.reduce((a, x) => a + x.c, 0) + (s.length - new Set(s.map(x => x.type)).size) * 1.5;
    if (s.length && (!best || sc < best.sc)) best = { s, sc, n };
  }
  arma.sel = new Set(best?.s.map(x => x.id) || []); return best?.n || 0;
}
const fija = a => a.some(x => /todas (las|son)|ningun[ao]|anteriores|^\W*(solo\s+)?[a-e]\)?\s*(,|y|e)\s*[a-e]\b|\b(solo\s+)?(I|II|III|IV)\b(?=\s*(,|y|\.|$))/i.test(x));
function armarEnsayo() {
  const v = vistas(), sel = baraja(aptos().filter(x => arma.sel.has(x.id))), max = Math.max(...sel.flatMap(x => preg(x, v).map(q => q.a.length))), dv = [];
  // desarrollo: se reparte entre los textos, de a una por texto
  for (const c = baraja(sel).map(b => [b, baraja(pdev(b, v))]); dv.length < arma.dev && c.some(x => x[1].length);) for (const [b, l] of c) if (l.length && dv.length < arma.dev) dv.push([b.id, l.shift()]);
  const tx = sel.filter(b => b.qs.length || dv.some(x => x[0] === b.id)); dv.sort((a, b) => tx.findIndex(x => x.id === a[0]) - tx.findIndex(x => x.id === b[0]));
  if (tx.some(x => preg(x, v).some(q => q.a.length !== max))) return toast('Los textos elegidos mezclan preguntas de distinta cantidad de alternativas. Usa solo textos con la misma cantidad.');
  const n = tx.reduce((a, x) => a + preg(x, v).length, 0); if (n > 120) return toast('La hoja admite hasta 120 preguntas. Quita algún texto.');
  const qid = {}, g = tx.map(b => ({ b, q: baraja(preg(b, v)).map(q => { const p = arma.mix && !fija(q.a) ? baraja(q.a.map((_, i) => i)) : null, id = uid(); qid[id] = q.id; return { k: 'q', id, q: q.q, a: p ? p.map(i => q.a[i]) : q.a, ok: p ? p.indexOf(q.ok) : q.ok, sk: q.sk, ju: q.ju || '', ...(p ? { pb: baraja(p.map((_, i) => i)) } : {}) }; }) }));
  const base = g.flatMap(x => x.q.map(q => q.id)); let ob = null, bs = 1e9; // de varias mezclas, la que deja menos preguntas iguales en el mismo lugar
  for (let i = 0; i < 60; i++) { const s = baraja(g).map(x => [x.b.id, baraja(x.q).map(q => q.id)]), pl = s.flatMap(x => x[1]), c = pl.filter((x, j) => x === base[j]).length; if (c < bs) { bs = c; ob = s.flatMap(x => [x[0], ...x[1]]); } }
  const rows = dv.map(([tid, d]) => { const id = uid(); qid[id] = d.id; return { id, tid, sk: d.sk, q: d.q, esp: d.esp, max: Math.min(MAXD, d.max), crit: d.crit || '' }; });
  const id = uid(), ult = tests().find(x => x.id !== 'ejemploprueba' && (x.prof || x.cole)) || {}, title = arma.title.trim() || `Ensayo ${arma.ens} ${tests().filter(t => t.ens === arma.ens).length + 1}`, m = { title, prof: ult.prof || '', cole: ult.cole || '', logo: ult.logo || '', subject: 'Lengua y Literatura' };
  // si los renglones no caben en el reverso, se acortan un poco
  const pag = () => OMR.sheetPages({ ...blank(), ...m, code: 1, devB: false, forms: arma.forms, nQ: n, items: [{ type: 'alt', n, opt: max, title: 'Comprensión de lectura' }], dev: rows.map((r, i) => ({ max: r.max, esp: r.esp, name: `${rows.length > 1 ? i + 1 + '. ' : ''}${r.q.replace(/\s+/g, ' ')}` })) }).length; let corto = false;
  while (pag() > 2 && rows.some(r => r.esp > 3)) { corto = true; rows.forEach(r => { if (r.esp > 3) r.esp--; }); }
  const ev = { ...m, paper: tests().map(x => get('e-' + x.id)?.ev?.paper).find(Boolean) || 'oficio', ens: arma.ens, forms: arma.forms, mix: arma.mix, ob, items: [{ id: uid(), type: 'alt', title: 'Comprensión de lectura', ins: '', pts: 1, opt: max, cols: 2, parts: g.flatMap(({ b, q }) => [{ k: 'txt', tid: b.id, tt: b.type, title: b.title, src: b.src, body: b.body, cols: b.verse ? 1 : 2, verse: b.verse, num: true, ...(b.img ? { img: b.img, iw: b.iw || 'L' } : {}) }, ...q]) }, ...(rows.length ? [{ id: uid(), type: 'dev', title: 'Desarrollo', ins: 'Escribe tu respuesta en la hoja de respuestas.', pts: 1, parts: [], rows }] : [])] };
  change([['t-' + id, { ...blank(), ...m, id, at: Date.now(), ev: 1, ens: arma.ens, code: codigo(), courses: cursosA(), items: [], nQ: 0, devB: false, qid }], ['e-' + id, { id, ev }]]);
  arma.sel = new Set(); arma.title = ''; location.hash = `p-${id}-elaborar`; if (corto) setTimeout(() => toast('Acorté los renglones del desarrollo para que quepan en el reverso de la hoja.'), 80);
}
Object.assign(act, {
  irEns() { dlg.close(); location.hash = 'ensayos-armar'; },
  async bkEj() { try { const r = await fetch('plantilla-ensayos.xlsx'); if (!r.ok) throw 0; cargarBanco(await r.arrayBuffer()); } catch { toast('No se pudo abrir el ejemplo. Revisa tu conexión.'); } },
  bkVer(b) { const x = get('b-' + b.dataset.id), g = logoOf(x.img); dlg.innerHTML = `<h1>${h(x.title)}</h1><p class="s">${h([x.code, x.src, x.type, x.level].filter(Boolean).join(' · '))}</p>${g ? `<img alt="Imagen del texto" style="max-width:100%;max-height:340px;background:#fff" src="data:image/jpeg;base64,${g.d}">` : ''}<div class="row" style="margin:8px 0"><label class="btn" for="bkI">${g ? 'Cambiar imagen' : 'Agregar imagen'}</label><input type="file" id="bkI" accept="image/*" data-c="bkImg" data-id="${x.id}" hidden>${g ? `<button class="lnk" data-a="bkNoImg" data-id="${x.id}">Quitar imagen</button>` : ''}</div><p style="white-space:pre-line">${h(x.body)}</p><h2>${x.qs.length} preguntas</h2>${x.qs.map((q, i) => `<p><b>${i + 1}. ${h(q.q)}</b> <span class="tag">${q.sk}</span><br>${q.a.map((a, k) => `${k === q.ok ? '<b>✓ ' : ''}${L[k]}) ${h(a)}${k === q.ok ? '</b>' : ''}`).join('<br>')}${q.ju ? `<br><span class="s">Justificación: ${h(q.ju)}</span>` : ''}</p>`).join('')}${x.ds?.length ? `<h2>${x.ds.length} de desarrollo</h2>${x.ds.map((q, i) => `<p><b>${i + 1}. ${h(q.q)}</b> <span class="tag">${q.sk}</span><br>${pt(Math.min(MAXD, q.max))} puntos, ${q.esp} renglones.${q.crit ? ` Respuesta esperada: ${h(q.crit)}` : ''}</p>`).join('')}` : ''}<p class="s">Para corregir el texto o las preguntas, cambia tu Excel y vuelve a cargarlo.</p><div class="row"><button data-a="closeD">Cerrar</button><button class="lnk" data-a="bkDel" data-id="${x.id}">Eliminar del banco</button></div>`; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; },
  bkNoImg(b) { const x = { ...get('b-' + b.dataset.id) }, i = x.img; delete x.img; put('b-' + x.id, x); limpiaImg([i]); act.bkVer(b); render(); },
  async bkDel(b) { const x = get('b-' + b.dataset.id); if (!await ask(`Se eliminará «${x.title}» del banco. Los ensayos que ya lo usan y sus resultados se mantienen.`, 'Eliminar')) return; del('b-' + x.id); limpiaImg([x.img]); arma.sel.delete(x.id); dlg.close(); render(); },
  arAuto() { const n = elegir(); render(); toast(n ? `Elegí textos con ${n} preguntas en total` : 'No hay textos para elegir.'); },
  arOk: armarEnsayo,
  vtx(b) { verTexto(b.dataset.id); }, vtRep(b) { arma.sel.add(b.dataset.id); arma.cs = [vt.c]; if (vt.ens) arma.ens = vt.ens; dlg.close(); location.hash = 'ensayos-armar'; }
});
const limpiaImg = l => l.filter(i => i && get('g-' + i) && !all('').some(d => JSON.stringify(d).includes(`"${i}"`))).forEach(i => del('g-' + i));
Object.assign(chg, {
  async banco(e) { const f = e.files[0]; e.value = ''; if (f) cargarBanco(await f.arrayBuffer()); },
  async bkImg(e) { const f = e.files[0]; if (!f) return; try { const i = await addLogo(f, 1400, 1400), x = get('b-' + e.dataset.id); put('b-' + x.id, { ...x, img: i, iw: x.iw || 'L' }); act.bkVer(e); render(); } catch { toast('No se pudo abrir esa imagen. Prueba con un PNG o JPG.'); } },
  arE(e) { const k = e.dataset.k; arma[k] = k === 'forms' || k === 'meta' || k === 'dev' ? +e.value : e.value; if (k === 'ens') arma.meta = e.value === 'PAES' ? 65 : 30; if (k !== 'title') render(); },
  arK(e) { arma[e.dataset.k] = e.checked; render(); }, arC(e) { arma.cs = [...main.querySelectorAll('[data-c=arC]:checked')].map(x => x.value); render(); },
  arT(e) { e.checked ? arma.sel.add(e.value) : arma.sel.delete(e.value); render(); },
  vt(e) { vt[e.dataset.k] = e.value; if (e.dataset.k === 'c') vt.n = ''; render(); },
  lim(e) { const l = lim(); l[e.dataset.k] = Math.round(num(e.value, l[e.dataset.k])); if (!(l.rep > 0 && l.rep < l.ref && l.ref <= 100)) { render(); return toast('El límite para repetir debe ser menor que el de logrado.'); } put('o-ens', l); render(); }
});
