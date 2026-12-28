{
'use strict';
const $ = s => document.querySelector(s), main = $('#main'), dlg = $('#dlg'), L = OMR.L;
const h = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const nf = (v, d = 1) => v == null ? '–' : Number(v).toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d });
const pt = v => Number(v).toLocaleString('es-CL', { maximumFractionDigits: 2 });
const pc = v => Math.round(v * 100) + '\u00a0%';
const uid = () => Math.random().toString(36).slice(2, 10);
const today = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
const num = (v, d) => { const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : d; };
const clone = o => JSON.parse(JSON.stringify(o));
const opt = (v, t, s) => `<option value="${h(v)}"${v === s ? ' selected' : ''}>${h(t)}</option>`;

/* ================= Datos en este dispositivo (IndexedDB) =================
   Cada elemento se guarda con su hora de cambio. Los resultados van por estudiante,
   así dos equipos pueden corregir el mismo curso a la vez y luego juntarse. */
let docs = {}, meta = {}, idb = null, bad = '', clockMax = 0, link = '', writes = 0;
const KEY = /^(?:[ctgebonu]-[\w]+|r-[\w]+-[\w]+\|\d{1,2})$/;
const tx = (st, mode, fn) => new Promise((ok, no) => { const t = idb.transaction(st, mode), r = fn(t.objectStore(st)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); });
const conf = { get: k => tx('conf', 'readonly', s => s.get(k)), set: (k, v) => tx('conf', 'readwrite', s => v == null ? s.delete(k) : s.put(v, k)) };
function openDb() {
  return new Promise((ok, no) => {
    const r = indexedDB.open('lapiz-mina', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('items', { keyPath: 'k' }); r.result.createObjectStore('conf'); };
    r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error);
  });
}
function apply(k, v, ts) {
  meta[k] = ts; clockMax = Math.max(clockMax, ts);
  if (k[0] === 'r') {
    const [id, n] = k.split('|'), [, t, c] = id.split('-'), d = docs[id] || { t, c, res: {} }, res = { ...d.res };
    if (v) res[n] = v; else delete res[n];
    docs[id] = { ...d, res };
  } else if (v) docs[k] = v; else delete docs[k];
}
async function keep(list) {
  writes++; sync();
  try { await tx('items', 'readwrite', s => { for (const [k, v, ts] of list) s.put({ k, v, ts }); }); bad = ''; }
  catch { bad = 'No se pudo guardar. Descarga un respaldo'; }
  writes--; sync();
}
function change(pairs) {
  const l = pairs.map(([k, v]) => { const ts = Math.max(Date.now(), clockMax + 1); v = v ? clone(v) : null; apply(k, v, ts); return [k, v, ts]; });
  if (l.length) { keep(l); Link.push(l); }
}
const get = id => docs[id];
const all = k => Object.keys(docs).filter(i => i.startsWith(k)).map(i => docs[i]);
const tests = () => all('t-').sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.at - a.at);
const courses = () => all('c-').sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
const T = id => get('t-' + id), C = id => get('c-' + id);
function results(t, cid) { return Object.values(get(`r-${t.id}-${cid}`)?.res || {}).sort((a, b) => a.n - b.n); }
function put(id, v) { change(id[0] === 'r' ? Object.entries(v.res || {}).map(([n, r]) => [`${id}|${n}`, r]) : [[id, v]]); }
function putRes(t, cid, n, r) { change([[`r-${t.id}-${cid}|${n}`, r]]); }
function del(id) { if (id[0] === 'r') { change(Object.keys(docs[id]?.res || {}).map(n => [`${id}|${n}`, null])); delete docs[id]; } else change([[id, null]]); }
function sync() { const n = Link.count(); $('#sync').textContent = bad || (writes ? 'Guardando…' : 'Guardado') + (link ? n ? ` · ${n} ${n === 1 ? 'equipo conectado' : 'equipos conectados'}` : ' · sin otro equipo a la vista' : ''); const e = $('#linkSt'); if (e) e.textContent = linkText(); }
let dirty = 0;
function refresh() { clearTimeout(dirty); dirty = setTimeout(() => { if (dlg.open || stream || main.contains(document.activeElement) && document.activeElement.matches('input,textarea,select')) return refresh(); render(); }, 400); }

/* ================= Sincronización directa entre equipos =================
   Todos los equipos comparten una clave. De ella salen (a) el nombre con que se encuentran en el
   servidor de contacto y (b) la llave AES con que se cifra todo: el servidor nunca ve ninguna de las dos. */
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', SLOTS = 5;
const newCode = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => ABC[b & 31]).join('');
const cleanCode = s => { const m = String(s).toUpperCase().replace(/^.*#VINCULAR-/, '').replace(/[^A-Z0-9]/g, ''); return m.length === 16 && [...m].every(c => ABC.includes(c)) ? m : ''; };
const Link = {
  peer: null, conns: new Map(), slot: 0, key: null, name: '', gen: 0, timer: 0, state: '',
  count() { return new Set([...this.conns.values()].filter(c => c.ready).map(c => c.peer)).size; },
  async start(code) {
    this.stop(); link = code || ''; if (!link) return sync(); const gen = this.gen;
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(link), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('lapiz-mina-v1'), iterations: 200000 }, base, 384));
    const key = await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']);
    if (gen !== this.gen) return;
    this.key = key; this.name = 'lapizmina-' + [...bits.slice(0, 16)].map(b => b.toString(16).padStart(2, '0')).join(''); this.slot = 0; this.open(gen);
    this.timer = setInterval(() => { if (!document.hidden) this.peer && !this.peer.destroyed ? this.peer.open ? this.dial() : this.peer.disconnected && this.peer.reconnect() : this.open(gen); }, window.__LINK_MS || 12000);
  },
  stop() { this.gen++; clearInterval(this.timer); this.conns.clear(); this.peer?.destroy(); this.peer = null; this.state = ''; },
  open(gen) {
    if (gen !== this.gen || !navigator.onLine) { this.state = 'net'; return sync(); }
    const p = this.peer = new Peer(`${this.name}-${this.slot}`, { debug: 0, ...(window.__PEER || {}) });
    p.on('open', () => { if (gen !== this.gen) return; this.state = 'ok'; this.dial(); sync(); });
    p.on('connection', c => this.wire(c));
    p.on('error', e => {
      if (gen !== this.gen || e.type === 'peer-unavailable') return;
      if (e.type === 'unavailable-id') { p.destroy(); this.slot = (this.slot + 1) % SLOTS; setTimeout(() => this.open(gen), this.slot ? 50 : 8000); }
      else { this.state = 'net'; sync(); }
    });
  },
  dial() { for (let i = 0; i < SLOTS; i++) { const id = `${this.name}-${i}`, old = this.conns.get(id); if (i === this.slot || old?.ready || old && Date.now() - old.at < 20000) continue; old?.close(); this.wire(this.peer.connect(id, { reliable: true, serialization: 'binary' })); } },
  wire(c) {
    if (!c) return; const gen = this.gen; c.at = Date.now(); const prev = this.conns.get(c.peer); if (!prev?.ready) this.conns.set(c.peer, c);
    c.on('open', () => { if (gen !== this.gen) return c.close(); this.send(c, { t: 'idx', m: meta }); });
    const bye = () => { c.ready = false; if (this.conns.get(c.peer) === c) this.conns.delete(c.peer); sync(); };
    c.on('close', bye); c.on('error', bye);
    let q = Promise.resolve(); c.on('data', d => { q = q.then(() => gen === this.gen && this.recv(c, d)).catch(() => c.close()); });
  },
  async send(c, o) {
    if (!c.open) return; const iv = crypto.getRandomValues(new Uint8Array(12)), e = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, new TextEncoder().encode(JSON.stringify(o))));
    const b = new Uint8Array(12 + e.length); b.set(iv); b.set(e, 12); if (c.open) c.send(b.buffer);
  },
  async recv(c, d) { // descifrar con éxito prueba que el otro equipo tiene la clave
    const b = new Uint8Array(d.buffer ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) : d), o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, this.key, b.slice(12))));
    if (!c.ready) { c.ready = true; this.conns.set(c.peer, c); sync(); }
    if (o.t === 'idx') {
      let l = [], n = 0;
      for (const [k, ts] of Object.entries(meta)) if (ts > (o.m[k] || 0)) { const e = [k, val(k), ts]; l.push(e); n += JSON.stringify(e).length; if (n > 150000) { await this.send(c, { t: 'set', e: l }); l = []; n = 0; } }
      if (l.length) await this.send(c, { t: 'set', e: l });
    } else if (o.t === 'set') {
      const l = o.e.filter(([k, v, ts]) => KEY.test(k) && (v === null || typeof v === 'object') && typeof ts === 'number' && ts > (meta[k] || 0));
      l.forEach(([k, v, ts]) => apply(k, v, ts)); if (l.length) { await keep(l); refresh(); }
    }
  },
  push(l) { for (const c of new Set(this.conns.values())) if (c.ready) this.send(c, { t: 'set', e: l }); }
};
const val = k => { if (k[0] !== 'r') return docs[k] || null; const [id, n] = k.split('|'); return docs[id]?.res[n] || null; };
const linkText = () => { const n = Link.count(); return n ? `Conectado con ${n} ${n === 1 ? 'equipo' : 'equipos'}. Los cambios pasan al instante.` : Link.state === 'net' ? 'Sin conexión para buscar otros equipos. Se reintenta solo.' : 'Buscando tus otros equipos. Deben tener la app abierta y con internet.'; };
async function setLink(code) { await conf.set('link', code || null); await Link.start(code); }

