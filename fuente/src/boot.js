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
