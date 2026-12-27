/* ================= Lo que comparten el editor de pruebas y el de guías =================
   Campos, deshacer, pegado desde Word, vista previa y acciones comunes. Cada editor agrega después:
   faltas(), alistar(), panel(), ver(), flush() y sus propias acciones en «act». */
const $ = (s, e = document) => e.querySelector(s), clone = x => JSON.parse(JSON.stringify(x)), app = parent[document.body.dataset.app];
const ed = $('#ed'), main = $('#main'), pages = $('#pages'), sc = $('#sc');
let ev, over = false, open = { i: -1, p: null }, vista = 'prueba', zoom = 0, foco = '', hist = [], ultimo = '', tm = 0;
const get = p => p.split('.').reduce((o, k) => o?.[k], ev);
const set = (p, v) => { const k = p.split('.'), l = k.pop(); k.reduce((o, x) => o[x], ev)[l] = v; };
const MAXI = +document.body.dataset.max; // cantidad máxima de ítems
verImg = app.img;
let gt = 0;
const guardar = () => { clearTimeout(gt); gt = setTimeout(flush, 900); };
function foto0() { hist.push(JSON.stringify(ev)); if (hist.length > 40) hist.shift(); $('#undo').disabled = false; }
function toast(m, des) { const t = $('#toast'); t.innerHTML = `<span>${esc(m)}</span>${des ? '<button data-a="undo">Deshacer</button>' : ''}`; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 6000); }
function cambiar(fn, irA) { foto0(); ultimo = ''; fn(); alistar(); guardar(); pintar(irA); ver(); }

/* ---------- campos ---------- */
const R = (p, lab, ph = '', cl = '', multi = 1) => `<div class="fld">${lab ? `<span>${lab}</span>` : ''}<div class="rt ${cl}" contenteditable="true" role="textbox" ${multi ? 'aria-multiline="true" data-m="1"' : ''} aria-label="${esc(lab || ph)}" data-p="${p}" data-ph="${esc(ph)}">${rich(get(p))}</div></div>`;
const I = (p, lab, x = '') => `<label>${lab}<input data-p="${p}" value="${esc(get(p))}" ${x}></label>`;
const S = (p, lab, op) => `<label>${lab}<select data-p="${p}" data-r="1">${op.map(([v, t]) => `<option value="${v}" ${String(get(p)) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
const K = (p, lab) => `<label class="ck"><input type="checkbox" data-p="${p}" data-r="1" ${get(p) ? 'checked' : ''}>${lab}</label>`;
const B = (a, t, x = '', c = '') => `<button type="button" class="${c}" data-a="${a}" ${x}>${t}</button>`;
const mueve = (l, k, n, q) => `${B('up', '↑', `data-l="${l}" data-k="${k}" aria-label="Subir ${q}" title="Subir" ${k ? '' : 'disabled'}`, 'ic')}${B('down', '↓', `data-l="${l}" data-k="${k}" aria-label="Bajar ${q}" title="Bajar" ${k < n - 1 ? '' : 'disabled'}`, 'ic')}`;
const quita = (l, k, q, off) => B('rm', '✕', `data-l="${l}" data-k="${k}" aria-label="Eliminar ${q}" title="Eliminar" ${off ? 'disabled' : ''}`, 'ic');
const copia = (l, k, q) => B('dup', '⧉', `data-l="${l}" data-k="${k}" aria-label="Duplicar ${q}" title="Duplicar"`, 'ic');
const imagen = (p, lados) => `<div class="row"><label class="btn" tabindex="0">${get(p).img ? 'Cambiar imagen' : 'Agregar imagen'}<input type="file" accept="image/*" data-img="${p}" hidden></label>${get(p).img ? `<select data-p="${p}.iw" data-r="1" aria-label="Tamaño de la imagen" style="width:auto;margin:0">${[['S', 'Pequeña'], ['M', 'Mediana'], ['L', 'Grande']].map(([v, t]) => `<option value="${v}" ${get(p).iw === v ? 'selected' : ''}>${t}</option>`).join('')}</select>${lados ? `<select data-p="${p}.lad" data-r="1" aria-label="Lugar de la imagen" style="width:auto;margin:0">${[['', 'Centrada'], ['i', 'A la izquierda del texto'], ['d', 'A la derecha del texto']].map(([v, t]) => `<option value="${v}" ${(get(p).lad || '') === v ? 'selected' : ''}>${t}</option>`).join('')}</select>` : ''}${B('noimg', 'Quitar imagen', `data-l="${p}"`, 'lnk')}` : ''}</div>`;

/* ---------- panel izquierdo ---------- */
const marca = W => p => W.some(w => w.p.startsWith(p)) ? '<i class="dot" title="Falta completar algo"></i>' : '';
function pintar(irA) {
  const y = ed.scrollTop, W = faltas(), mal = marca(W);
  main.innerHTML = panel(W, mal); ed.scrollTop = y; if (irA) enfocar(irA); $('#papel').value = ev.paper; $('#facil').checked = ev.easy;
}
/* Al escribir se actualizan solo los resúmenes, sin tocar el campo activo */
function resumenes() {
  const W = faltas(), t = document.createElement('template'); t.innerHTML = panel(W, marca(W)); const q = '.hd>button:first-child,.vivo', a = main.querySelectorAll(q), b = t.content.querySelectorAll(q);
  if (a.length === b.length) a.forEach((e, i) => { if (e.innerHTML !== b[i].innerHTML) e.innerHTML = b[i].innerHTML; });
}
function enfocar(p) {
  const e = main.querySelector(`[data-p="${p}"]`); if (!e) return; e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'center' });
  if (e.isContentEditable) { const s = getSelection(); s.selectAllChildren(e); s.collapseToEnd(); }
}
function irA(p) { const k = p.split('.'); open = k[0] === 'items' ? { i: +k[1], p: k[2] === 'parts' ? +k[3] : null } : { i: -1, p: null }; pintar(p); marcar(); }