/* Ofrecer guardar o compartir un archivo: en el celular abre el menú del sistema (LocalSend, WhatsApp, imprimir…) */
const MIME = { pdf: 'application/pdf', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', json: 'application/json', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
async function save(filename, data) {
  filename = filename.replace(/[\\/:*?"<>|]+/g, '-'); const type = MIME[filename.split('.').pop()], f = new File([data], filename, { type });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast('Archivo descargado: ' + filename);
}

/* ================= Utilidades de interfaz ================= */
let toastT;
function toast(s, undo) {
  const t = $('#toast'); t.textContent = s; t.hidden = false;
  if (undo) { const b = document.createElement('button'); b.textContent = 'Deshacer'; b.onclick = () => { t.hidden = true; undo(); }; t.append(b); }
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, undo ? 8000 : 3500);
}
function ask(msg, ok, alt) {
  return new Promise(res => {
    const d = document.createElement('dialog'); d.style.maxWidth = '440px';
    d.innerHTML = `<p>${h(msg)}</p><div class="row"><button class="pri" value="1">${h(ok)}</button><button value="">${h(alt || 'Cancelar')}</button></div>`;
    document.body.append(d); d.onclick = e => { if (e.target.tagName === 'BUTTON') d.close(e.target.value); };
    d.onclose = () => { d.remove(); res(!!d.returnValue); }; d.showModal();
  });
}
const ai = null;
const bubbles = (lab, on, key, act, d = '', al) => `<span class="bb">${lab.map((x, i) => [L[al ? al[i] : i], x]).map(([c, x]) => `<button type="button" data-a="${act}" data-v="${c}" ${d} aria-label="Opción ${x}" aria-pressed="${on.includes(c)}" class="${on.includes(c) ? 'on' : ''} ${key.includes(c) ? 'key' : ''}">${x}</button>`).join('')}</span>`;
/* Formas de un ensayo: las respuestas se guardan siempre en el orden de la forma A, aunque la hoja sea la B.
   orden(t, f)[lugar en la hoja] = pregunta de la forma A; alter(t, f, q)[círculo impreso] = alternativa de la forma A. */
const orden = (t, f) => t.ofs?.[f] || Array.from({ length: t.nQ }, (_, i) => i);
const alter = (t, f, q) => t.oas?.[f]?.[q] || null;
const nf_ = t => t.ofs ? 1 : t.forms; // formas con pauta propia
function aBase(t, r) {
  if (!t.ofs?.[r.f]) return r; const a = Array(t.nQ).fill('-'), dub = [];
  orden(t, r.f).forEach((q, p) => { const c = r.a[p] || '-', al = alter(t, r.f, q), k = L.indexOf(c); a[q] = al && k >= 0 ? L[al[k]] ?? '-' : c; if (r.dub?.includes(p)) dub.push(q); });
  return { ...r, a: a.join(''), dub };
}
function aHoja(t, r) {
  if (!t.ofs?.[r.f]) return r; const a = [], dub = [];
  orden(t, r.f).forEach((q, p) => { const c = r.a[q] || '-', al = alter(t, r.f, q), k = L.indexOf(c); a[p] = al && k >= 0 ? L[al.indexOf(k)] : c; if (r.dub?.includes(q)) dub.push(p); });
  return { ...r, a: a.join(''), dub };
}
const otraForma = (t, r, f) => aBase(t, { ...aHoja(t, r), f });
const enB = (t, q) => t.ofs ? `<span class="s nb">B: ${t.ofs[1].indexOf(q) + 1}</span>` : '';
const show = (k, i) => [...k].map(c => i.lab[L.indexOf(c)] ?? '?').join(' o ');
const secHead = (t, i) => i.first && t.items?.length > 1 ? `<h2 class="sec">${h(i.it.title || OMR.TYPES[i.it.type].name)}</h2>` : '';
const courseSel = (t, cid, all) => `<label>Curso<select id="cursoSel" data-c="curso">${all ? opt('', 'Todos los cursos', cid || '') : ''}${t.courses.map(i => C(i)).filter(Boolean).map(c => opt(c.id, c.name, cid)).join('')}</select></label>`;

/* Logo: se guarda una sola vez, reducido, aunque lo usen muchas pruebas */
const logoOf = id => { const g = id && get('g-' + id); return g && /^[A-Za-z0-9+/=]+$/.test(g.d) && g.w > 0 && g.h > 0 ? g : null; };
async function loadImg(src) { const i = new Image(); i.src = src; await i.decode(); return i; }
async function logoEl(id) { const g = logoOf(id); if (!g) return null; try { return { ...g, el: await loadImg('data:image/jpeg;base64,' + g.d) }; } catch { return null; } }
async function addLogo(file, mw = 480, mh = 320) {
  const u = URL.createObjectURL(file);
  try {
    const i = await loadImg(u), W = i.naturalWidth || 300, H = i.naturalHeight || 300, k = Math.min(1, mw / W, mh / H), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height);
    const d = c.toDataURL('image/jpeg', .9).split(',')[1]; let n = 5381; for (let j = 0; j < d.length; j++) n = (n * 33 ^ d.charCodeAt(j)) >>> 0;
    const id = n.toString(36) + d.length.toString(36); if (!get('g-' + id)) put('g-' + id, { d, w: c.width, h: c.height }); return id;
  } finally { URL.revokeObjectURL(u); }
}
const logoBox = id => { const g = logoOf(id); return `${g ? `<img alt="Logo del establecimiento" src="data:image/jpeg;base64,${g.d}">` : ''}<label class="btn" for="logoF">${g ? 'Cambiar logo' : 'Agregar logo'}</label>${g ? '<button type="button" class="lnk" data-a="noLogo">Quitar logo</button>' : ''}`; };

/* El establecimiento y el logo del curso mandan sobre los de la prueba */
const conCurso = (t, c) => ({ ...t, cole: c?.cole || t.cole, logo: c?.logo || t.logo });
const coleBox = (cole, logo) => `<label>Establecimiento (opcional)<input id="c_cole" maxlength="60" value="${h(cole)}"></label><div><b class="s">Logo del establecimiento (opcional)</b><input type="hidden" id="f_logo" value="${h(logo)}"><input type="file" id="logoF" accept="image/*" data-c="logo" hidden><div class="row" id="logoB" style="margin-top:4px">${logoBox(logo)}</div></div>`;

/* ================= Pantallas ================= */
let cur = {}, selCourse = '', selForm = 0;
const cidOf = t => t.courses.includes(selCourse) && C(selCourse) ? selCourse : t.courses.find(i => C(i)) || '';
function route() { const p = (location.hash.slice(1) || 'pruebas').split('-'); return { v: p[0], id: p[1], tab: p[2] }; }
function render() {
  lbGuarda(); const r = route(); if (stream && !(r.v === 'p' && r.tab === 'escanear')) stopCam();
  cur = r; const fr = $('#elab'), enG = r.v === 'guia' && G(r.id), enEd = enG || r.v === 'p' && r.tab === 'elaborar' && T(r.id)?.ev;
  if (fr) { if (enEd && fr.dataset.id === r.id && (enG || get('e-' + r.id))) { $('#edT').textContent = enG ? enG.title || 'Guía sin nombre' : T(r.id).title; fr.contentWindow.abrir?.(); return sync(); } try { fr.contentWindow.flush?.(); } catch {} }
  document.body.classList.toggle('ed', !!enEd);
  const nav = r.v === 'p' ? 'pruebas' : r.v === 'c' ? 'cursos' : r.v === 'guia' ? 'guias' : r.v;
  document.querySelectorAll('nav a').forEach(a => a.classList.toggle('on', a.dataset.n === nav));
  let html;
  if (r.v === 'p' && T(r.id)) html = vTest(T(r.id), r.tab || (T(r.id).ev && !hayPauta(T(r.id)) ? 'elaborar' : 'escanear'));
  else if (r.v === 'c' && C(r.id)) html = vCourse(C(r.id));
  else if (enG) html = vGuia(enG);
  else if (r.v === 'guias' || r.v === 'guia') html = vGuias();
  else if (r.v === 'libro') html = vLibro();
  else if (r.v === 'cursos') html = vCourses();
  else if (r.v === 'datos') html = vData();
  else if (r.v === 'ensayos') html = vEns(r.id);
  else html = vHome();
  main.innerHTML = `<div class="wrap">${html}</div>`;
  if (r.v === 'p' && r.tab === 'hojas') peek(T(r.id));
  if (r.v === 'p' && (!r.tab || r.tab === 'escanear')) drawScans();
  const pk = $('#peek'); if (pk) { const t = { ...blank(), title: 'Mi primera prueba', nQ: 30, nOpt: 4, items: undefined, code: 1234 }, k = [1, 3, 0, 2, 1, 1, 3, 2, 0, 2, 3, 0]; pk.width = 918; pk.height = 1188; OMR.paint(pk.getContext('2d'), OMR.sheetOps(t, { mark: (r, i) => r.kind === 'q' && k[(r.i * 5) % 12] === i }), 1.5); }
  sync(); if (r.v === 'datos') drawQr();
}
function vHome() {
  const ts = tests();
  if (!ts.length) return `<div class="hero"><div><h1>Corrige con el celular en segundos</h1><ol class="st"><li>Agrega tu curso y crea una prueba.</li><li>Imprime las hojas de respuesta.</li><li>Escanea y revisa las notas.</li></ol><div class="row"><button class="pri" data-a="newTest">Crear una prueba</button><button data-a="demo">Ver un ejemplo</button></div></div><div class="peek"><canvas id="peek" class="sheet"></canvas></div></div>`;
  return `<div class="row sp"><h1>Pruebas</h1><button class="pri" data-a="newTest">Crear una prueba</button></div>
  <ul class="list">${ts.map(t => {
    const cs = t.courses.map(C).filter(Boolean), tot = cs.reduce((a, c) => a + c.students.length, 0), rs = cs.flatMap(c => results(t, c.id));
    const ns = rs.map(r => OMR.grade(t, r).nota).filter(x => x != null), hasKey = hayPauta(t);
    return `<li><a class="item" href="#p-${t.id}-${hasKey ? (rs.length ? 'resultados' : t.ev ? 'elaborar' : 'escanear') : t.ev ? 'elaborar' : 'pauta'}"><div><b>${h(t.title)}</b><br><span class="s">${h([t.ens && 'Ensayo ' + t.ens, t.subject, cs.map(c => c.name).join(', '), t.date.split('-').reverse().join('-')].filter(Boolean).join(' · '))}<br>${hasKey ? `${rs.length} de ${tot} corregidas` : t.ev ? 'En elaboración' : 'Falta la pauta'}</span></div>${ns.length ? `<span class="big" title="Promedio">${nf(ns.reduce((a, b) => a + b) / ns.length)}</span>` : ''}</a></li>`;
  }).join('')}</ul>${T('ejemploprueba') ? '' : '<p style="margin-top:18px"><button data-a="demo">Ver una prueba de ejemplo</button></p>'}`;
}
const TABS = [['escanear', 'Escanear'], ['resultados', 'Resultados'], ['analisis', 'Análisis'], ['pauta', 'Pauta'], ['hojas', 'Hojas'], ['ajustes', 'Ajustes']];
const hayPauta = t => t.keys.some(k => k.some(Boolean)) || !!t.ev && t.dev.some(d => d.max);
const falta = g => [g.pd && 'desarrollo', g.pj && 'justificación'].filter(Boolean).join(' y ');
function vTest(t, tab) {
  const tb = t.ev ? [['elaborar', 'Elaborar'], ...TABS] : TABS;
  if (t.ev && tab === 'elaborar') return `<div class="row edh"><h1 id="edT">${h(t.title)}</h1><div class="tabs">${tb.map(([k, n]) => `<a href="#p-${t.id}-${k}" class="${k === tab ? 'on' : ''}">${n}</a>`).join('')}</div></div>${get('e-' + t.id) || !t.nQ && !t.dev.length ? `<iframe id="elab" data-id="${t.id}" src="elaborar.html" title="Editor de la prueba"></iframe>` : '<p>Las preguntas de esta prueba aún no llegan desde tu otro equipo. Mantén la app abierta en ambos.</p>'}`;
  const vacia = t.ev && !t.nQ && !t.dev.length && tab !== 'ajustes';
  return `<h1>${h(t.title)}</h1><p class="s">${h([t.subject, `${t.nQ} preguntas`, t.dev.length ? `${t.dev.length} de desarrollo` : ''].filter(Boolean).join(' · '))}</p>
  <div class="tabs">${tb.map(([k, n]) => `<a href="#p-${t.id}-${k}" class="${k === tab ? 'on' : ''}">${n}</a>`).join('')}</div>` + (vacia ? `<p>Esta prueba aún no tiene preguntas. <a href="#p-${t.id}-elaborar">Escríbelas en Elaborar</a>.</p>` : ({ escanear: vScan, resultados: vRes, analisis: vAn, pauta: vKey, hojas: vSheets, ajustes: vCfg }[tab] || vScan)(t));
}

/* ---------- escanear ---------- */
function vScan(t) {
  const k = hayPauta(t);
  return `${k ? '' : t.ev ? `<div class="box"><b>Faltan las respuestas correctas.</b> Márcalas en <a href="#p-${t.id}-elaborar">Elaborar</a>.</div><br>` : `<div class="box"><b>Falta la pauta.</b> <a href="#p-${t.id}-pauta">Ingrésala</a> o rellena una hoja con las respuestas correctas y escanéala como pauta.</div><br>`}
  ${t.courses.some(C) ? '' : `<div class="box">Esta prueba no tiene curso. <a href="#p-${t.id}-ajustes">Asígnale uno en Ajustes</a>.</div><br>`}
  <div class="grid g2">${t.courses.some(C) ? courseSel(t, cidOf(t)) : ''}<label>Guardar como<select id="modo"><option value="alumno">Respuestas de estudiantes</option>${t.ev ? '' : '<option value="pauta">Pauta de corrección</option>'}</select></label></div>
  <div class="row" style="margin-top:14px"><button class="pri" data-a="cam" id="camBtn">Escanear en vivo</button><label class="btn" for="foto">Sacar una foto</label><input type="file" id="foto" accept="image/*" capture="environment" hidden><label class="btn" for="fotos">Subir fotos</label><input type="file" id="fotos" accept="image/*" multiple hidden></div>
  <p class="s" style="margin-top:10px">Deben verse los cuatro cuadros negros de las esquinas. Las hojas con nombre impreso se asignan solas, aunque sean de otro curso de esta prueba.</p>
  <div id="camBox"></div><p id="prog" role="status"></p><div id="scans"></div>`;
}
let stream = null, loop = 0, scans = [], last = '', lastSig = '';
const work = document.createElement('canvas');
const beep = () => { try { navigator.vibrate?.(60); } catch {} };
async function startCam() {
  const b = $('#camBtn');
  try {
    if (!navigator.mediaDevices) throw 0;
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } });
  } catch { b.hidden = true; return toast('La cámara en vivo no está disponible aquí. Usa «Sacar una foto».'); }
  if (!$('#camBox')) return stopCam();
  b.textContent = 'Detener cámara';
  $('#camBox').innerHTML = '<div class="cam"><video playsinline muted autoplay></video><div class="hint" role="status">Encuadra la hoja completa</div></div>';
  const v = $('.cam video'); v.srcObject = stream; v.play().catch(() => {}); last = ''; lastSig = '';
  const step = () => {
    if (!stream) return;
    if (v.videoWidth) {
      const r = scan(v, v.videoWidth, v.videoHeight), hint = $('.cam .hint');
      if (r.err) { last = ''; hint.textContent = msgErr(r); }
      else {
        const sig = [r.code.test, r.code.course, r.num, r.form, r.ans, r.dev].join('|');
        if (sig === lastSig) hint.textContent = 'Lista. Pasa a la siguiente hoja';
        else if (sig === last) { lastSig = sig; const c = accept(r); hint.textContent = c.msg; $('.cam').classList.add('hit'); setTimeout(() => $('.cam')?.classList.remove('hit'), 600); beep(); }
        else { last = sig; hint.textContent = 'Leyendo, no la muevas…'; }
      }
    }
    loop = setTimeout(step, 90);
  };
  step();
}
function stopCam() { clearTimeout(loop); stream?.getTracks().forEach(t => t.stop()); stream = null; const b = $('#camBox'); if (b) b.innerHTML = ''; const c = $('#camBtn'); if (c) c.textContent = 'Escanear en vivo'; }
const msgErr = r => ({ marks: r.found ? `Se ven ${Math.min(3, r.found)} de 4 esquinas. Encuadra la hoja completa` : 'Encuadra la hoja completa', code: 'Acércate un poco y evita sombras o reflejos', unknown: 'Esta hoja es de una prueba que no está en tu lista', layout: 'Esta hoja se imprimió antes de cambiar la prueba en Ajustes' })[r.err];
function scan(src, w, ht) {
  const k = Math.min(1, 2000 / Math.max(w, ht)); w = Math.round(w * k); ht = Math.round(ht * k);
  work.width = w; work.height = ht;
  const x = work.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, w, ht);
  const d = x.getImageData(0, 0, w, ht).data, me = T(cur.id);
  const r = OMR.read(OMR.toGray(d, w, ht), w, ht, c => me?.code === c.test ? me : tests().find(t => t.code === c.test));
  r.px = { d, w, h: ht }; return r;
}
async function files(list) {
  const p = $('#prog'); let i = 0, okN = 0;
  for (const f of [...list]) {
    i++; if (p.isConnected) p.textContent = `Leyendo foto ${i} de ${list.length}…`;
    await new Promise(r => setTimeout(r, 20));
    let r, bmp;
    try { bmp = await createImageBitmap(f, { imageOrientation: 'from-image' }); r = scan(bmp, bmp.width, bmp.height); bmp.close(); } catch { r = { err: 'file' }; }
    if (r.err) scans.unshift({ id: uid(), err: (r.err === 'file' ? 'No se pudo abrir la imagen' : msgErr(r)) + `. (${f.name})`, tid: cur.id }); else { accept(r); okN++; }
    drawScans();
  }
  if (p.isConnected) p.textContent = `${okN} de ${list.length} ${list.length === 1 ? 'foto leída' : 'fotos leídas'}.`;
}
/* Decide qué hacer con una hoja leída. Nunca pisa en silencio la hoja de otro estudiante. */
function accept(r) {
  const t = r.test, s = { id: uid(), tid: t.id, n: r.num, r: aBase(t, { n: r.num, f: r.form, a: r.ans, d: r.dev, dub: r.dub, ts: Date.now() }) };
  if ($('#modo')?.value === 'pauta') {
    const t2 = clone(t), k = [...s.r.a].map(c => c === '-' || c === '*' ? '' : c);
    const old = clone(t); t2.keys[t.ofs ? 0 : r.form] = k; put('t-' + t.id, t2);
    const miss = k.filter(x => !x).length;
    s.key = `Pauta guardada${nf_(t) > 1 ? ' para la forma ' + L[r.form] : ''}.${miss ? ` Quedaron ${miss} preguntas sin respuesta: revísalas en Pauta.` : ''}`;
    scans.unshift(s); drawScans(); toast('Pauta guardada', () => { put('t-' + t.id, old); scans = scans.filter(x => x !== s); drawScans(); }); return { msg: 'Pauta guardada' };
  }
  const own = r.code.course && t.courses.map(C).find(c => c?.code === r.code.course);
  s.c = own ? own.id : r.code.course ? '' : cidOf(t);
  const m = OMR.rectify(r.px.d, r.px.w, r.px.h, r.H, 1.6), cv = document.createElement('canvas'); cv.width = m.w; cv.height = m.h;
  cv.getContext('2d').putImageData(new ImageData(m.data, m.w, m.h), 0, 0); s.img = cv;
  const st = s.c && C(s.c).students.find(x => x.n === s.n), old = st && results(t, s.c).find(x => x.n === s.n);
  if (!st) s.st = 'who'; else if (old && (old.a !== s.r.a || old.f !== s.r.f)) s.st = 'dup'; else store(s);
  if (t.forms > 1 && !r.formOk) s.form = true;
  scans.unshift(s); scans.slice(25).forEach(x => delete x.img); drawScans();
  const g = OMR.grade(t, s.r);
  return { msg: s.st === 'who' ? 'Leída. Falta indicar de quién es' : s.st === 'dup' ? `N° ${s.n} ya tenía otra hoja. Revisa abajo` : `${st.name}: ${g.nota == null || t.nQ && g.noKey === t.nQ ? 'guardada' : nf(g.nota)}` };
}
function store(s) {
  const t = T(s.tid), old = results(t, s.c).find(x => x.n === s.n);
  s.r.n = s.n; s.r.d = t.dev.map((_, i) => s.r.d?.[i] ?? old?.d?.[i] ?? null); if (old?.j) s.r.j = { ...old.j, ...s.r.j }; s.st = 'ok'; putRes(t, s.c, s.n, clone(s.r));
}
function drawScans() {
  const box = $('#scans'); if (!box) return;
  box.innerHTML = scans.length ? `<h2>Hojas de esta sesión</h2>` + scans.slice(0, 40).map(s => {
    const t = T(s.tid); if (!t) return '';
    if (s.err) return `<div class="card al">${h(s.err)}</div>`;
    if (s.key) return `<div class="card">${h(s.key)}</div>`;
    const c = C(s.c), st = c?.students.find(x => x.n === s.n), g = OMR.grade(t, s.r), D = `data-s="${s.id}"`;
    const sel = `<div class="grid g2">${t.courses.length > 1 ? `<label>Curso<select data-c="sc" ${D} id="sc${s.id}"><option value="">Elige</option>${t.courses.map(C).filter(Boolean).map(x => opt(x.id, x.name, s.c)).join('')}</select></label>` : ''}<label>Estudiante<select data-c="sn" ${D} id="sn${s.id}"><option value="">Elige</option>${(c?.students || []).map(x => `<option value="${x.n}">${x.n}. ${h(x.name)}</option>`).join('')}</select></label></div>`;
    return `<div class="card ${s.st !== 'ok' ? 'al' : ''}"><div class="row sp"><div><b>${st && s.st !== 'who' ? h(st.n + '. ' + st.name) : 'Hoja sin estudiante'}</b><br><span class="s">${h([c?.name, t.id !== cur.id ? t.title : '', t.forms > 1 ? 'Forma ' + L[s.r.f] : '', `${g.good} buenas, ${g.bad} malas, ${g.om} omitidas`].filter(Boolean).join(' · '))}${g.pend ? '<br>Falta puntaje de ' + falta(g) : ''}</span></div><span class="big ${g.nota < t.pass ? 'low' : ''}">${t.nQ && g.noKey === t.nQ ? '' : nf(g.nota)}${extra(t, g)}</span></div>
    ${s.st === 'who' ? `<p>${s.n ? `El N° ${s.n} no está en la lista.` : 'No se leyó el número de lista.'} ¿De quién es?</p><canvas class="crop" data-img="${s.id}" data-r="head"></canvas>${sel}` : ''}
    ${s.st === 'dup' ? `<p>Este estudiante ya tiene una hoja con otras respuestas.</p><canvas class="crop" data-img="${s.id}" data-r="head"></canvas><div class="row"><button data-a="repl" ${D}>Reemplazar la anterior</button></div>O asígnala a otra persona:${sel}` : ''}
    ${s.form ? `<p>No se leyó bien la forma.</p><div class="bb">${[...L.slice(0, t.forms)].map((x, i) => `<button data-a="sform" ${D} data-v="${i}" class="${s.r.f === i ? 'on' : ''}">${x}</button>`).join('')}</div>` : ''}
    ${s.r.dub.map(q => [q, orden(t, s.r.f).indexOf(q)]).map(([q, p]) => `<div class="dub" style="padding:8px;border-radius:8px;margin-top:8px"><b>Pregunta ${p + 1}: revisa la marca</b><canvas class="crop" data-img="${s.id}" data-r="${p}"></canvas><div class="row">${bubbles(OMR.qinfo(t)[q].lab, s.r.a[q], '', 'fix', `${D} data-q="${q}"`, alter(t, s.r.f, q))}<button data-a="fix" data-v="-" ${D} data-q="${q}" class="${s.r.a[q] === '-' ? 'pri' : ''}">Omitida</button><button data-a="fix" data-v="*" ${D} data-q="${q}" class="${s.r.a[q] === '*' ? 'pri' : ''}">Doble</button></div></div>`).join('')}
    <div class="row"><button class="lnk" data-a="disc" ${D}>Descartar esta hoja</button></div></div>`;
  }).join('') : '';
  box.querySelectorAll('canvas[data-img]').forEach(c => {
    const s = scans.find(x => x.id === c.dataset.img); if (!s?.img) return c.remove();
    let a = [30, 28, 552, 92];
    if (c.dataset.r !== 'head') { const r = OMR.layout(T(s.tid)).rows.find(r => r.kind === 'q' && r.i === +c.dataset.r), b = r.b; a = [b[0][0] - 34, b[0][1] - 11, b.at(-1)[0] - b[0][0] + 48, 22]; }
    const k = 1.6, z = c.dataset.r === 'head' ? 1.6 : 3; c.width = a[2] * z; c.height = a[3] * z;
    c.getContext('2d').drawImage(s.img, a[0] * k, a[1] * k, a[2] * k, a[3] * k, 0, 0, c.width, c.height);
  });
}

