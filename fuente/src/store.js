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