/* ---------- vista previa ---------- */
const luego = () => { clearTimeout(tm); tm = setTimeout(() => { ver(); resumenes(); }, 280); };
let gen = 0;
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
  if (t.dataset.r) { set(p, t.type === 'checkbox' ? t.checked : /opt$|cols$|just$|\.an$|^forms$/.test(p) ? +t.value : t.value); const m = p.match(/^(items\.\d+)\.opt$/); if (m) get(m[1]).parts.forEach(q => { if (q.k === 'q') { while (q.a.length < +t.value) q.a.push(''); q.a.length = +t.value; if (q.ok >= +t.value) q.ok = null; } }); if (p === 'forms' && ev.forms > 1 && !ev.ob?.length) ev.ob = ev.items.flatMap(it => it.parts.map(x => x.tid || x.id)).reverse(); alistar(); pintar(); ver(); guardar(); return; }
  if (t.isContentEditable) { const v = leer(t); if (!plain(v) && !v.includes('\n')) t.innerHTML = ''; set(p, v); } else set(p, t.type === 'number' ? Math.max(0, +t.value || 0) : t.value);
  alistar(); guardar(); luego();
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
  if (m?.[3] === 'rows' && +m[4] === get(m[1]).rows.length - 1 && /^(vf|sec|aut)$/.test(get(m[1]).type)) return act.addr();
  if (sig) enfocar(sig.dataset.p);
});
main.addEventListener('focusin', e => { if (e.target.dataset.p) { foco = e.target.dataset.p; marcar(); } });