/* ---------- resultados ---------- */
const rowsOf = (t, cid) => (cid ? [cid] : t.courses).map(C).filter(Boolean).flatMap(c => {
  const rs = results(t, c.id); return c.students.map(s => { const r = rs.find(x => x.n === s.n); return { c, s, r, g: r && OMR.grade(t, r) }; });
});
const conJust = t => OMR.itemsOf(t).some(i => i.just && i.jp);
const selJ = (v, m, attr) => `<select ${attr}>${opt('', 'Pendiente', v == null ? '' : String(v))}${[...new Set([0, m / 2, m])].map(x => opt(String(x), pt(x), v == null ? '' : String(v))).join('')}</select>`;
let sort = 'n', find = '';
function vRes(t) {
  if (!t.courses.some(C)) return `<p>Asigna un curso en <a href="#p-${t.id}-ajustes">Ajustes</a>.</p>`;
  const cid = selCourse === '*' ? '' : cidOf(t), rows = rowsOf(t, cid), done = rows.filter(x => x.r), ns = done.map(x => x.g.nota).filter(x => x != null);
  const av = ns.length ? ns.reduce((a, b) => a + b) / ns.length : null, ap = ns.filter(x => x >= t.pass).length;
  const bins = [1, 2, 3, 4, 5, 6].map(b => ns.filter(x => x >= b && (x < b + 1 || b === 6)).length), mx = Math.max(1, ...bins);
  const o = rows.slice().sort((a, b) => sort === 'nota' ? (b.g?.nota ?? -1) - (a.g?.nota ?? -1) : sort === 'name' ? a.s.name.localeCompare(b.s.name, 'es') : 0);
  return `<div class="grid g2">${courseSel(t, cid, t.courses.length > 1)}<label>Ordenar por<select id="orden" data-c="orden">${opt('n', 'Número de lista', sort)}${opt('name', 'Nombre', sort)}${opt('nota', 'Nota', sort)}</select></label></div>
  ${ns.length ? `<div class="grid g2" style="margin:18px 0"><div class="box"><div class="grid"><div><span class="big">${nf(av)}</span><br>promedio</div><div><span class="big">${pc(ap / ns.length)}</span><br>aprobados (${ap} de ${ns.length})</div><div><span class="big">${nf(Math.min(...ns))} a ${nf(Math.max(...ns))}</span><br>mínima y máxima</div>${t.ens ? `<div><span class="big">${promEns(t, done)}</span><br>${t.ens === 'PAES' ? 'puntaje PAES promedio (estimado)' : 'logro promedio'}</div>` : ''}</div></div>${t.nmin === 1 && t.nmax === 7 ? `<div><div class="hist">${bins.map((b, i) => `<div class="${i + 1 >= t.pass ? 'p' : ''}">${b}<i style="height:${b / mx * 100}%"></i>${i === 5 ? '6 a 7' : `${i + 1},0–${i + 1},9`}</div>`).join('')}</div><p class="s">Estudiantes por tramo de nota</p></div>` : ''}</div>` : '<p style="margin-top:16px">Aún no hay hojas corregidas en este curso.</p>'}
  <div class="row"><button data-a="xls">Exportar a Excel</button><button data-a="rep">Informes individuales en PDF</button>${t.dev.some(d => d.max) ? '<button data-a="devq">Anotar puntajes de desarrollo</button>' : ''}${conJust(t) ? '<button data-a="jusq">Anotar justificaciones</button>' : ''}</div>
  <p class="s" style="margin-top:12px">${done.length} de ${rows.length} corregidas. Toca un nombre para ver o cambiar sus respuestas.${t.ens ? ` <a href="#ensayos-textos">Ver resultados por texto</a>.` : ''}${t.ens === 'PAES' ? ' ' + NOTA_PAES : ''}</p>
  <table><thead><tr><th class="n">N°</th><th>Estudiante</th><th class="n">B / M / O</th><th class="n">Puntaje</th><th class="n">Nota</th></tr></thead><tbody>${o.map(x => `<tr data-a="open" data-k="${x.c.id}" data-n="${x.s.n}" tabindex="0"><td class="n">${x.s.n}</td><td>${h(x.s.name)}${cid ? '' : `<br><span class="s">${h(x.c.name)}</span>`}${x.r?.dub?.length ? ' <span class="tag">Revisar</span>' : ''}${x.g?.pend ? ` <span class="tag">Falta ${falta(x.g)}</span>` : ''}</td>${x.r ? `<td class="n">${x.g.good} / ${x.g.bad} / ${x.g.om}</td><td class="n">${pt(x.g.p)} de ${pt(x.g.max)}${extra(t, x.g)}</td><td class="n ${x.g.nota < t.pass ? 'low' : ''}"><b>${nf(x.g.nota)}</b></td>` : '<td class="n" colspan="3"><span class="s">Sin hoja</span></td>'}</tr>`).join('')}</tbody></table>`;
}
let ed = null;
function openRes(cid, n) {
  const t = T(cur.id), r = results(t, cid).find(x => x.n === n);
  ed = { cid, n, r: r ? clone(r) : { n, f: 0, a: '-'.repeat(t.nQ), d: t.dev.map(() => null), dub: [], ts: Date.now() }, isNew: !r }; drawEd(); if (!dlg.open) dlg.showModal();
}
function drawEd() {
  const t = T(cur.id), { r } = ed, s = C(ed.cid).students.find(x => x.n === ed.n), g = OMR.grade(t, r), k = t.keys[r.f] || t.keys[0] || [], y = dlg.scrollTop, Q = OMR.qinfo(t);
  dlg.innerHTML = `<div class="row sp"><div><h2 style="margin:0">${h(s.name)}</h2><span class="s">${pt(g.p)} de ${pt(g.max)} puntos (${pc(g.pct)})${t.ens === 'PAES' && t.nQ ? ` · Puntaje PAES estimado: <b>${paes(g)}</b>` : ''}</span></div><span class="big ${g.nota < t.pass ? 'low' : ''}">${nf(g.nota)}</span></div>
  ${Object.keys(g.tags).length ? `<div class="grid" style="margin:14px 0">${Object.entries(g.tags).map(([n, v]) => `<div class="s">${h(n)}: ${pc(v[0] / v[1])}<div class="bar"><i style="width:${v[0] / v[1] * 100}%"></i></div></div>`).join('')}</div>` : ''}
  ${porTexto(t, r, g)}${t.forms > 1 ? `<div class="row" style="margin:10px 0"><b>Forma</b><span class="bb">${[...L.slice(0, t.forms)].map((x, i) => `<button data-a="edf" data-v="${i}" class="${i === r.f ? 'on' : ''}">${x}</button>`).join('')}</span></div>` : ''}
  ${t.dev.map((d, i) => !d.max ? '' : `<div class="box" style="margin-top:12px"><h3>${h(d.name || 'Desarrollo ' + (i + 1))}</h3><div class="row"><label>Puntaje (máximo ${pt(d.max)})<input id="dev${i}" type="number" inputmode="decimal" min="0" max="${d.max}" step="0.5" value="${r.d[i] ?? ''}" data-c="edd" data-i="${i}"></label>${t.ens && d.rub ? `<div class="s" style="flex:1;min-width:200px;white-space:pre-line"><b>Respuesta esperada:</b> ${h(d.rub)}</div>` : ''}${ai ? `<label class="btn" for="aif${i}">Sugerir puntaje con IA</label><input type="file" id="aif${i}" accept="image/*" data-c="ai" data-i="${i}" hidden>` : ''}</div><div id="air${i}" role="status"></div></div>`).join('')}
  <p class="s" style="margin-top:14px">Borde verde: respuesta correcta. Toca otra burbuja para cambiar la respuesta, o la marcada para dejarla omitida.</p>
  <div class="qs">${orden(t, r.f).map((q, p) => `${secHead(t, t.ofs ? { ...Q[q], first: Q[p].first } : Q[q])}<div class="q ${g.st[q] === 'no' || g.st[q] === 'om' ? 'no' : ''} ${r.dub.includes(q) ? 'dub' : ''}"><b>${p + 1}</b><div>${bubbles(Q[q].lab, r.a[q], k[q] || '', 'eda', `data-q="${q}"`, alter(t, r.f, q))}${r.a[q] === '*' ? '<span class="s"> Doble</span>' : k[q] === '*' ? '<span class="s"> Anulada</span>' : ''}${g.st[q] === 'ok' && OMR.needJ(Q[q].it, r.a[q]) ? `<label class="ju">Justificación ${selJ(r.j?.[q], Q[q].it.jp, `data-c="edj" data-q="${q}"`)}</label>` : ''}</div></div>`).join('')}</div>
  <div class="row" style="margin-top:16px"><button class="pri" data-a="eds">Guardar</button><button data-a="edx">Cerrar sin guardar</button>${ed.isNew ? '' : '<button class="lnk" data-a="edel">Borrar hoja</button>'}</div>`;
  dlg.scrollTop = y;
}
/* ---------- análisis ---------- */
function analysis(t, cid, f) {
  const rs = rowsOf(t, cid).filter(x => x.r && (t.ofs || x.r.f === f)), srt = rs.slice().sort((a, b) => b.g.pct - a.g.pct), k = Math.round(rs.length * .27), Q = OMR.qinfo(t);
  const ok = (l, q) => l.filter(x => x.g.st[q] === 'ok').length / l.length;
  return { rs, it: [...Array(t.nQ).keys()].map(q => ({ q, key: t.keys[f]?.[q] || '', p: rs.length ? ok(rs, q) : 0, disc: rs.length >= 10 ? ok(srt.slice(0, k), q) - ok(srt.slice(-k), q) : null, i: Q[q], dist: [...L.slice(0, Q[q].lab.length), '*', '-'].map(c => [c, rs.filter(x => (x.r.a[q] || '-') === c).length]) })) };
}
function vAn(t) {
  if (!t.courses.some(C)) return '<p>Asigna un curso en Ajustes.</p>';
  const cid = selCourse === '*' ? '' : cidOf(t), f = Math.min(selForm, nf_(t) - 1), { rs, it } = analysis(t, cid, f);
  const tg = {}; rowsOf(t, cid).forEach(x => x.g && Object.entries(x.g.tags).forEach(([n, v]) => { const z = tg[n] ??= [0, 0]; z[0] += v[0]; z[1] += v[1]; }));
  const act = it.filter(x => x.key && x.key !== '*'), worst = act.filter(x => x.p < .7).sort((a, b) => a.p - b.p).slice(0, 5);
  return `<div class="grid g2">${courseSel(t, cid, t.courses.length > 1)}${nf_(t) > 1 ? `<label>Forma<select id="formaSel" data-c="forma">${[...Array(t.forms).keys()].map(i => opt(i, 'Forma ' + L[i], f)).join('')}</select></label>` : ''}</div>
  ${!rs.length ? '<p style="margin-top:16px">Cuando corrijas hojas, aquí verás qué preguntas costaron más.</p>' : `
  <div class="box" style="margin-top:18px"><h3>Preguntas para volver a enseñar</h3>${worst.map(x => `<div style="margin-top:8px">Pregunta ${x.q + 1}${t.tags[x.q] ? ', ' + h(t.tags[x.q]) : ''}: <b>${pc(x.p)}</b> de logro<div class="bar"><i style="width:${x.p * 100}%"></i></div></div>`).join('') || 'Todas las preguntas superan el 70 % de logro.'}</div>
  ${Object.keys(tg).length ? `<h2>Logro por habilidad</h2>${Object.entries(tg).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]).map(([n, v]) => `<div style="margin-top:8px">${h(n)}: <b>${pc(v[0] / v[1])}</b><div class="bar"><i style="width:${v[0] / v[1] * 100}%"></i></div></div>`).join('')}` : ''}
  <h2>Todas las preguntas</h2><p class="s">${rs.length} hojas. ${rs.length >= 10 ? 'La discriminación compara al 27 % con mejor puntaje y al 27 % con peor puntaje: bajo 0,20 conviene revisar la pregunta.' : 'La discriminación aparece desde 10 hojas.'}</p>
  <div class="scroll"><table><thead><tr><th class="n">N°</th><th>Clave</th><th class="n">Logro</th><th class="n">Discr.</th><th>Respuestas marcadas</th></tr></thead><tbody>${it.map(x => `<tr><td class="n">${x.q + 1}${enB(t, x.q)}</td><td>${x.key === '*' ? 'Anulada' : h(show(x.key, x.i)) || '–'}</td><td class="n ${x.p < .4 && x.key ? 'low' : ''}">${x.key === '*' ? '–' : pc(x.p)}</td><td class="n ${x.disc != null && x.disc < .2 ? 'low' : ''}">${x.key === '*' ? '–' : nf(x.disc, 2)}</td><td>${x.dist.filter(d => d[1] || (d[0] !== '*' && d[0] !== '-')).map(([c, n]) => { const s = `${c === '*' ? 'Doble' : c === '-' ? 'Omitida' : show(c, x.i)}: ${n}`; return `<span class="ds">${x.key.includes(c) && x.key !== '*' ? `<b>${s}</b>` : s}</span>`; }).join(' ')}</td></tr>`).join('')}</tbody></table></div>`}`;
}

