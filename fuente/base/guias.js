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
