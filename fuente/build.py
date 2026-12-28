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
cut('/* Conserva lo que se estaba escribiendo', 'connect();', (S / 'ensayos.js').read_text() + '\n' + (S / 'libro.js').read_text() + '\n' + (S / 'guias.js').read_text() + '\n' + src('boot.js')); js = js[:js.index('connect();')] + '}\n'
rep("[...new Set([...Object.keys(docs), ...Object.keys(pend)])].filter(i => i.startsWith(`r-${t.id}-`))", "Object.keys(docs).filter(i => i.startsWith(`r-${t.id}-`))")
rep("for (let i = 1; i < 128; i++) if (!u.includes(i)) return i; return 0;", "const f = Array.from({ length: 127 }, (_, i) => i + 1).filter(i => !u.includes(i)); return f[Math.floor(Math.random() * f.length)] || 0;")
rep("Rúbrica (opcional, no se imprime; la usa la sugerencia con IA)", "Rúbrica (opcional, no se imprime)")
rep("  sync();\n}\nfunction vHome", "  sync(); if (r.v === 'datos') drawQr();\n}\nfunction vHome")
assert not re.search(r'claude|pend\[|flush\(|persist\(\);', js, re.I), re.findall(r'.{40}(?:claude|pend\[|flush\(|persist\(\);).{20}', js, re.I)
(O / 'app.js').write_text(js); shutil.copy(S / 'omr.js', O)
(O / 'app.css').write_text("@font-face{font-family:Archivo;src:url(archivo.woff2) format('woff2');font-weight:100 900;font-stretch:62% 125%;font-display:swap}\n" + (S / 'app.css').read_text() + "#qr{border-radius:10px;max-width:100%}.code{font-size:20px;font-variant-numeric:tabular-nums;letter-spacing:.04em}\n")
for f in V.iterdir(): shutil.copy(f, O)
# editor de pruebas: página propia que se abre dentro de la app
A = 'Atkinson Hyperlegible Next'; face = lambda n, f, w, st='normal': f"@font-face{{font-family:'{n}';src:url({f}.woff2) format('woff2');font-weight:{w};font-style:{st}}}\n"
(O / 'elab.css').write_text(face(A, 'ah-400', 400) + face(A, 'ah-700', 700) + face(A, 'ah-400i', 400, 'italic') + face(A, 'ah-700i', 700, 'italic') + face('Lexend', 'lx-700', 700) + "@font-face{font-family:Archivo;src:url(archivo.woff2) format('woff2');font-weight:100 900;font-stretch:62% 125%}\n" + (S / 'elab.css').read_text())
for f in ('plantilla-ensayos.xlsx', 'doc.js', 'word.js', 'ejemplo.js', 'campos.js', 'elab.js', 'guiadoc.js', 'guiaej.js', 'pres.js', 'proyector.js', 'pptx.js', 'guia.js'): shutil.copy(S / f, O)
CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; media-src blob: mediastream:; connect-src 'self' https://0.peerjs.com wss://0.peerjs.com; manifest-src 'self'; frame-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'"
(O / 'index.html').write_text(f'''<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="{CSP}">
<title>Lápiz Mina</title><meta name="description" content="Corrige pruebas con la cámara del celular.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#c4204b"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icono-192.png"><link rel="apple-touch-icon" href="icono-180.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Lápiz Mina"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="stylesheet" href="app.css"></head><body>
<header><a href="#pruebas" class="logo"><i></i><i class="on"></i><i></i> Lápiz Mina</a>
<nav><a href="#pruebas" data-n="pruebas">Pruebas</a><a href="#ensayos" data-n="ensayos">Ensayos</a><a href="#guias" data-n="guias">Guías</a><a href="#libro" data-n="libro">Libro</a><a href="#cursos" data-n="cursos">Cursos</a><a href="#datos" data-n="datos">Datos</a></nav><span id="sync" role="status"></span></header>
<main id="main"><p class="wrap">Abriendo tus pruebas…</p></main><dialog id="dlg"></dialog><div id="toast" role="status" hidden></div>
<script src="omr.js"></script><script src="qrcode.js"></script><script src="jsQR.js"></script><script src="peerjs.min.js"></script><script src="app.js"></script><script async src="xlsx.full.min.js"></script>
</body></html>
''')
IC = lambda c, t, x: f'<button class="ic" data-a="fmt" data-c="{c}" title="{t}" aria-label="{t.split(" (")[0]}">{x}</button>'
PAPEL = '<label class="ck">Papel <select id="papel" style="width:auto;margin:0"><option value="oficio">Oficio</option><option value="carta">Carta</option></select></label><label class="ck"><input type="checkbox" id="facil">Lectura fácil</label>'
FIN = '<span class="fin"><button data-a="word">Descargar Word</button><button class="pri" data-a="print">Imprimir o guardar PDF</button></span></header>'
ZOOM = '<span class="z"><span class="s" id="tot"></span><button class="ic" data-a="zout" aria-label="Alejar">−</button><button class="ic" style="width:56px" data-a="zfit" id="zz" title="Ajustar al ancho"></button><button class="ic" data-a="zin" aria-label="Acercar">+</button></span></div>'
COLA = '<div id="host" aria-hidden="true"></div><div id="print"></div><div id="toast" role="status" hidden></div>\n<dialog id="dp"><h2>Pegar preguntas desde Word</h2><p class="s" style="margin:0 0 8px">Cada pregunta con su número y cada alternativa con su letra. Pon un asterisco (*) en la correcta. Ejemplo:<br>1. ¿Quién narra el cuento?<br>A) Un vecino<br>*B) Un narrador en tercera persona</p><label>Preguntas<textarea id="pt"></textarea></label><p id="pr" role="status" style="min-height:22px;margin:8px 0"></p><div class="row"><button class="pri" data-a="pegarOk">Agregar preguntas</button><button data-a="cerrar">Cancelar</button></div></dialog>'
(O / 'elaborar.html').write_text(f'''<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="{CSP}"><title>Prueba</title><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="elab.css"><style id="hojaP"></style></head><body data-app="elaborar" data-max="8">
<header id="bar">{IC('bold', 'Negrita (Ctrl+B)', '<b>N</b>')}{IC('italic', 'Cursiva (Ctrl+I)', '<i>K</i>')}{IC('underline', 'Subrayado (Ctrl+U)', '<u>S</u>')}<button id="undo" data-a="undo" disabled>Deshacer</button>
{PAPEL}<label class="ck" id="foL" hidden>Forma <select id="fo" style="width:auto;margin:0"><option value="0">A</option><option value="1">B</option></select></label><label class="ck" id="cuL" hidden>Logo de <select id="cu" style="width:auto;margin:0"></select></label>
{FIN}
<p id="chico">Para escribir la prueba, abre Lápiz Mina en un computador. Aquí puedes revisarla.</p>
<div id="ed"><div id="main"></div></div>
<div id="pv"><div id="tabs" role="tablist"><button role="tab" data-v="prueba">Prueba</button><button role="tab" data-v="hoja">Hoja de respuestas</button><button role="tab" data-v="pauta">Pauta</button>{ZOOM}<div id="est" role="status" hidden></div><div id="al" hidden></div><div id="nota" hidden></div><div id="sc"><div id="pages"></div></div></div>
{COLA}
<script src="omr.js"></script><script src="doc.js"></script><script src="word.js"></script><script src="ejemplo.js"></script><script src="campos.js"></script><script src="elab.js"></script></body></html>
''')
(O / 'guia.html').write_text(f'''<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="{CSP.replace("frame-src 'self'", "frame-src https://www.youtube-nocookie.com")}"><title>Guía</title><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="elab.css"><style id="hojaP"></style></head><body data-app="guias" data-max="30">
<header id="bar">{IC('bold', 'Negrita (Ctrl+B)', '<b>N</b>')}{IC('italic', 'Cursiva (Ctrl+I)', '<i>K</i>')}{IC('underline', 'Subrayado (Ctrl+U)', '<u>S</u>')}<button id="undo" data-a="undo" disabled>Deshacer</button>
{PAPEL}{FIN.replace('<button data-a="word">', '<button class="solo-g" data-a="word">').replace('<button class="pri" data-a="print">', '<button class="pri solo-g" data-a="print">').replace('</span></header>', '<button class="solo-p" data-a="ppt">Descargar PPT</button><button class="pri solo-p" data-a="pres">Proyectar</button></span></header>')}
<p id="chico">Para escribir la guía, abre Lápiz Mina en un computador. Aquí puedes revisarla.</p>
<div id="ed"><div id="main"></div></div>
<div id="pv"><div id="tabs" role="tablist"><button role="tab" data-v="prueba">Guía</button><button role="tab" data-v="pauta">Pauta</button><button role="tab" data-v="pres">Presentación</button>{ZOOM}<div id="est" hidden></div><div id="al" hidden></div><div id="nota" hidden></div><div id="sc"><div id="pages"></div></div></div>
{COLA}
<dialog id="db"><h2>Traer del banco</h2><input id="dbF" type="search" placeholder="Buscar por título, tipo o nivel" aria-label="Buscar en el banco"><div id="dbC"></div><div class="row" style="margin-top:12px"><button class="pri" data-a="bkOk" id="dbOk">Agregar a la guía</button><button data-a="bkV" id="dbV">Elegir otro texto</button><button data-a="bkX">Cancelar</button></div></dialog>
<script src="doc.js"></script><script src="guiadoc.js"></script><script src="word.js"></script><script src="ejemplo.js"></script><script src="guiaej.js"></script><script src="campos.js"></script><script src="pres.js"></script><script src="proyector.js"></script><script src="pptx.js"></script><script src="guia.js"></script></body></html>
''')
(O / 'manifest.webmanifest').write_text(json.dumps({"name": "Lápiz Mina", "short_name": "Lápiz Mina", "description": "Corrige pruebas con la cámara del celular.", "lang": "es", "id": "./", "start_url": "./", "scope": "./", "display": "standalone", "background_color": "#ffffff", "theme_color": "#c4204b", "icons": [{"src": "icono-192.png", "sizes": "192x192", "type": "image/png"}, {"src": "icono-512.png", "sizes": "512x512", "type": "image/png"}, {"src": "icono-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}, ensure_ascii=False, indent=1))
files = sorted(p.name for p in O.iterdir() if p.name not in ('sw.js', '.nojekyll')); ver = hashlib.sha256(b''.join((O / f).read_bytes() for f in files)).hexdigest()[:12]
(O / 'sw.js').write_text(f"""const V = 'lapiz-mina-{ver}', F = {json.dumps(['./'] + [f for f in files if f != 'index.html'] )};
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F.map(u => new Request(u, {{ cache: 'reload' }})))).then(() => skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('lapiz-mina-') && x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
self.addEventListener('fetch', e => {{ const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; e.respondWith(caches.open(V).then(async c => (await c.match(e.request.mode === 'navigate' && !/\\/(elaborar|guia)\\.html$/.test(u.pathname) ? './' : e.request, {{ ignoreSearch: true }})) || fetch(e.request))); }});
""")
(O / '.nojekyll').write_text(''); print('versión', ver, len(files), 'archivos')