/* ---------- pauta ---------- */
function vKey(t) {
  const f = Math.min(selForm, nf_(t) - 1), k = t.keys[f] || [], miss = [...Array(t.nQ).keys()].filter(q => !k[q]).length, Q = OMR.qinfo(t);
  return `${nf_(t) > 1 ? `<div class="grid g2"><label>Forma<select id="formaSel" data-c="forma">${[...Array(t.forms).keys()].map(i => opt(i, 'Forma ' + L[i], f)).join('')}</select></label></div><br>` : ''}
  <div class="grid g2"><label ${t.ev ? 'hidden' : ''}>Pegar claves en orden<input id="pega" placeholder="${t.items?.length > 1 ? 'Ejemplo: ABCD VFVF 3124' : 'ABCDDACB…'}" autocapitalize="characters" autocomplete="off"></label><label>Habilidades por tramo<input id="tramo" placeholder="1-5 Localizar; 6-12 Interpretar"></label></div>
  <div class="row" style="margin-top:12px"><button data-a="bulk">Aplicar</button>${t.ev ? '' : `<a class="btn" href="#p-${t.id}-escanear">Escanear la pauta</a>`}</div>
  <p style="margin-top:14px" id="miss">${miss ? `Faltan ${miss} respuestas.` : 'Pauta completa.'}</p><p class="s">${t.ev ? `Esta pauta viene de <a href="#p-${t.id}-elaborar">Elaborar</a>. Lo que cambies aquí solo afecta la corrección; sirve para anular una pregunta o aceptar otra respuesta. ` : ''}Puedes marcar más de una alternativa si ambas son válidas. Una pregunta anulada no suma ni resta. Los puntos y habilidades son iguales para todas las formas.</p>
  <datalist id="hab">${[...new Set(t.tags.filter(Boolean))].map(x => `<option value="${h(x)}">`).join('')}</datalist>
  ${[...Array(t.nQ).keys()].map(q => `${secHead(t, Q[q])}<div class="q"><b>${q + 1}${enB(t, q)}</b><div class="row" style="gap:6px">${bubbles(Q[q].lab, k[q] || '', '', 'key', `data-q="${q}"`)}<button class="lnk" style="font-size:14px" data-a="anul" data-q="${q}" aria-pressed="${k[q] === '*'}">${k[q] === '*' ? 'Anulada: reactivar' : 'Anular'}</button></div><div class="ex"><input id="p${q}" data-c="pts" data-q="${q}" type="number" inputmode="decimal" min="0" step="0.5" value="${t.pts[q] ?? 1}" ${t.ev ? 'disabled title="Se cambia en Elaborar"' : ''} aria-label="Puntos de la pregunta ${q + 1}"><input id="g${q}" data-c="tag" data-q="${q}" list="hab" value="${h(t.tags[q] || '')}" placeholder="Habilidad" aria-label="Habilidad de la pregunta ${q + 1}"></div></div>`).join('')}`;
}

/* ---------- hojas ---------- */
function vSheets(t) {
  const c = C(cidOf(t));
  return `<div class="grid g2" style="align-items:start"><div>${c ? courseSel(t, c.id) : ''}
  ${c ? `<h2>Con el nombre de cada estudiante</h2><p>${c.students.length} hojas de ${h(c.name)}. Al escanearlas se asignan solas.</p>${t.forms > 1 ? `<label class="ck"><input type="checkbox" id="altF" checked> Repartir las formas de manera alternada</label>${t.ofs ? '<p class="s">La forma viene marcada en cada hoja. Entrega a cada estudiante la prueba de esa misma forma.</p>' : ''}` : ''}<button class="pri" data-a="pdfN" ${c.students.length ? '' : 'disabled'}>Descargar PDF del curso</button>` : `<p>Asigna un curso en <a href="#p-${t.id}-ajustes">Ajustes</a> para imprimir hojas con nombre.</p>`}
  ${t.ev ? `<p style="margin-top:14px">La prueba con sus textos y preguntas se imprime desde <a href="#p-${t.id}-elaborar">Elaborar</a>.</p>` : ''}<h2>En blanco</h2><p>El estudiante escribe su nombre y rellena su número de lista. Imprime una y fotocopia.</p><button data-a="pdfB">Descargar hoja en blanco</button>
  <h2>Al imprimir</h2><ul class="st">${OMR.sheetPages(t).length > 1 ? `<li>Cada estudiante usa ${OMR.sheetPages(t).length} páginas. Imprime por ambos lados: los círculos quedan adelante y el desarrollo al reverso. Escanea solo el lado que tiene los cuadros negros.</li>` : ''}<li>Papel carta, en tamaño real o ajustado a la página.</li><li>Revisa que salgan completos los cuatro cuadros de las esquinas.</li><li>Lápiz grafito oscuro o pasta azul o negra. El rojo casi no se lee.</li></ul></div>
  <div id="sheets" aria-label="Vista previa de la hoja"></div></div>`;
}
/* Al imprimir por ambos lados, cada estudiante debe empezar en una hoja nueva */
const doble = (t, o) => { const p = OMR.sheetPages(t, o); if (p.length > 2 && p.length % 2) p.push([]); return p; };
const impreso = t => { if (t.ev && t.imp !== t.fir) put('t-' + t.id, { ...t, imp: t.fir }); };
async function peek(t) { const box = $('#sheets'); if (!box || !t) return; const k = C(cidOf(t)); t = conCurso(t, k); const logo = await logoEl(t.logo); if (!box.isConnected) return; const s = k?.students[0]; OMR.sheetPages(t, s ? { logo, n: s.n, name: s.name, course: k.name, courseCode: k.code } : { logo }).forEach(o => { const c = document.createElement('canvas'); c.className = 'sheet'; c.style.marginBottom = '12px'; c.width = 1224; c.height = 1584; OMR.paint(c.getContext('2d'), o, 2); box.append(c); }); }

/* ---------- ajustes / nueva prueba ---------- */
const blank = () => ({ title: '', subject: '', date: today(), courses: [], prof: '', cole: '', instr: '', items: [{ id: uid(), type: 'alt', n: 30, opt: 4 }], nQ: 30, nOpt: 5, forms: 1, keys: [[]], pts: [], tags: [], pen: 0, dev: [], exig: 60, nmin: 1, nmax: 7, pass: 4 });
let draft = null;
function form(t, isNew) {
  const cs = courses(), used = !isNew && t.courses.some(c => results(t, c).length);
  return `<form id="cfg" data-new="${isNew ? 1 : ''}"><div class="grid g2"><label>Nombre de la prueba<input id="f_title" required maxlength="80" value="${h(t.title)}"></label><label>Asignatura<input id="f_subject" maxlength="40" value="${h(t.subject)}"></label><label>Nombre del profesor o profesora<input id="f_prof" maxlength="50" value="${h(t.prof)}"></label><label>Establecimiento<input id="f_cole" maxlength="60" value="${h(t.cole)}"></label><label>Fecha<input id="f_date" type="date" value="${h(t.date)}"></label></div>
  <h2>Logo del establecimiento</h2><p class="s">Si el curso tiene su propio logo o establecimiento, en sus hojas se usan los del curso. Este sirve para los cursos que no tienen. PNG o JPG, ojalá con fondo blanco.</p><input type="hidden" id="f_logo" value="${h(t.logo)}"><input type="file" id="logoF" accept="image/*" data-c="logo" hidden><div class="row" id="logoB">${logoBox(t.logo)}</div>
  <h2>Cursos</h2>${cs.length ? `<div class="row">${cs.map(c => `<label class="ck"><input type="checkbox" name="curso" value="${c.id}" id="fc_${c.id}" ${t.courses.includes(c.id) ? 'checked' : ''}>${h(c.name)}</label>`).join('')}</div>` : '<p class="s">Aún no tienes cursos. Puedes agregarlos después en Cursos.</p>'}
  ${t.ev ? `<h2>Preguntas</h2><p>Las preguntas, sus puntajes y el desarrollo se editan en <a href="#p-${t.id}-elaborar">Elaborar</a>.</p><input type="hidden" id="f_forms" value="${t.forms}"><label>Instrucciones de la hoja de respuestas<input id="f_instr" maxlength="135" value="${h(t.instr)}" placeholder="${h(OMR.INSTR)}"></label>` : `<h2>Formato de la hoja</h2>${used ? '<p class="tag">Ya hay hojas corregidas. Si cambias el formato, las hojas impresas dejarán de leerse.</p>' : isNew ? '' : '<p class="s">Si cambias el formato, vuelve a imprimir las hojas.</p>'}
  <p class="s">Agrega un ítem por cada tipo de pregunta. Aparecen en la hoja en este orden y con numeración corrida, hasta 120 preguntas en total.</p><div id="its">${OMR.itemsOf(t).map(itRow).join('')}</div><button type="button" data-a="addIt">Agregar ítem</button>
  <label style="margin-top:14px">Instrucciones de la hoja<input id="f_instr" maxlength="135" value="${h(t.instr)}" placeholder="${h(OMR.INSTR)}"></label><div class="grid" style="margin-top:12px"><label>Formas<select id="f_forms">${[1, 2, 3, 4].map(n => opt(n, n === 1 ? 'Una' : `${n} (A a ${L[n - 1]})`, t.forms)).join('')}</select></label></div>
  <h2>Preguntas de desarrollo</h2><p class="s">Se imprimen con renglones para responder: bajo las otras preguntas si caben, o en una página aparte. Las corriges a mano y anotas el puntaje en Resultados.</p><div id="devs">${t.dev.map(devRow).join('')}</div><button type="button" data-a="addDev">Agregar pregunta de desarrollo</button><label class="ck"><input type="checkbox" id="f_devB" ${OMR.hasDevB(t) ? 'checked' : ''}> Imprimir también burbujas para que yo marque el puntaje y lo lea la cámara</label>`}
  <h2>Nota</h2><div class="grid"><label>Exigencia (%)<input id="f_exig" type="number" min="1" max="100" value="${t.exig}"></label><label>Nota mínima<input id="f_nmin" type="number" step="0.1" value="${t.nmin}"></label><label>Nota de aprobación<input id="f_pass" type="number" step="0.1" value="${t.pass}"></label><label>Nota máxima<input id="f_nmax" type="number" step="0.1" value="${t.nmax}"></label><label>Descuento por mala<select id="f_pen">${[[0, 'Sin descuento'], [.25, '1/4 de los puntos'], [.3333, '1/3 de los puntos'], [.5, '1/2 de los puntos']].map(([v, n]) => opt(v, n, t.pen)).join('')}</select></label></div>
  <div class="row" style="margin-top:20px"><button class="pri">${isNew ? 'Crear prueba' : 'Guardar cambios'}</button>${isNew ? '<button type="button" data-a="closeD">Cancelar</button>' : '<button type="button" data-a="dupT">Duplicar prueba</button><button type="button" class="lnk" data-a="delT">Eliminar prueba</button>'}</div></form>`;
}
const devRow = d => `<div class="box dv" style="margin-bottom:10px"><label>Enunciado<textarea class="dn" rows="2" maxlength="400">${h(d.name)}</textarea></label><div class="grid g2" style="margin-top:8px"><label>Espacio para responder<select class="de">${[[0, 'Sin espacio'], [3, '3 renglones'], [5, '5 renglones'], [8, '8 renglones'], [12, '12 renglones'], [18, '18 renglones'], [28, 'Una página']].map(([v, n]) => opt(v, n, d.esp || 0)).join('')}</select></label><label>Puntaje máximo (0 si no suma a la nota)<input class="dm" type="number" min="0" max="50" value="${d.max}"></label></div><label style="margin-top:8px">Rúbrica (opcional, no se imprime)<textarea class="dr" rows="2" maxlength="3000">${h(d.rub)}</textarea></label><button type="button" class="lnk" data-a="delDev">Quitar</button></div>`;
const itRow = i => `<div class="box it" data-id="${h(i.id)}" style="margin-bottom:10px"><div class="grid"><label>Tipo<select class="ty" data-c="ity">${Object.entries(OMR.TYPES).map(([k, x]) => opt(k, x.name, i.type)).join('')}</select></label><label><span class="ln">${i.type === 'sec' ? 'Hechos por ordenar (2 a 9)' : i.type === 'par' ? 'Conceptos' : 'Preguntas'}</span><input class="in" type="number" min="1" max="120" required value="${i.n}"></label><label class="lo" ${i.type === 'alt' || i.type === 'par' ? '' : 'hidden'}><span>${i.type === 'par' ? 'Definiciones' : 'Alternativas'}</span><select class="io">${opts(i.type, i.opt)}</select></label></div><label style="margin-top:8px">Título en la hoja (opcional)<input class="ti" maxlength="90" value="${h(i.title)}" placeholder="${h(OMR.TYPES[i.type].title)}"></label><button type="button" class="lnk" data-a="delIt">Quitar ítem</button></div>`;
const opts = (ty, v) => { const x = OMR.TYPES[ty], o = []; for (let n = x.min; n <= x.max; n++) o.push(opt(n, `${n} (A a ${L[n - 1]})`, v)); return o.join(''); };
const vCfg = t => form(t, false);
async function submitCfg(f) {
  const isNew = !!f.dataset.new, t = isNew ? { ...blank(), id: uid(), at: Date.now(), courses: [] } : clone(T(cur.id)), v = k => $('#f_' + k).value, fmt = x => JSON.stringify([OMR.itemsOf(x).map(i => [i.type, i.n, i.opt]), x.forms, x.dev.map(d => [d.max, d.esp || 0]), OMR.hasDevB(x), OMR.layoutHash(x)]), was = clone(t);
  const sel = [...f.querySelectorAll('[name=curso]:checked')].map(x => x.value);
  const lost = t.courses.filter(c => !sel.includes(c) && C(c) && results(t, c).length);
  if (lost.length && !await ask('Vas a quitar un curso que ya tiene hojas corregidas. Sus resultados se ocultarán hasta que lo agregues de nuevo.', 'Quitar curso')) return;
  Object.assign(t, { title: v('title').trim() || 'Prueba sin nombre', subject: v('subject').trim(), date: v('date') || today(), prof: v('prof').trim(), cole: v('cole').trim(), logo: v('logo'), instr: v('instr').trim(), courses: sel, forms: +v('forms'), exig: Math.min(100, Math.max(1, num(v('exig'), 60))), nmin: num(v('nmin'), 1), nmax: num(v('nmax'), 7), pass: num(v('pass'), 4), pen: +v('pen') });
  if (!(t.nmin < t.pass && t.pass <= t.nmax)) return toast('La nota de aprobación debe quedar entre la mínima y la máxima.');
  if (t.ev) {
    const e = get('e-' + t.id), m = x => ({ ...x, title: t.title, subject: t.subject, prof: t.prof, cole: t.cole, logo: t.logo });
    put('t-' + t.id, t); if (e) put('e-' + t.id, { ...e, ev: m(e.ev), ...(e.base ? { base: m(e.base) } : {}) }); render(); return toast('Cambios guardados');
  }
  const its = [...f.querySelectorAll('.it')].map(e => { const type = e.querySelector('.ty').value, n = Math.min(120, Math.max(1, Math.round(num(e.querySelector('.in').value, 1)))); return { id: e.dataset.id === 'undefined' || !e.dataset.id ? 'i0' : e.dataset.id, type, n, opt: type === 'vf' ? 2 : type === 'sec' ? n : +e.querySelector('.io').value, title: e.querySelector('.ti').value.trim() }; });
  if (!its.length) return toast('Agrega al menos un ítem.');
  if (its.length > 8) return toast('El máximo es 8 ítems.');
  if (its.some(i => i.type === 'sec' && (i.n < 2 || i.n > 9))) return toast('Cada secuencia debe tener entre 2 y 9 hechos.');
  if (its.reduce((a, i) => a + i.n, 0) > 120) return toast('La hoja admite hasta 120 preguntas en total.');
  const devB = $('#f_devB').checked;
  t.dev = [...f.querySelectorAll('.dv')].slice(0, 6).map(d => ({ name: d.querySelector('.dn').value.replace(/\s+/g, ' ').trim(), max: Math.min(devB ? 10 : 50, Math.max(0, Math.round(num(d.querySelector('.dm').value, 4)))), esp: +d.querySelector('.de').value, rub: d.querySelector('.dr').value.trim() }));
  // las pruebas creadas antes conservan su hoja mientras no se les cambie el formato
  const old = its.length === 1 && its[0].type === 'alt' && !its[0].title && !t.dev.some(d => d.esp) && devB === t.dev.length > 0;
  const from = []; let o = 0; for (const i of OMR.itemsOf(was)) { from.push([i.id || 'i0', i.type, o, i.n]); o += i.n; }
  const src = its.flatMap(i => { const x = from.find(z => z[0] === i.id && z[1] === i.type); return Array.from({ length: i.n }, (_, k) => x && k < x[3] ? x[2] + k : -1); }), info = its.flatMap(i => Array(i.n).fill(i.opt));
  if (!was.items && !isNew && old) { delete t.items; delete t.devB; } else { t.items = its; t.devB = devB; }
  t.nQ = info.length; t.nOpt = its[0].opt;
  if (t.items && OMR.layout(t).over) return toast('No caben tantas preguntas en una página. Reduce ítems u opciones.');
  t.keys = [...Array(t.forms).keys()].map(i => src.map((q, j) => { const k = was.keys[i]?.[q] || ''; return k === '*' ? k : [...k].filter(c => L.indexOf(c) < info[j]).join(''); }));
  t.pts = src.map(q => was.pts[q] ?? 1); t.tags = src.map(q => was.tags[q] || '');
  if (!isNew && fmt(was) !== fmt(t) && t.courses.some(c => results(t, c).length)) {
    if (!await ask('Cambiaste el formato y ya hay hojas corregidas. Las hojas impresas dejarán de leerse y las respuestas guardadas pueden no calzar con las preguntas nuevas. Es más seguro duplicar la prueba. ¿Guardar igual?', 'Guardar igual')) return;
    for (const c of t.courses) for (const x of results(t, c)) if (src.some((q, j) => q !== j) || x.a.length !== t.nQ) putRes(t, c, x.n, { ...clone(x), a: src.map(q => x.a[q] || '-').join(''), dub: [] });
  }
  if (isNew) { const u = tests().map(x => x.code); do t.code = 1 + Math.floor(Math.random() * 4094); while (u.includes(t.code)); }
  put('t-' + t.id, t);
  if (isNew) { dlg.close(); location.hash = `p-${t.id}-pauta`; } else { render(); toast('Cambios guardados'); }
}

