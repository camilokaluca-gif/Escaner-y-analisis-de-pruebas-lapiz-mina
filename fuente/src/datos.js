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