/* ---------- acciones ---------- */
const act = {
  open: d => { const i = +d.i; open = { i: open.i === i ? -2 : i, p: null }; if (open.i >= 0 && ev.items[i].type === 'alt' && ev.items[i].parts.length === 1) open.p = 0; pintar(); main.querySelector('.card.on')?.scrollIntoView({ block: 'nearest' }); if (open.i >= 0) { foco = `items.${i}.title`; marcar(); } },
  part: d => { open.p = open.p === +d.j ? null : +d.j; pintar(); if (open.p != null) { foco = `items.${open.i}.parts.${open.p}.q`; marcar(); } },
  addq: () => { const it = ev.items[open.i], j = it.parts.length; cambiar(() => { it.parts.push(nuevo.q(it.opt)); open.p = j; }, `items.${open.i}.parts.${j}.q`); },
  addr: () => { const it = ev.items[open.i], j = it.rows.length; if (it.type === 'sec' && j > 8 || it.type === 'par' && j + it.ext.length > 9) return; cambiar(() => it.rows.push(nuevo[it.type]()), `items.${open.i}.rows.${j}.${{ par: 'c', sec: 't' }[it.type] || 'q'}`); },
  addx: () => { const it = ev.items[open.i]; cambiar(() => it.ext.push({ id: uid(), d: '' }), `items.${open.i}.ext.${it.ext.length}.d`); },
  addcr: d => cambiar(() => { const r = get(d.l); r.rows.push({ c: '', d: r.lv.map(() => '') }); }, `${d.l}.rows.${get(d.l).rows.length}.c`),
  mix: () => cambiar(() => ordenar(ev.items[open.i], true)),
  vf: d => cambiar(() => { ev.items[open.i].rows[+d.k].ok = d.v; }),
  up: d => mover(d, -1), down: d => mover(d, 1),
  dup: d => cambiar(() => { const l = get(d.l), k = +d.k, c = clone(l[k]), z = c.jt && l[k + 1]?.jt === c.jt ? k + 2 : k + 1; delete c.jt; delete c.an; if (d.l === 'items') { const m = {}; [...(c.rows || []), ...(c.ext || [])].forEach(r => { if (r.id) r.id = m[r.id] = uid(); }); c.id = uid(); c.parts.forEach(x => { if (x.id) x.id = uid(); }); if (c.ord) c.ord = c.ord.map(x => m[x]); if (l.length >= MAXI) return; open = { i: z, p: null }; } else { if (c.id) c.id = uid(); if (d.l.endsWith('parts')) open.p = k + 1; } l.splice(z, 0, c); }),
  rm: d => { cambiar(() => { get(d.l).splice(+d.k, 1); if (d.l === 'items') open = { i: -2, p: null }; else if (d.l.endsWith('parts')) open.p = null; }); toast('Eliminado', true); },
  noimg: d => cambiar(() => { delete get(d.l).img; }), nologo: () => cambiar(() => { ev.logo = ''; }),
  undo: () => { if (!hist.length) return; ev = JSON.parse(hist.pop()); ultimo = ''; $('#undo').disabled = !hist.length; $('#toast').hidden = true; if (open.i >= ev.items.length) open = { i: -2, p: null }; alistar(); guardar(); pintar(); ver(); },
  cerrar: () => $('#dp').close(),
  pegarOk: () => { const l = leerPegado($('#pt').value); if (!l.length) return; const it = ev.items[open.i], v = it.parts.length === 1 && it.parts[0].k === 'q' && !plain(it.parts[0].q); $('#dp').close(); cambiar(() => { if (v) it.parts = []; it.opt = Math.max(it.parts.some(p => p.k === 'q') ? it.opt : 2, ...l.map(q => q.a.length)); it.parts.push(...l); it.parts.forEach(q => { if (q.k === 'q') while (q.a.length < it.opt) q.a.push(''); }); open.p = null; }); toast(`${pl(l.length, 'pregunta')} agregada${l.length === 1 ? '' : 's'}`, true); },
  zin: () => { zoom = Math.min(2, (zoom || pages.style.zoom * 1) + .15); ajustar(); }, zout: () => { zoom = Math.max(.3, (zoom || pages.style.zoom * 1) - .15); ajustar(); }, zfit: () => { zoom = 0; ajustar(); },
  pegar: () => { $('#pt').value = ''; $('#pr').textContent = ''; $('#dp').showModal(); },
  fmt: d => { document.execCommand('styleWithCSS', false, false); document.execCommand(d.c); }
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