/* ---------- cursos ---------- */
function vCourses() {
  const cs = courses();
  return `<h1>Cursos</h1>${cs.length ? `<ul class="list">${cs.map(c => `<li><a class="item" href="#c-${c.id}"><div><b>${h(c.name)}</b><br><span class="s">${h([c.cole, c.students.length + ' estudiantes'].filter(Boolean).join(' · '))}</span></div></a></li>`).join('')}</ul>` : '<p>Agrega un curso para poder asignar notas.</p>'}
  <h2>Agregar un curso</h2><form id="newC"><div class="grid g2"><label>Nombre del curso<input id="nc_name" required maxlength="20" placeholder="8° A"></label><label>Lista desde Excel (opcional)<input id="nc_file" type="file" accept=".xlsx,.xls,.csv" data-c="xl"></label>${coleBox(cs.find(c => c.cole)?.cole || tests().find(t => t.cole)?.cole || '', cs.find(c => c.logo)?.logo || tests().find(t => t.logo)?.logo || '')}</div><label style="margin-top:12px">Estudiantes, uno por línea y en orden de lista<textarea id="nc_list" rows="7" placeholder="Pega aquí la columna de nombres"></textarea></label><div class="row" style="margin-top:12px"><button class="pri">Guardar curso</button></div></form>`;
}
function parseList(s, from = []) {
  let n = Math.max(0, ...from.map(x => x.n)); const out = [...from], used = new Set(from.map(x => x.n));
  for (const l of s.split(/\r?\n/)) {
    const m = l.trim().match(/^(\d{1,2})[\s.)\-;,]+(.*\p{L}.*)$/u), name = (m ? m[2] : l).replace(/\s+/g, ' ').trim(); if (!/\p{L}/u.test(name)) continue;
    let k = m ? +m[1] : n + 1; if (!k || used.has(k)) k = Math.max(0, ...used) + 1; if (k > 99) break;
    used.add(k); n = k; out.push({ n: k, name: name.slice(0, 60) });
  }
  return out.sort((a, b) => a.n - b.n);
}
/* ---------- datos, vínculo e instalación ---------- */
let installEv = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; if (cur.v === 'datos') refresh(); });
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const vData = () => `<h1>Tus datos</h1>
${installed() ? '' : `<div class="box"><h3>Instala la app en este equipo</h3>${installEv ? '<button class="pri" data-a="install">Instalar</button>' : `<p style="margin:0">${/iPhone|iPad/.test(navigator.userAgent) ? 'En Safari, toca Compartir y luego «Agregar a inicio».' : 'En el menú del navegador, elige «Instalar app» o «Agregar a pantalla de inicio».'} Instalada, funciona sin internet y protege mejor tus datos.</p>`}</div>`}
<h2>Sincronizar tus equipos</h2>${link ? `<p id="linkSt" role="status">${h(linkText())}</p><p>Para sumar otro equipo, abre Lápiz Mina en él, entra a Datos y escanea este código o escribe la clave.</p><div class="row" style="align-items:center;gap:20px"><canvas id="qr" aria-label="Código QR para vincular"></canvas><div><span class="s">Clave</span><br><b class="code">${link.match(/.{4}/g).join(' ')}</b></div></div><p class="s" style="margin-top:12px">Quien tenga esta clave puede ver y cambiar tus datos. No la compartas ni la proyectes.</p><button data-a="unlink">Desvincular este equipo</button>`
: `<p>Tus equipos se pasan los datos directamente, cifrados. Para que se encuentren, ambos deben tener la app abierta y con internet.</p><div class="row"><button class="pri" data-a="mkLink">Crear clave en este equipo</button><button data-a="qrScan">Escanear código de otro equipo</button></div><div id="qrBox"></div><form id="codeF" style="margin-top:14px"><label>O escribe la clave del otro equipo<input id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" placeholder="XXXX XXXX XXXX XXXX"></label><button style="margin-top:10px">Vincular</button></form>`}
<h2>Pasar datos con un archivo</h2><p>Sirve sin internet: envía el respaldo por LocalSend, cable o correo y recupéralo en el otro equipo. También te protege si pierdes el teléfono.</p><div class="row"><button class="pri" data-a="bak">Descargar respaldo</button><label class="btn" for="rest">Recuperar respaldo</label><input id="rest" type="file" accept=".json,application/json" data-c="rest" hidden></div>
<h2>Privacidad</h2><p>Cursos, notas y resultados están solo en tus equipos. Las fotos de las hojas se leen aquí mismo y no se guardan ni se envían.</p><button data-a="wipe">Borrar todo en este equipo</button>
<h2>Ejemplo</h2><p>Crea el curso ficticio «6° ejemplo» y una prueba con los cuatro tipos de ítem y desarrollo, con 13 hojas ya corregidas. Puedes eliminarlos después. Si ya lo cargaste, vuelve a su estado inicial.</p><button data-a="demo">Cargar ejemplo</button>`;
function drawQr() {
  const c = $('#qr'); if (!c) return; const q = qrcode(0, 'M'); q.addData(location.origin + location.pathname + '#vincular-' + link); q.make();
  const n = q.getModuleCount(), k = 5; c.width = c.height = (n + 8) * k; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (q.isDark(i, j)) x.fillRect((j + 4) * k, (i + 4) * k, k, k);
}
async function join(code) {
  if (!code) return toast('Esa clave no es válida. Son 16 letras y números.');
  if (code === link) return toast('Este equipo ya usa esa clave.');
  if (!await ask(`${link ? 'Este equipo dejará su clave actual. ' : ''}Los datos de este equipo y los del otro se juntarán en ambos. Si algo se cambió en los dos, queda lo más reciente.`, 'Vincular')) return;
  await setLink(code); render(); toast('Equipo vinculado. Mantén la app abierta en ambos.');
}
async function qrScan() {
  if (stream) return stopCam();
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch { return toast('No se pudo usar la cámara. Escribe la clave.'); }
  const box = $('#qrBox'); if (!box) return stopCam();
  box.innerHTML = '<div class="cam"><video playsinline muted autoplay></video><div class="hint">Apunta al código del otro equipo</div></div>'; const v = box.querySelector('video'); v.srcObject = stream; v.play().catch(() => {});
  const step = () => {
    if (!stream || !v.isConnected) return stopCam();
    if (v.videoWidth) { const k = Math.min(1, 800 / v.videoWidth), w = work.width = Math.round(v.videoWidth * k), t = work.height = Math.round(v.videoHeight * k), x = work.getContext('2d', { willReadFrequently: true }); x.drawImage(v, 0, 0, w, t); const r = jsQR(x.getImageData(0, 0, w, t).data, w, t), c = r && cleanCode(r.data); if (c) { stopCam(); box.innerHTML = ''; return join(c); } }
    loop = setTimeout(step, 150);
  }; step();
}
function demo() {
  const N = ['Amanda Araya', 'Benjamín Bravo', 'Catalina Cáceres', 'Diego Donoso', 'Emilia Espinoza', 'Felipe Fuentes', 'Gabriela Gálvez', 'Hugo Herrera', 'Isidora Ibáñez', 'Joaquín Jara', 'Laura Leiva', 'Martín Muñoz', 'Natalia Núñez', 'Óscar Olivares', 'Paula Pizarro'];
  const cid = 'ejemplocurso', tid = 'ejemploprueba', code = C(cid)?.code || freeCode();
  const c = { id: cid, name: '6° ejemplo', code, students: N.map((name, i) => ({ n: i + 1, name })) };
  // por dentro A = primera burbuja: en verdadero o falso A es V; en secuencia A es 1.er lugar
  const key = [...'BDACBADCCA' + 'ABBABA' + 'CAEBD' + 'CAEBD'], tag = [[10, 'Conocer hechos y procesos'], [6, 'Conocer hechos y procesos'], [5, 'Manejar conceptos'], [5, 'Ordenar en el tiempo']];
  const items = [{ id: 'e1', type: 'alt', n: 10, opt: 4, title: '' }, { id: 'e2', type: 'vf', n: 6, opt: 2, title: '' }, { id: 'e3', type: 'par', n: 5, opt: 6, title: 'Asocia cada concepto con su definición' }, { id: 'e4', type: 'sec', n: 5, opt: 5, title: 'Ordena los hechos: marca el lugar que ocupa cada uno' }];
  const t = { ...blank(), id: tid, at: Date.now(), code: 4095, title: 'Ejemplo: Independencia de Chile', subject: 'Historia', prof: 'Nombre de ejemplo', cole: 'Escuela de ejemplo', courses: [cid], items, nQ: key.length, nOpt: 4, keys: [key], tags: tag.flatMap(([n, x]) => Array(n).fill(x)), devB: false,
    dev: [{ name: 'Explica dos causas de la Independencia de Chile y da un ejemplo de cada una.', max: 6, esp: 5, rub: 'Por cada causa: 1 punto por nombrarla, 1 por explicarla y 1 por el ejemplo.' }] };
  while (tests().some(x => x.id !== tid && x.code === t.code)) t.code--;
  put('c-' + cid, c); put('t-' + tid, t);
  let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, Q = OMR.qinfo(t);
  c.students.slice(0, 13).forEach((x, i) => {
    const sk = .5 + ((i * 7) % 13) / 26;
    putRes(t, cid, x.n, { n: x.n, f: 0, a: key.map((k, q) => { const v = rnd(), m = Q[q].lab.length; return v < sk - (q > 20 ? .15 : q > 15 ? .05 : -.05) ? k : v > .97 ? '-' : L[(L.indexOf(k) + 1 + Math.floor(rnd() * (m - 1))) % m]; }).join(''), d: [i > 10 ? null : Math.round(sk * 6)], dub: [], ts: Date.now() });
  });
  location.hash = `p-${tid}-hojas`; render();
}
function freeCode() { const u = courses().map(c => c.code); const f = Array.from({ length: 127 }, (_, i) => i + 1).filter(i => !u.includes(i)); return f[Math.floor(Math.random() * f.length)] || 0; }

/* ================= Puente con el editor de pruebas (elaborar.html) =================
   e-<prueba> guarda lo escrito; de ahí se deducen las preguntas, la pauta y los puntajes de t-<prueba>.
   Si ya hay hojas corregidas y cambia el orden o el formato, la prueba no se toca: se pregunta antes. */
const imgs = e => e ? [...JSON.stringify(e).matchAll(/"(?:img|logo)":"(\w+)"/g)].map(m => m[1]) : [];
const hechas = t => t.courses.reduce((a, c) => a + (C(c) ? results(t, c).length : 0), 0);
const codigo = () => { const u = tests().map(x => x.code); let c; do c = 1 + Math.floor(Math.random() * 4094); while (u.includes(c)); return c; };
function crearEv(title, cs) {
  const id = uid(), ult = tests().find(x => x.id !== 'ejemploprueba' && (x.prof || x.cole)) || {}; put('t-' + id, { ...blank(), id, at: Date.now(), ev: 1, code: codigo(), title, courses: cs, items: [], nQ: 0, devB: false, prof: ult.prof || '', cole: ult.cole || '', logo: ult.logo || '', subject: ult.subject || '' });
  dlg.close(); location.hash = `p-${id}-elaborar`;
}
/* Pasa la pauta, puntajes y habilidades a las preguntas nuevas siguiendo la identidad de cada una */
function derivar(t, hj) {
  const pos = new Map((t.ids || []).map((x, i) => [x, i])), old = t.keys[0] || [], ek = hj.keys[0], n = { ...t };
  for (const k of ['title', 'subject', 'prof', 'cole', 'logo', 'items', 'nQ', 'nOpt', 'pts', 'ids', 'dev', 'fir', 'forms', 'ens', 'tx', 'tt', 'ofs', 'oas']) n[k] = hj[k];
  n.keys = [ek.map((k, j) => { const i = pos.get(hj.ids[j]); return i != null && (old[i] === '*' || k === t.ek?.[i] && old[i]) ? old[i] : k; })];
  n.tags = hj.ids.map((x, j) => { const i = pos.get(x), sk = hj.sk?.[j] || ''; return i != null && t.sk?.[i] === sk && t.tags[i] || sk || t.tags[i] || ''; }); n.sk = hj.sk; n.ek = ek; n.devB = false; return clone(n);
}
/* Lleva las respuestas ya corregidas al orden nuevo */
function trasladar(t, n) {
  const Q = OMR.qinfo(t), N = OMR.qinfo(n), pos = new Map((t.ids || []).map((x, i) => [x, i])), dp = new Map(t.dev.map((d, i) => [d.id, i])), l = [];
  const src = n.ids.map(x => pos.get(x) ?? -1), let2 = (c, i, j) => { const a = Q[i].it.ord, b = N[j].it.ord; if (!a || !b || c === '-' || c === '*') return L.indexOf(c) < N[j].lab.length ? c : '-'; const k = b.indexOf(a[L.indexOf(c)]); return k < 0 ? '-' : L[k]; };
  for (const c of t.courses) for (const r of results(t, c)) l.push([`r-${t.id}-${c}|${r.n}`, { ...clone(r), a: src.map((i, j) => i < 0 ? '-' : let2(r.a[i] || '-', i, j)).join(''), j: Object.fromEntries(src.flatMap((i, j) => r.j?.[i] != null ? [[j, r.j[i]]] : [])), d: n.dev.map(d => r.d?.[dp.get(d.id)] ?? null), dub: src.flatMap((i, j) => r.dub?.includes(i) ? [j] : []) }]);
  return l;
}
const estadoEv = t => ({ bloq: !!get('e-' + t.id)?.base, n: hechas(t), reimp: !!t.imp && t.imp !== t.fir });
window.elaborar = {
  img: id => { const g = logoOf(id); return g ? 'data:image/jpeg;base64,' + g.d : ''; },
  subir: (f, logo) => logo ? addLogo(f) : addLogo(f, 1400, 1400),
  datos() {
    const t = T(cur.id), ult = tests().map(x => x.id !== t.id && get('e-' + x.id)?.ev).find(Boolean);
    return { ev: get('e-' + t.id)?.ev || null, est: estadoEv(t), fir: t.fir, base: { code: t.code, date: t.date, instr: t.instr }, cursos: t.courses.map(C).filter(Boolean).map(c => ({ id: c.id, name: c.name, cole: c.cole || '', logo: c.logo || '' })), def: { title: t.title === 'Prueba sin nombre' ? '' : t.title, subject: t.subject, prof: t.prof, cole: t.cole, logo: t.logo || '', paper: ult?.paper || 'oficio' } };
  },
  guardar(ev, hj) {
    const id = $('#elab')?.dataset.id, t = id && T(id); if (!t) return {};
    const e = get('e-' + id), choca = hechas(t) > 0 && t.fir !== hj.fir;
    put('e-' + id, { id, ev, ...(choca ? { base: e?.base || e?.ev } : {}) });
    const n = choca ? { ...t, title: hj.title } : derivar(t, hj); if (JSON.stringify(n) !== JSON.stringify(t)) put('t-' + id, n);
    if (cur.id === id && $('#edT')) $('#edT').textContent = hj.title; return estadoEv(T(id));
  },
  copia() {
    const t = T(cur.id), e = get('e-' + t.id), id = uid(); if (!e?.base) return;
    const ev = clone({ ...e.ev, title: e.ev.title + ' (copia)' }), n = { ...clone(t), id, at: Date.now(), code: codigo(), title: ev.title, items: [], keys: [[]], nQ: 0, dev: [], fir: '' }; delete n.imp;
    put('t-' + id, n); put('e-' + id, { id, ev }); put('e-' + t.id, { id: t.id, ev: e.base }); put('t-' + t.id, { ...t, title: e.base.title || t.title }); location.hash = `p-${id}-elaborar`; setTimeout(() => toast('Copia creada. La prueba ya corregida quedó intacta.'), 60);
  },
  volver() { const e = get('e-' + cur.id), t = T(cur.id); if (e?.base) { put('e-' + cur.id, { id: cur.id, ev: e.base }); put('t-' + cur.id, { ...t, title: e.base.title || t.title }); } },
  async forzar(hj) {
    const t = T(cur.id), e = get('e-' + t.id); if (!e?.base) return false;
    if (!await ask('Las respuestas ya corregidas se moverán junto con sus preguntas. Las preguntas eliminadas se perderán y las nuevas quedarán omitidas. Las hojas impresas antes de este cambio ya no servirán. Descarga un respaldo antes si tienes dudas.', 'Aplicar a esta prueba')) return false;
    const n = derivar(t, hj); trasladar(t, n).forEach(([k, v]) => { const [id, x] = k.split('|'); putRes(t, id.split('-')[2], +x, v); }); put('t-' + t.id, n); put('e-' + t.id, { id: t.id, ev: e.ev }); return true;
  },
  impreso() { impreso(T(cur.id)); return estadoEv(T(cur.id)); },
  ir(tab) { location.hash = `p-${cur.id}-${tab}`; }, archivo: save
};

/* ---------- exportar ---------- */
function xls(t) {
  if (!window.XLSX) return toast('El módulo de Excel aún se está cargando. Inténtalo en unos segundos.');
  const cid = selCourse === '*' ? '' : cidOf(t), rows = rowsOf(t, cid), wb = XLSX.utils.book_new(), Q = OMR.qinfo(t), mx = Math.max(0, ...Q.map(i => i.lab.length)), cj = conJust(t), mix = OMR.itemsOf(t).some(i => i.type === 'vf' || i.type === 'sec'), tg = [...new Set([...t.tags.slice(0, t.nQ), ...t.dev.map(d => d.sk)].filter(Boolean))];
  const safe = a => a.map(r => r.map(x => typeof x === 'string' && /^[=+@]/.test(x) ? "'" + x : x)), add = (n, a, w) => { const s = XLSX.utils.aoa_to_sheet(safe(a)); s['!cols'] = w.map(wch => ({ wch })); XLSX.utils.book_append_sheet(wb, s, n); };
  add('Notas', [['Curso', 'N°', 'Estudiante', 'Forma', 'Buenas', 'Malas', 'Omitidas', ...(cj ? ['Justificación'] : []), ...t.dev.map((d, i) => d.name || 'Desarrollo ' + (i + 1)), 'Puntaje', 'Máximo', '% logro', 'Nota', ...(t.ens === 'PAES' ? ['Puntaje PAES estimado'] : []), ...tg.map(x => '% ' + x)], ...rows.map(({ c, s, r, g }) => r ? [c.name, s.n, s.name, L[r.f], g.good, g.bad, g.om, ...(cj ? [g.pj ? 'Pendiente' : g.just] : []), ...t.dev.map((_, i) => r.d?.[i] ?? ''), g.p, g.max, Math.round(g.pct * 1000) / 10, g.nota, ...(t.ens === 'PAES' ? [paes(g)] : []), ...tg.map(x => g.tags[x] ? Math.round(g.tags[x][0] / g.tags[x][1] * 1000) / 10 : '')] : [c.name, s.n, s.name])], [10, 5, 32]);
  add('Respuestas', [['Curso', 'N°', 'Estudiante', 'Forma', ...[...Array(t.nQ).keys()].map(q => q + 1)], ...t.keys.slice(0, nf_(t)).map((k, f) => ['', '', 'PAUTA', L[f], ...[...Array(t.nQ).keys()].map(q => k[q] === '*' ? 'Anulada' : show(k[q] || '', Q[q]))]), ...rows.filter(x => x.r).map(({ c, s, r }) => [c.name, s.n, s.name, L[r.f], ...[...r.a].map((a, q) => a === '-' ? '' : a === '*' ? 'Doble' : show(a, Q[q]))])], [10, 5, 32]);
  const q = [['Forma', 'Pregunta', ...(t.tx ? ['Texto'] : []), 'Clave', 'Habilidad', '% logro', 'Discriminación', ...[...L.slice(0, mx)].map((c, i) => mix ? 'Opción ' + (i + 1) : c), 'Doble', 'Omitida']];
  for (let f = 0; f < nf_(t); f++) for (const x of analysis(t, cid, f).it) q.push([t.ofs ? 'A y B' : L[f], x.q + 1, ...(t.tx ? [t.tt[t.tx[x.q]]?.title || ''] : []), x.key === '*' ? 'Anulada' : show(x.key, x.i), t.tags[x.q] || '', x.key === '*' ? '' : Math.round(x.p * 1000) / 10, x.disc == null || x.key === '*' ? '' : Math.round(x.disc * 100) / 100, ...Array.from({ length: mx }, (_, i) => i < x.i.lab.length ? x.dist[i][1] : ''), ...x.dist.slice(-2).map(d => d[1])]);
  if (t.ens) t.dev.forEach((d, i) => { const v = rows.map(x => x.r?.d?.[i]).filter(x => x != null); if (d.max) q.push([t.ofs ? 'A y B' : 'A', 'Desarrollo ' + (i + 1), t.tt?.[d.tx]?.title || '', '', d.sk || '', v.length ? Math.round(v.reduce((a, x) => a + x, 0) / v.length / d.max * 1000) / 10 : '']); });
  add('Preguntas', q, [7, 9, 9, 26]);
  save(t.title + '.xlsx', XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
}
function reports(t) {
  const rows = rowsOf(t, selCourse === '*' ? '' : cidOf(t)).filter(x => x.r); if (!rows.length) return toast('Aún no hay hojas corregidas.');
  const pages = [];
  rows.forEach(({ c, s, r, g }) => {
    const Q = OMR.qinfo(t), o = [], tx = (s, x, y, z = 10, k = {}) => o.push({ t: 'text', s: String(s), x, y, z, g: 0, ...k }); let y = 60;
    tx(t.title, 50, y, 18, { b: 1, max: 400 }); tx(nf(g.nota), 562, y + 14, 34, { b: 1, a: 'r' });
    tx([t.subject, c.name, t.date.split('-').reverse().join('-')].filter(Boolean).join('  ·  '), 50, y += 18, 10, { g: .35 }); tx(`${s.n}. ${s.name}`, 50, y += 26, 13, { b: 1, max: 400 });
    tx(`${pt(g.p)} de ${pt(g.max)} puntos (${pc(g.pct)}). Buenas: ${g.good}. Malas: ${g.bad}. Omitidas: ${g.om}.${g.pend ? ' Falta puntaje de ' + falta(g) + ': nota provisoria.' : ''}`, 50, y += 18);
    if (t.ens === 'PAES' && t.nQ) tx(`Puntaje PAES estimado: ${paes(g)}  (tabla oficial, admisión 2026, forma 103)`, 50, y += 17, 10, { b: 1 });
    textosDe(t, r, g).forEach(x => tx(`${x.title}: ${pc(x.ok / x.n)} (${pt(x.ok)} de ${pt(x.n)})`, 50, y += 15, 10, { max: 500 }));
    y += 14; Object.entries(g.tags).forEach(([n, v]) => { const p = v[0] / v[1]; tx(n, 50, y += 17, 10, { max: 200 }); o.push({ t: 'rect', x: 260, y: y - 8, w: 240, h: 9, g: .88 }); if (p) o.push({ t: 'rect', x: 260, y: y - 8, w: 240 * p, h: 9, g: .2 }); tx(pc(p), 562, y, 10, { a: 'r' }); });
    t.dev.forEach((d, i) => d.max && tx(`Desarrollo${t.dev.length > 1 ? ' ' + (i + 1) : ''} (${r.d?.[i] == null ? 'pendiente' : pt(r.d[i]) + ' de ' + pt(d.max)})${d.name ? ': ' + d.name.replace(/^\d+\. /, '') : ''}`, 50, y += 17, 10, { max: 500 }));
    if (conJust(t)) tx(`Justificaciones revisadas a mano: ${g.pj ? g.pj + (g.pj === 1 ? ' pendiente' : ' pendientes') : pt(g.just) + ' puntos'}`, 50, y += 17);
    if (t.nQ) tx('Respuestas (marcada / correcta)', 50, y += 30, 11, { b: 1 }); const k = t.keys[r.f] || t.keys[0] || [], per = Math.max(1, Math.ceil(t.nQ / 4)), rh = Math.min(16, (750 - y) / per);
    orden(t, r.f).forEach((q, n) => { const al = alter(t, r.f, q), imp = c => al ? [...c].map(x => L[al.indexOf(L.indexOf(x))] || x).join('') : c, a = r.a[q], st = g.st[q]; tx(`${n + 1}.  ${a === '-' ? 'omitida' : a === '*' ? 'doble' : show(imp(a), Q[q])}${st === 'x' ? '  anulada' : st === 'ok' ? '  bien' : ' / ' + show(imp(k[q] || '?'), Q[q])}`, 50 + Math.floor(n / per) * 130, y + 18 + (n % per) * rh, Math.min(10, rh - 1), { b: st === 'no' || st === 'om' ? 1 : 0 }); });
    pages.push(o);
  });
  save(`Informes ${t.title}.pdf`, OMR.pdf(pages));
}

/* ================= Eventos ================= */
const act = {
  newTest() { dlg.innerHTML = `<h1>Nueva prueba</h1><div class="grid g2" style="margin:16px 0"><button class="op" data-a="newEv"><b>Elaborar la prueba completa</b><span>Escribe textos y preguntas. La hoja de respuestas y la pauta se arman solas.</span></button><button class="op" data-a="newSheet"><b>Solo la hoja de respuestas</b><span>Ya tienes la prueba hecha en Word o en papel.</span></button><button class="op" data-a="irEns"><b>Ensayo PAES o SIMCE</b><span>Elige textos de tu banco. La app mezcla y arma las formas A y B.</span></button></div><button type="button" data-a="closeD">Cancelar</button>`; if (!dlg.open) dlg.showModal(); },
  newEv() { const cs = courses(); dlg.innerHTML = `<form id="evF"><h1>Elaborar una prueba</h1><br><label>Nombre de la prueba<input id="ev_t" required maxlength="80" placeholder="Comprensión de lectura: narración"></label>${cs.length ? `<h3 style="margin-top:16px">Cursos</h3><div class="row">${cs.map(c => `<label class="ck"><input type="checkbox" name="curso" value="${c.id}" ${cs.length === 1 ? 'checked' : ''}>${h(c.name)}</label>`).join('')}</div>` : ''}<div class="row" style="margin-top:18px"><button class="pri">Empezar a escribir</button><button type="button" data-a="closeD">Cancelar</button></div></form>`; $('#ev_t').focus(); },
  newSheet() { dlg.innerHTML = '<h1>Nueva prueba</h1><br>' + form({ ...blank(), prof: tests().find(x => x.prof)?.prof || '', cole: tests().find(x => x.cole)?.cole || '', logo: tests().find(x => x.logo)?.logo || '', courses: courses().length === 1 ? [courses()[0].id] : [] }, true); if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; },
  closeD() { dlg.close(); }, demo,
  cam() { stream ? stopCam() : startCam(); },
  repl(b) { const s = scans.find(x => x.id === b.dataset.s), t = T(s.tid), old = clone(results(t, s.c).find(x => x.n === s.n)); store(s); drawScans(); toast('Hoja reemplazada', () => { putRes(t, s.c, s.n, old); s.st = 'dup'; drawScans(); }); },
  fix(b) { const s = scans.find(x => x.id === b.dataset.s), q = +b.dataset.q; s.r.a = s.r.a.slice(0, q) + b.dataset.v + s.r.a.slice(q + 1); s.r.dub = s.r.dub.filter(x => x !== q); if (s.st === 'ok') store(s); drawScans(); },
  sform(b) { const s = scans.find(x => x.id === b.dataset.s); s.r = otraForma(T(s.tid), s.r, +b.dataset.v); s.form = false; if (s.st === 'ok') store(s); drawScans(); },
  async disc(b) {
    const s = scans.find(x => x.id === b.dataset.s), t = T(s.tid);
    if (s.st === 'ok') { if (!await ask('Se borrará el resultado guardado de esta hoja.', 'Borrar hoja')) return; putRes(t, s.c, s.n, null); }
    scans = scans.filter(x => x !== s); lastSig = ''; drawScans();
  },
  open(b) { openRes(b.dataset.k, +b.dataset.n); },
  eda(b) { const q = +b.dataset.q, v = ed.r.a[q] === b.dataset.v ? '-' : b.dataset.v; ed.r.a = ed.r.a.slice(0, q) + v + ed.r.a.slice(q + 1); ed.r.dub = ed.r.dub.filter(x => x !== q); drawEd(); dlg.querySelector(`[data-a=eda][data-q="${q}"][data-v="${b.dataset.v}"]`)?.focus({ preventScroll: true }); },
  edf(b) { ed.r = otraForma(T(cur.id), ed.r, +b.dataset.v); drawEd(); },
  aiok(b) { ed.r.d[+b.dataset.i] = +b.dataset.v; drawEd(); },
  eds() { ed.r.dub = []; ed.r.ts = Date.now(); putRes(T(cur.id), ed.cid, ed.n, ed.r); dlg.close(); render(); toast('Resultado guardado'); },
  edx() { dlg.close(); },
  async edel() { if (!await ask('Se borrarán las respuestas y la nota de este estudiante en esta prueba.', 'Borrar hoja')) return; putRes(T(cur.id), ed.cid, ed.n, null); dlg.close(); render(); },
  xls() { xls(T(cur.id)); }, rep() { reports(T(cur.id)); },
  key(b) { const q = +b.dataset.q; setKey(q, k => { k = k === '*' ? '' : k; return k.includes(b.dataset.v) ? k.replace(b.dataset.v, '') : [...k + b.dataset.v].sort().join(''); }); },
  anul(b) { setKey(+b.dataset.q, k => k === '*' ? T(cur.id).ek?.[+b.dataset.q] || '' : '*'); },
  bulk() {
    const t = clone(T(cur.id)), f = Math.min(selForm, nf_(t) - 1), old = clone(t), tr = $('#tramo').value, Q = OMR.qinfo(t), s = []; let done = [];
    for (const c of $('#pega').value.toUpperCase()) { if (!/[A-Z\d]/.test(c)) continue; const i = Q[s.length]; if (i && i.it.type !== 'sec' && /\d/.test(c)) continue; const k = i ? i.lab.indexOf(c) : 0; if (k < 0) return toast(`La clave «${c}» no sirve para la pregunta ${s.length + 1}, que admite ${i.lab.join(', ')}. No cambié nada.`); s.push(L[k]); }
    if (s.length) { s.slice(0, t.nQ).forEach((c, i) => t.keys[f][i] = c); done.push(`${Math.min(s.length, t.nQ)} claves`); if (s.length > t.nQ) done.push(`sobraron ${s.length - t.nQ}`); }
    let n = 0; for (const p of tr.split(/[;\n]/)) { const m = p.trim().match(/^(\d+)\s*(?:[-–a]\s*(\d+))?\s*[:.]?\s+(.+)$/); if (m) for (let q = +m[1]; q <= Math.min(t.nQ, +(m[2] || m[1])); q++) if (q > 0) { t.tags[q - 1] = m[3].trim(); n++; } }
    if (n) done.push(`${n} habilidades`); if (!done.length) return toast('No encontré claves ni tramos para aplicar.');
    t.tags = Array.from({ length: t.nQ }, (_, i) => t.tags[i] || ''); put('t-' + t.id, t); render(); toast('Aplicado: ' + done.join(', '), () => { put('t-' + t.id, old); render(); });
  },
  pdfB() { const t0 = T(cur.id), t = conCurso(t0, C(cidOf(t0))); save(`Hoja en blanco ${t.title}.pdf`, OMR.pdf(OMR.sheetPages(t, { logo: logoOf(t.logo) }))); impreso(t0); },
  pdfN() { const t0 = T(cur.id), c = C(cidOf(t0)), t = conCurso(t0, c), alt = $('#altF')?.checked, logo = logoOf(t.logo); save(`Hojas ${c.name} ${t.title}.pdf`, OMR.pdf(c.students.flatMap((s, i) => doble(t, { logo, n: s.n, name: s.name, course: c.name, courseCode: c.code, form: t.forms > 1 && alt ? i % t.forms : null })))); impreso(t0); },
  addDev() { if (document.querySelectorAll('.dv').length > 5) return toast('El máximo es 6 preguntas de desarrollo.'); $('#devs').insertAdjacentHTML('beforeend', devRow({ name: '', max: 4, esp: 8, rub: '' })); },
  noLogo() { $('#f_logo').value = ''; $('#logoB').innerHTML = logoBox(''); },
  addIt() { $('#its').insertAdjacentHTML('beforeend', itRow({ id: uid(), type: 'vf', n: 10, opt: 2 })); },
  delIt(b) { b.closest('.it').remove(); },
  devq() {
    const t = T(cur.id), D = t.dev.map((d, i) => [d, i]).filter(x => x[0].max), rows = rowsOf(t, selCourse === '*' ? '' : cidOf(t)).filter(x => x.r || !t.nQ);
    if (!rows.length) return toast('Primero escanea las hojas de este curso.');
    dlg.innerHTML = `<h2 style="margin:0 0 8px">Puntajes de desarrollo</h2><p class="s">Se guardan al escribirlos. Deja en blanco lo que falte corregir.</p>${t.ens ? D.map(([d, i]) => `<details><summary>${h(/^\d+\. /.test(d.name) ? d.name : `${i + 1}. ${d.name}`)}</summary><p class="s" style="white-space:pre-line">${h([t.tt?.[d.tx]?.title && 'Texto: ' + t.tt[d.tx].title, d.sk].filter(Boolean).join(' · '))}${d.rub ? `\nRespuesta esperada: ${h(d.rub)}` : ''}</p></details>`).join('') : ''}<div class="scroll"><table><thead><tr><th>Estudiante</th>${D.map(([d, i]) => `<th title="${h(d.name)}">Pregunta ${i + 1}<br>de 0 a ${d.max}</th>`).join('')}</tr></thead><tbody>${rows.map(({ c, s, r }) => `<tr><td>${s.n}. ${h(s.name)}</td>${D.map(([d, i]) => `<td><input id="dq${c.id}_${s.n}_${i}" style="width:84px;margin:0" type="number" inputmode="decimal" min="0" max="${d.max}" step="0.5" value="${r?.d?.[i] ?? ''}" data-c="dq" data-k="${c.id}" data-n="${s.n}" data-i="${i}" aria-label="${h(s.name)}, pregunta ${i + 1}"></td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="row" style="margin-top:14px"><button class="pri" data-a="devx">Listo</button></div>`; dlg.showModal();
  },
  jusq() {
    const t = T(cur.id), Q = OMR.qinfo(t), rows = rowsOf(t, selCourse === '*' ? '' : cidOf(t)).filter(x => x.r), toca = (x, q) => x.g.st[q] === 'ok' && OMR.needJ(Q[q].it, x.r.a[q]);
    if (!rows.length) return toast('Primero escanea las hojas de este curso.');
    const qs = Q.map((_, q) => q).filter(q => rows.some(x => toca(x, q))); if (!qs.length) return toast('No hay justificaciones por revisar: nadie marcó bien una pregunta que deba justificarse.');
    dlg.innerHTML = `<h2 style="margin:0 0 8px">Puntajes de justificación</h2><p class="s">Aparecen solo las respuestas bien marcadas que llevan justificación. Se guardan al elegirlas.</p><div class="scroll"><table><thead><tr><th>Estudiante</th>${qs.map(q => `<th>Pregunta ${q + 1}</th>`).join('')}</tr></thead><tbody>${rows.map(x => `<tr><td>${x.s.n}. ${h(x.s.name)}</td>${qs.map(q => `<td>${toca(x, q) ? selJ(x.r.j?.[q], Q[q].it.jp, `data-c="jq" data-k="${x.c.id}" data-n="${x.s.n}" data-q="${q}" style="width:120px;margin:0" aria-label="${h(x.s.name)}, pregunta ${q + 1}"`) : '<span class="s">No corresponde</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="row" style="margin-top:14px"><button class="pri" data-a="devx">Listo</button></div>`; dlg.showModal();
  },
  devx() { dlg.close(); render(); },
  delDev(b) { b.closest('.dv').remove(); },
  dupT() { const t = clone(T(cur.id)), u = tests().map(x => x.code), e = get('e-' + t.id); t.id = uid(); delete t.imp; t.at = Date.now(); t.title = 'Copia de ' + t.title; do t.code = 1 + Math.floor(Math.random() * 4094); while (u.includes(t.code)); put('t-' + t.id, t); if (e) put('e-' + t.id, { id: t.id, ev: { ...(e.base || e.ev), title: t.title } }); location.hash = `p-${t.id}-ajustes`; setTimeout(() => toast('Prueba duplicada, sin resultados'), 60); },
  async delT() { const t = T(cur.id); if (!await ask(`Se eliminará «${t.title}» con todos sus resultados. No se puede deshacer.`, 'Eliminar prueba')) return; Object.keys(docs).filter(i => i.startsWith(`r-${t.id}-`)).forEach(del); if (t.ev) { const im = imgs(get('e-' + t.id)); del('e-' + t.id); im.filter(i => !all('').some(d => JSON.stringify(d).includes(`"${i}"`))).forEach(i => del('g-' + i)); } all('n-').filter(x => x.t === t.id).forEach(x => del('n-' + x.id)); del('t-' + t.id); location.hash = 'pruebas'; },
  async delC() { const c = C(cur.id), ts = tests().filter(t => t.courses.includes(c.id)); if (!await ask(`Se eliminará ${c.name}${ts.length ? ` y sus resultados en ${ts.length} ${ts.length === 1 ? 'prueba' : 'pruebas'}` : ''}, con todas sus calificaciones. No se puede deshacer.`, 'Eliminar curso')) return; ts.forEach(t => { if (get(`r-${t.id}-${c.id}`)) del(`r-${t.id}-${c.id}`); put('t-' + t.id, { ...t, courses: t.courses.filter(x => x !== c.id) }); }); all('n-').filter(x => x.c === c.id).forEach(x => lbQuita(x.id, c.id)); del('c-' + c.id); location.hash = 'cursos'; },
  renC() { const c = C(cur.id); dlg.innerHTML = `<form id="renF"><div class="grid g2"><label>Nombre del curso<input id="ren" required maxlength="20" value="${h(c.name)}"></label>${coleBox(c.cole, c.logo)}</div>${courses().length > 1 ? '<label class="ck" style="margin-top:8px"><input type="checkbox" id="c_all"> Usar este establecimiento y logo en todos mis cursos</label>' : ''}<div class="row" style="margin-top:12px"><button class="pri">Guardar</button><button type="button" data-a="closeD">Cancelar</button></div></form>`; dlg.showModal(); },
  stu(b) { const s = C(cur.id).students.find(x => x.n === +b.dataset.n); dlg.innerHTML = `<form id="stuF" data-n="${s.n}"><label>Estudiante N° ${s.n}<input id="stN" required maxlength="60" value="${h(s.name)}"></label><div class="row" style="margin-top:12px"><button class="pri">Guardar</button><button type="button" data-a="closeD">Cancelar</button><button type="button" class="lnk" data-a="delS" data-n="${s.n}">Quitar del curso</button></div></form>`; dlg.showModal(); },
  async delS(b) {
    const c = clone(C(cur.id)), n = +b.dataset.n; if (!await ask('Se quitará de la lista y se borrarán sus resultados y calificaciones.', 'Quitar')) return;
    tests().filter(t => t.courses.includes(c.id) && results(t, c.id).some(r => r.n === n)).forEach(t => putRes(t, c.id, n, null)); all('n-').filter(x => x.c === c.id && get(`r-${x.id}-${c.id}`)?.res[n]).forEach(x => putRes(x, c.id, n, null)); c.students = c.students.filter(s => s.n !== n); put('c-' + c.id, c); dlg.close(); render();
  },
  bak() { save(`Respaldo Lapiz Mina ${today()}.json`, JSON.stringify({ app: 'lapiz-mina', v: 1, docs })); }
};
function setKey(q, fn) {
  const t = clone(T(cur.id)), f = Math.min(selForm, nf_(t) - 1), k = t.keys[f] ??= []; for (let i = 0; i < t.nQ; i++) k[i] ??= '';
  k[q] = fn(k[q]); put('t-' + t.id, t);
  const row = main.querySelectorAll('.q')[q]; row.querySelectorAll('.bb button').forEach(b => { const on = k[q].includes(b.dataset.v); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const a = row.querySelector('[data-a=anul]'); a.textContent = k[q] === '*' ? 'Anulada: reactivar' : 'Anular'; a.setAttribute('aria-pressed', k[q] === '*');
  const m = k.slice(0, t.nQ).filter(x => !x).length; $('#miss').textContent = m ? `Faltan ${m} respuestas.` : 'Pauta completa.';
}
const chg = {
  curso(e) { selCourse = e.value || '*'; if (cur.tab !== 'escanear' && cur.tab) render(); },
  orden(e) { sort = e.value; render(); }, forma(e) { selForm = +e.value; render(); },
  sc(e) { const s = scans.find(x => x.id === e.dataset.s); s.c = e.value; s.st = 'who'; drawScans(); },
  sn(e) { const s = scans.find(x => x.id === e.dataset.s); if (!e.value || !s.c) return; s.n = +e.value; const old = results(T(s.tid), s.c).find(x => x.n === s.n); if (old && old.a !== s.r.a) s.st = 'dup'; else store(s); drawScans(); },
  edd(e) { const m = T(cur.id).dev[+e.dataset.i].max; ed.r.d[+e.dataset.i] = e.value === '' ? null : Math.min(m, Math.max(0, num(e.value, 0))); drawEd(); },
  async logo(e) { if (!e.files[0]) return; try { const id = await addLogo(e.files[0]); if (!$('#f_logo')) return; $('#f_logo').value = id; $('#logoB').innerHTML = logoBox(id); toast('Logo cargado. Guarda los cambios para usarlo.'); } catch { toast('No se pudo abrir esa imagen. Prueba con un PNG o JPG.'); } e.value = ''; },
  ity(e) { const b = e.closest('.it'), g = c => b.querySelector(c), ty = e.value; b.outerHTML = itRow({ id: b.dataset.id, type: ty, n: ty === 'sec' ? 5 : ty === 'par' ? Math.min(10, g('.in').value) : g('.in').value, opt: ty === 'par' ? 5 : 4, title: g('.ti').value }); },
  edj(e) { ed.r.j = { ...ed.r.j, [e.dataset.q]: e.value === '' ? null : +e.value }; drawEd(); },
  jq(e) { const t = T(cur.id), r = clone(results(t, e.dataset.k).find(x => x.n === +e.dataset.n)); r.j = { ...r.j, [e.dataset.q]: e.value === '' ? null : +e.value }; putRes(t, e.dataset.k, r.n, r); },
  dq(e) { const t = T(cur.id), i = +e.dataset.i, m = t.dev[i].max, r = clone(results(t, e.dataset.k).find(x => x.n === +e.dataset.n) || { n: +e.dataset.n, f: 0, a: '-'.repeat(t.nQ), dub: [], ts: Date.now() }); r.d = t.dev.map((_, j) => r.d?.[j] ?? null); r.d[i] = e.value === '' ? null : Math.min(m, Math.max(0, num(e.value, 0))); e.value = r.d[i] ?? ''; putRes(t, e.dataset.k, r.n, r); },
  pts(e) { const t = clone(T(cur.id)); t.pts = Array.from({ length: t.nQ }, (_, i) => t.pts[i] ?? 1); t.pts[+e.dataset.q] = Math.max(0, num(e.value, 1)); put('t-' + t.id, t); },
  tag(e) { const t = clone(T(cur.id)); t.tags = Array.from({ length: t.nQ }, (_, i) => t.tags[i] || ''); t.tags[+e.dataset.q] = e.value.trim(); put('t-' + t.id, t); },
  async xl(e) {
    if (!window.XLSX) return toast('El módulo de Excel aún se está cargando. Inténtalo en unos segundos.');
    try {
      const wb = XLSX.read(await e.files[0].arrayBuffer()), a = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 });
      const cols = Math.max(...a.map(r => r.length)), score = [...Array(cols).keys()].map(c => a.filter(r => typeof r[c] === 'string' && /\p{L}{2,}\s+\p{L}{2,}/u.test(r[c])).length), c = score.indexOf(Math.max(...score));
      const l = a.map(r => String(r[c] ?? '').trim()).filter((x, i) => /\p{L}/u.test(x) && !(i < 8 && /nombre|estudiante|alumn|apellido|curso/i.test(x))); $('#nc_list').value = l.join('\n'); toast(`${l.length} nombres encontrados. Revísalos antes de guardar.`);
    } catch { toast('No se pudo leer ese archivo.'); }
  },
  async rest(e) {
    try { const j = JSON.parse(await e.files[0].text()); if (j.app !== 'lapiz-mina') throw 0; const k = Object.entries(j.docs).filter(([i, v]) => /^[ctrgebonu]-[\w-]+$/.test(i) && v && typeof v === 'object'); if (!await ask(`El respaldo tiene ${k.length} elementos. Se sumarán a tus datos y reemplazarán los que coincidan.`, 'Recuperar')) return; k.forEach(([i, v]) => put(i, v)); render(); toast('Respaldo recuperado'); } catch { toast('Ese archivo no es un respaldo de Lápiz Mina.'); }
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) act[b.dataset.a]?.(b); });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('tr[data-a]')) act[e.target.dataset.a](e.target); });
document.addEventListener('change', e => { const t = e.target; if (t.id === 'foto' || t.id === 'fotos') { files(t.files).then(() => t.value = ''); return; } if (t.dataset.c) chg[t.dataset.c]?.(t); });
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'cfg') submitCfg(f);
  if (f.id === 'evF') crearEv($('#ev_t').value.trim(), [...f.querySelectorAll('[name=curso]:checked')].map(x => x.value));
  if (f.id === 'newC') { const c = { id: uid(), code: freeCode(), name: $('#nc_name').value.trim(), cole: $('#c_cole').value.trim(), logo: $('#f_logo').value, students: parseList($('#nc_list').value) }; put('c-' + c.id, c); location.hash = 'c-' + c.id; setTimeout(() => toast(`Curso guardado con ${c.students.length} estudiantes`), 60); }
  if (f.id === 'addS') { const c = clone(C(cur.id)), n = c.students.length; c.students = parseList($('#as_list').value, c.students); put('c-' + c.id, c); render(); toast(`${c.students.length - n} estudiantes agregados`); }
  if (f.id === 'renF') { const x = { cole: $('#c_cole').value.trim(), logo: $('#f_logo').value }, all = $('#c_all')?.checked; put('c-' + cur.id, { ...C(cur.id), ...x, name: $('#ren').value.trim() }); if (all) courses().filter(c => c.id !== cur.id).forEach(c => put('c-' + c.id, { ...c, ...x })); dlg.close(); render(); toast(all ? 'Cambios guardados en todos tus cursos' : 'Curso guardado'); }
  if (f.id === 'stuF') { const c = clone(C(cur.id)); c.students.find(s => s.n === +f.dataset.n).name = $('#stN').value.trim(); put('c-' + c.id, c); dlg.close(); render(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && stream) stopCam(); });
