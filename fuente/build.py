"""Arma la app independiente (carpeta docs/) desde base/, src/ y vendor/."""
import re, shutil, hashlib, json, sys
from pathlib import Path
R = Path(__file__).resolve().parent; S = R / 'base'; O = R.parent / 'docs'; V = R / 'vendor'
O.mkdir(exist_ok=True); js = (S / 'app.js').read_text(); src = lambda n: (R / 'src' / n).read_text()
def cut(a, b, new):
    global js
    assert js.count(a) == 1 and js.count(b) == 1, (a, b); i = js.index(a); js = js[:i] + new + js[js.index(b, i):]
def rep(a, b):
    global js
    assert js.count(a) == 1, (js.count(a), a); js = js.replace(a, b)
cut('/* ================= Datos: copia local', '/* ================= Utilidades de interfaz', src('store.js') + '\n')
cut('let dl = null, ai = null;', 'const bubbles =', 'const ai = null;\n')
cut('async function aiGrade(', '/* ---------- análisis ---------- */', '')
rep("  ai(e) { if (e.files[0]) aiGrade(+e.dataset.i, e.files[0]); },\n", '')
cut('/* ---------- datos ---------- */', 'function demo() {', src('datos.js'))
cut('  bak() {', '};\nfunction setKey', "  bak() { save(`Respaldo Lapiz Mina ${today()}.json`, JSON.stringify({ app: 'lapiz-mina', v: 1, docs })); }\n")
cut('/* Conserva lo que se estaba escribiendo', 'connect();', src('boot.js')); js = js[:js.index('connect();')] + '}\n'
rep("[...new Set([...Object.keys(docs), ...Object.keys(pend)])].filter(i => i.startsWith(`r-${t.id}-`))", "Object.keys(docs).filter(i => i.startsWith(`r-${t.id}-`))")
rep("for (let i = 1; i < 128; i++) if (!u.includes(i)) return i; return 0;", "const f = Array.from({ length: 127 }, (_, i) => i + 1).filter(i => !u.includes(i)); return f[Math.floor(Math.random() * f.length)] || 0;")
rep("Rúbrica (opcional, no se imprime; la usa la sugerencia con IA)", "Rúbrica (opcional, no se imprime)")
rep("  sync();\n}\nfunction vHome", "  sync(); if (r.v === 'datos') drawQr();\n}\nfunction vHome")
assert not re.search(r'claude|pend\[|flush\(|persist\(\);', js, re.I), re.findall(r'.{40}(?:claude|pend\[|flush\(|persist\(\);).{20}', js, re.I)
(O / 'app.js').write_text(js); shutil.copy(S / 'omr.js', O)
(O / 'app.css').write_text("@font-face{font-family:Archivo;src:url(archivo.woff2) format('woff2');font-weight:100 900;font-stretch:62% 125%;font-display:swap}\n" + (S / 'app.css').read_text() + "#qr{border-radius:10px;max-width:100%}.code{font-size:20px;font-variant-numeric:tabular-nums;letter-spacing:.04em}\n")
for f in V.iterdir(): shutil.copy(f, O)
CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; media-src blob: mediastream:; connect-src 'self' https://0.peerjs.com wss://0.peerjs.com; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'"
(O / 'index.html').write_text(f'''<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="{CSP}">
<title>Lápiz Mina</title><meta name="description" content="Corrige pruebas con la cámara del celular.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#c4204b"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icono-192.png"><link rel="apple-touch-icon" href="icono-180.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Lápiz Mina"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="stylesheet" href="app.css"></head><body>
<header><a href="#pruebas" class="logo"><i></i><i class="on"></i><i></i> Lápiz Mina</a>
<nav><a href="#pruebas" data-n="pruebas">Pruebas</a><a href="#cursos" data-n="cursos">Cursos</a><a href="#datos" data-n="datos">Datos</a></nav><span id="sync" role="status"></span></header>
<main id="main"><p class="wrap">Abriendo tus pruebas…</p></main><dialog id="dlg"></dialog><div id="toast" role="status" hidden></div>
<script src="omr.js"></script><script src="qrcode.js"></script><script src="jsQR.js"></script><script src="peerjs.min.js"></script><script src="app.js"></script><script async src="xlsx.full.min.js"></script>
</body></html>
''')
(O / 'manifest.webmanifest').write_text(json.dumps({"name": "Lápiz Mina", "short_name": "Lápiz Mina", "description": "Corrige pruebas con la cámara del celular.", "lang": "es", "id": "./", "start_url": "./", "scope": "./", "display": "standalone", "background_color": "#ffffff", "theme_color": "#c4204b", "icons": [{"src": "icono-192.png", "sizes": "192x192", "type": "image/png"}, {"src": "icono-512.png", "sizes": "512x512", "type": "image/png"}, {"src": "icono-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}, ensure_ascii=False, indent=1))
files = sorted(p.name for p in O.iterdir() if p.name not in ('sw.js', '.nojekyll')); ver = hashlib.sha256(b''.join((O / f).read_bytes() for f in files)).hexdigest()[:12]
(O / 'sw.js').write_text(f"""const V = 'lapiz-mina-{ver}', F = {json.dumps(['./'] + [f for f in files if f != 'index.html'] )};
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F.map(u => new Request(u, {{ cache: 'reload' }})))).then(() => skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('lapiz-mina-') && x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {{ const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; e.respondWith(caches.open(V).then(async c => (await c.match(e.request.mode === 'navigate' ? './' : e.request, {{ ignoreSearch: true }})) || fetch(e.request))); }});
""")
(O / '.nojekyll').write_text(''); print('versión', ver, len(files), 'archivos')