addEventListener('hashchange', () => { if (dlg.open) dlg.close(); $('#toast').hidden = true; render(); scrollTo(0, 0); });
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

/* ================= Guías =================
   u-<id> guarda la guía completa: { id, at, mod, mo, title, etq, ev }. Se escribe en guia.html, con el mismo formato impreso de las pruebas. */
const guias = () => all('u-').sort((a, b) => (b.mod || b.at) - (a.mod || a.at)), G = id => get('u-' + id);
const MOLDES = [['contenido', 'Guía de contenido', 'Explicación, concepto clave, ejemplo, práctica y cierre'], ['lectura', 'Guía de lectura', 'Texto, vocabulario, preguntas por habilidad y escritura'], ['ejercicios', 'Guía de ejercicios', 'Recordatorio y actividades variadas'], ['blanco', 'En blanco', 'Agregas solo las piezas que necesites']];
const dia_ = t => { const d = new Date(t), z = x => String(x).padStart(2, '0'); return `${z(d.getDate())}-${z(d.getMonth() + 1)}-${d.getFullYear()}`; };
function vGuias() {
  const l = guias();
  if (!l.length) return `<h1>Guías</h1><p>Crea guías de contenido, de lectura o de ejercicios con el mismo formato de tus pruebas. Se responden en la misma hoja y tienen su pauta aparte.</p><button class="pri" data-a="guNew">Crear una guía</button>`;
  return `<div class="row sp"><h1>Guías</h1><button class="pri" data-a="guNew">Crear una guía</button></div><ul class="list gul">${l.map(g => `<li><a class="item" href="#guia-${g.id}"><div><b>${h(g.title || 'Guía sin nombre')}</b><br><span class="s">${h([g.etq, 'Cambiada el ' + dia_(g.mod || g.at)].filter(Boolean).join(' · '))}</span></div></a><div class="row"><button data-a="guDup" data-id="${g.id}" aria-label="Duplicar ${h(g.title)}">Duplicar</button><button class="lnk" data-a="guDel" data-id="${g.id}" aria-label="Eliminar ${h(g.title)}">Eliminar</button></div></li>`).join('')}</ul>`;
}
const vGuia = g => `<div class="row edh"><h1 id="edT">${h(g.title || 'Guía sin nombre')}</h1><div class="tabs"><a href="#guias">Volver a mis guías</a></div></div><iframe id="elab" data-id="${g.id}" src="guia.html" title="Editor de la guía" allow="fullscreen; autoplay; screen-wake-lock" allowfullscreen></iframe>`;
/* Puente con el editor de guías */
window.guias = {
  img: id => window.elaborar.img(id), subir: (f, logo) => window.elaborar.subir(f, logo), archivo: save, banco: () => clone(banco()),
  datos() {
    const g = G($('#elab')?.dataset.id || cur.id);
    return { ev: g?.ev || null, mo: g?.mo, def: g?.def || {}, cursos: courses().map(c => ({ id: c.id, name: c.name, cole: c.cole || '', logo: c.logo || '' })) };
  },
  guardar(ev) {
    const id = $('#elab')?.dataset.id, g = id && G(id); if (!g) return; const { def, ...x } = g, title = ev.title.trim();
    put('u-' + id, { ...x, ev, title, etq: ev.etq.trim(), mod: Date.now() }); if (cur.id === id && $('#edT')) $('#edT').textContent = title || 'Guía sin nombre';
  }
};
Object.assign(act, {
  guNew() { dlg.innerHTML = `<form id="guF"><h1>Crear una guía</h1><br><label>Nombre de la guía<input id="gu_t" required maxlength="80" placeholder="El narrador: quién cuenta la historia"></label><br><fieldset class="tipo"><legend><b>Con qué quieres partir</b></legend>${MOLDES.map(([k, n, d], i) => `<label><input type="radio" name="mo" value="${k}" ${i ? '' : 'checked'}><span><b>${n}</b><small>${d}</small></span></label>`).join('')}</fieldset><p class="s">El molde trae los títulos puestos. Después puedes quitar, agregar o mover cualquier parte.</p><div class="row"><button class="pri">Empezar a escribir</button><button type="button" data-a="closeD">Cancelar</button></div></form>`; dlg.showModal(); $('#gu_t').focus(); },
  guDup(b) { const g = clone(G(b.dataset.id)), id = uid(), title = 'Copia de ' + (g.title || 'guía sin nombre'); put('u-' + id, { ...g, id, at: Date.now(), mod: Date.now(), title, ...(g.ev ? { ev: { ...g.ev, title } } : {}) }); location.hash = 'guia-' + id; setTimeout(() => toast('Guía duplicada'), 60); },
  async guDel(b) { const g = G(b.dataset.id); if (!await ask(`Se eliminará la guía «${g.title || 'sin nombre'}». No se puede deshacer.`, 'Eliminar guía')) return; const im = imgs(g.ev); del('u-' + g.id); limpiaImg(im); render(); }
});
document.addEventListener('submit', e => {
  const f = e.target; if (f.id !== 'guF') return; const id = uid(), at = Date.now(), title = $('#gu_t').value.trim(), l = guias().find(g => g.ev)?.ev || tests().find(x => x.id !== 'ejemploprueba' && (x.prof || x.cole || x.logo)) || {}, cs = courses().filter(c => c.cole || c.logo), c = cs.length && new Set(cs.map(c => c.cole + '|' + c.logo)).size === 1 ? cs[0] : {};
  put('u-' + id, { id, at, mod: at, mo: f.mo.value, title, etq: '', def: { title, prof: l.prof || '', cole: l.cole || c.cole || '', logo: l.logo || c.logo || '', subject: l.subject || 'Lengua y Literatura', nivel: l.nivel || '', paper: l.paper || 'oficio' } }); dlg.close(); location.hash = 'guia-' + id;
});

Object.assign(act, {
  async install() { installEv?.prompt(); await installEv?.userChoice; installEv = null; render(); },
  async mkLink() { await setLink(newCode()); render(); },
  async unlink() { if (await ask('Este equipo dejará de recibir cambios. Sus datos se mantienen.', 'Desvincular')) { await setLink(''); render(); } },
  qrScan,
  async wipe() {
    if (!await ask(`Se borrarán cursos, pruebas y notas de este equipo.${link ? ' En tus otros equipos se mantienen.' : ' Descarga un respaldo antes si los necesitas.'}`, 'Borrar todo')) return;
    Link.stop(); link = ''; await tx('items', 'readwrite', s => s.clear()); await tx('conf', 'readwrite', s => s.clear()); docs = {}; meta = {}; scans = []; clockMax = 0; ultimo.v = ''; location.hash = 'pruebas'; render(); toast('Datos borrados de este equipo');
  }
});
document.addEventListener('submit', e => { if (e.target.id === 'codeF') join(cleanCode($('#code').value)); });
async function boot() {
  try {
    idb = await openDb(); (await tx('items', 'readonly', s => s.getAll())).forEach(x => apply(x.k, x.v, x.ts));
  } catch { main.innerHTML = '<div class="wrap"><h1>No se puede guardar en este navegador</h1><p>Lápiz Mina necesita guardar datos en el equipo. Sal del modo privado o usa otro navegador.</p></div>'; return; }
  navigator.storage?.persist?.().catch(() => {});
  const c = await conf.get('link').catch(() => ''); link = c || ''; const inv = route().v === 'vincular' && cleanCode(route().id); if (inv) history.replaceState(null, '', '#datos');
  render(); if (link) Link.start(link); if (inv) join(inv);
}
addEventListener('hashchange', () => { const r = route(); if (r.v === 'vincular') { const c = cleanCode(r.id); location.hash = 'datos'; join(c); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && link && (!Link.peer || Link.peer.destroyed || Link.peer.disconnected)) Link.start(link); });
addEventListener('online', () => link && Link.start(link)); addEventListener('offline', () => { Link.state = 'net'; sync(); });
boot();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
