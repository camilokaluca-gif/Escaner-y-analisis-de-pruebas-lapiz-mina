/* ================= La guía: piezas, moldes, páginas, pauta y Word =================
   Comparte con las pruebas (doc.js) la forma de guardar textos, alternativas, V o F, pareados y secuencias.
   Regla propia: lo escrito entre [corchetes] sale como espacio en blanco en la guía y como respuesta en la pauta. */
const HAB = ['Localizar', 'Interpretar', 'Evaluar'];
const PZ = {
  exp: { g: 0, name: 'Explicación', d: 'Párrafos, listas e imagen' },
  rec: { g: 0, name: 'Recuadro', d: 'Concepto clave, ejemplo o aviso' },
  tab: { g: 0, name: 'Tabla', d: 'Con datos o con casillas para completar' },
  img: { g: 0, name: 'Imagen', d: 'Con un pie, si quieres' },
  txt: { g: 1, name: 'Texto de lectura', d: 'Pégalo o tráelo de tu banco', t: 'Lee' },
  pre: { g: 2, name: 'Preguntas abiertas', d: 'Con líneas para responder', t: 'Responde' },
  alt: { g: 2, name: 'Selección múltiple', d: 'Preguntas con alternativas', t: 'Selección múltiple', ins: 'Encierra la letra de la respuesta correcta.' },
  vf: { g: 2, name: 'Verdadero o falso', d: 'Con línea para corregir', t: 'Verdadero o falso', ins: 'Encierra V o F. Corrige las falsas en la línea.' },
  com: { g: 2, name: 'Completar', d: 'Oraciones con espacios en blanco', t: 'Completa', ins: 'Completa con la palabra que corresponde.' },
  par: { g: 2, name: 'Términos pareados', d: 'Unir conceptos y definiciones', t: 'Une', ins: 'Escribe en cada casilla la letra que corresponde.' },
  sec: { g: 2, name: 'Secuencia de hechos', d: 'Ordenar en una línea de tiempo', t: 'Ordena los hechos', ins: 'Escribe el número de cada hecho en la línea de tiempo.' },
  esp: { g: 2, name: 'Espacio libre', d: 'Líneas para escribir o recuadro para dibujar' },
  aut: { g: 2, name: 'Autoevaluación', d: 'Tabla para marcar con una X', t: 'Reviso mi aprendizaje', ins: 'Marca con una X.' }
};
const GRUPOS = ['Para explicar', 'Para leer', 'Para trabajar'];
const REC = { clave: 'Gris, para destacar', ejemplo: 'Borde punteado, para ejemplos', simple: 'Borde simple' };
const ALTO = { 1: 'Bajo', 2: 'Mediano', 3: 'Alto' }, APT = { 1: 22, 2: 34, 3: 50 };
Object.assign(nuevo, {
  pre: () => ({ id: uid(), q: '', esp: 3, sk: '', crit: '' }), aut: () => ({ id: uid(), q: '' }),
  tb: (h, n = 3) => ({ h, rows: Array.from({ length: n }, () => ({ id: uid(), c: h.map(() => '') })), num: false, alto: 1 }),
  pieza: (t, x = {}) => ({
    id: uid(), type: t, title: PZ[t].t || '', nro: t !== 'aut', ins: PZ[t].ins || '', parts: t === 'txt' ? [{ ...nuevo.txt(), num: false }] : t === 'alt' ? [nuevo.q(4)] : [],
    ...({ exp: { body: '' }, rec: { est: 'clave', bt: 'Concepto clave', body: '' }, tab: t === 'tab' ? { tb: nuevo.tb(['', '', '']) } : 0, img: { iw: 'M', pie: '' }, pre: { hab: true }, alt: { opt: 4, cols: 2 }, vf: { just: 1 }, com: { body: '', caja: true }, par: { ext: [] }, esp: { modo: 'lin', n: 6 }, aut: { lv: ['Lo logré', 'A medias', 'Todavía no'] } }[t] || {}),
    ...(nuevo[t] && !/txt/.test(t) && /^(pre|vf|par|sec|aut)$/.test(t) ? { rows: (t === 'par' || t === 'sec' ? [0, 0, 0] : [0]).map(nuevo[t]) } : {}), ...x
  }),
  guia: () => ({ gu: 1, paper: 'oficio', easy: false, title: '', etq: '', subject: '', nivel: '', prof: '', cole: '', logo: '', obj: '', items: [] })
});
/* Los tres moldes: títulos puestos y espacios vacíos */
const MOLDE = {
  contenido: ['Guía de contenido', () => [
    nuevo.pieza('pre', { title: 'Para empezar', rows: [{ ...nuevo.pre(), esp: 2 }] }), nuevo.pieza('exp', { title: 'Aprende' }), nuevo.pieza('rec'),
    nuevo.pieza('rec', { est: 'ejemplo', bt: 'Ejemplo resuelto' }), nuevo.pieza('pre', { title: 'Practica', rows: [nuevo.pre(), nuevo.pre()] }),
    nuevo.pieza('pre', { title: 'Para cerrar' }), nuevo.pieza('aut')]],
  lectura: ['Guía de lectura', () => [
    nuevo.pieza('pre', { title: 'Antes de leer', rows: [{ ...nuevo.pre(), esp: 2 }] }), nuevo.pieza('txt'),
    nuevo.pieza('tab', { title: 'Vocabulario', ins: 'Escribe qué crees que significa cada palabra según el texto. Después, revisa el diccionario y corrige si hace falta.', tb: nuevo.tb(['Palabra', 'Creo que significa', 'El diccionario dice']) }),
    nuevo.pieza('pre', { title: 'Comprende', rows: HAB.map((sk, i) => ({ ...nuevo.pre(), sk, esp: 2 + i })) }), nuevo.pieza('pre', { title: 'Crea', rows: [{ ...nuevo.pre(), esp: 8 }] })]],
  ejercicios: ['Guía de ejercicios', () => [
    nuevo.pieza('rec', { bt: 'Recuerda' }), nuevo.pieza('tab', { title: 'Clasifica' }), nuevo.pieza('vf'), nuevo.pieza('com'), nuevo.pieza('par'), nuevo.pieza('pre', { title: 'Corrige', rows: [{ ...nuevo.pre(), esp: 2 }] })]],
  blanco: ['', () => []]
};
/* Dos piezas lado a lado: comparten «jt» y van seguidas; la izquierda guarda en «an» su ancho (%). */
const largo = it => (it.rows || []).reduce((a, r) => a + (+r.esp || 0) + 1, 0);
const puedeL = it => /^(exp|rec|tab|img|esp|com)$/.test(it.type) || it.type === 'pre' && largo(it) <= 14; // con más líneas no queda espacio para escribir
const unidades = ev => { const o = [], l = ev.items; for (let i = 0; i < l.length; i++) o.push(l[i].jt && l[i + 1]?.jt === l[i].jt ? [i, ++i] : [i]); return o; };
function prepG(ev) {
  for (const u of unidades(ev)) { const [a, b] = u.map(i => ev.items[i]); if (b) { a.an = [33, 50, 67].includes(+a.an) ? +a.an : 50; delete b.an; } else { delete a.jt; delete a.an; } }
  for (const it of ev.items) {
    it.id ??= uid(); it.parts ??= []; for (const x of [...it.parts, ...(it.rows || []), ...(it.ext || []), ...(it.tb?.rows || [])]) if (x.k === 'txt') x.tid ??= uid(); else x.id ??= uid();
    if (it.type === 'par' || it.type === 'sec') ordenar(it);
  }
  return ev;
}
const romano = n => [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, '');
const romG = ev => { let k = 0; return ev.items.map(it => plain(it.title) && it.nro ? romano(++k) + '. ' : ''); };
/* ---------- espacios en blanco: [respuesta] ---------- */
const HUE = /\[(?![.…\s]*\])([^\[\]\n]+)\]/g, tieneH = s => String(s || '').search(HUE) >= 0, // «[...]» es texto omitido, no un espacio
  palabras = s => [...String(s || '').matchAll(HUE)].map(m => plain(m[1])).filter(Boolean);
const caja = it => [...new Set(palabras(it.body))].sort((a, b) => a.localeCompare(b, 'es')); // en orden alfabético no delata el orden de los espacios
const hue = (s, pau) => br(s).replace(HUE, (_, x) => pau ? `<b>${x}</b>` : `<span class="hu" style="width:${Math.min(150, Math.max(64, plain(x).length * 7 + 26))}pt"></span>`);
const sola = s => tieneH(s) && /^\s*\[[^\[\]\n]+\]\s*$/.test(plain(s)); // casilla completa para el estudiante
const vacia = s => !plain(s) || sola(s);
/* Ancho de columnas según lo que llevan escrito; las que se completan reciben buen espacio. Devuelve porcentajes. */
function anchos(tb, f_ = 1) { // f_: parte del ancho de la hoja que ocupa la tabla
  const n = tb.h.length, tot = tb.num ? 95 : 100, w = [], mn = [];
  for (let j = 0; j < n; j++) {
    const l = [tb.h[j], ...tb.rows.map(r => r.c[j])].map(s => plain(s).replace(/[\[\]]/g, '')), hue_ = tb.rows.length && tb.rows.every(r => vacia(r.c[j]));
    w.push(Math.max(hue_ ? 15 : 0, Math.min(100, Math.max(6, ...l.map(x => x.length))) ** .75)); mn.push(Math.min(tot / n, (Math.max(0, ...l.flatMap(x => x.split(/\s+/)).map(x => x.length)) * 6.8 + 18) / 5.5 / f_));
  }
  let p = w.map(x => x / w.reduce((a, b) => a + b) * tot); const f = p.map((x, j) => x < mn[j]), fijo = f.reduce((a, x, j) => a + (x ? mn[j] : 0), 0), resto = p.reduce((a, x, j) => a + (f[j] ? 0 : x), 0);
  p = p.map((x, j) => f[j] ? mn[j] : resto ? x * (tot - fijo) / resto : x); const t = p.reduce((a, b) => a + b); return p.map(x => x * tot / t);
}
/* ---------- párrafos y listas: las líneas que parten con «- » o «•» son viñetas ---------- */
const VI = /^((?:<[biu]>)*)\s*[-–•·]\s+/;
function bloques(s) { const o = []; for (const x of trozos(s, /\n/)) { const m = x.match(VI), t = m ? x.replace(VI, '$1') : x; m && o.at(-1)?.li ? o.at(-1).li.push(t) : o.push(m ? { li: [t] } : { p: t }); } return o; }
const blq = (b, pau) => b.li ? `<ul>${b.li.map(x => `<li>${hue(x, pau)}</li>`).join('')}</ul>` : `<p class="pa">${hue(b.p, pau)}</p>`;
const lineas = n => `<div class="rn">${'<i></i>'.repeat(Math.max(0, Math.min(30, Math.round(+n || 0))))}</div>`;
function filasTb(tb, P, pau, f) {
  const cg = `<colgroup>${tb.num ? '<col style="width:5%">' : ''}${anchos(tb, f).map(p => `<col style="width:${p.toFixed(2)}%">`).join('')}</colgroup>`, o = [], T = x => `<table class="tb">${cg}${x}</table>`;
  if (tb.h.some(plain)) o.push([T(`<tr>${tb.num ? '<th></th>' : ''}${tb.h.map((x, j) => `<th data-go="${P}.h.${j}">${br(x)}</th>`).join('')}</tr>`), 1]);
  tb.rows.forEach((r, i) => o.push([T(`<tr>${tb.num ? `<td class="k">${i + 1}</td>` : ''}${r.c.map((x, j) => { const v = vacia(x); return `<td data-go="${P}.rows.${i}.c.${j}"${v && !pau ? ` style="height:${APT[tb.alto] || 22}pt"` : ''}>${v && !pau ? '' : hue(x, pau)}</td>`; }).join('')}</tr>`), 0]));
  return o;
}
/* Con la imagen al costado, el texto que cabe junto a ella va en un solo bloque; el resto sigue a todo el ancho. */
const junto = (l, max = 1400, ren = 80) => { let n = 0, k = 0; while (k < l.length && n < max) n += (Math.floor(plain(l[k++]).length / ren) + 1) * ren; return k; };
const txB = b => b.li ? b.li.join(' ') : b.p;
const cuantasG = it => it.type === 'alt' ? it.parts.length : it.rows?.length || 0;
/* Qué se responde en cada pieza, para saber si va en la pauta */
const conPauta = it => ({ alt: () => it.parts.some(p => p.ok != null), pre: () => it.rows.some(r => plain(r.crit)), com: () => tieneH(it.body), exp: () => tieneH(it.body), rec: () => tieneH(it.body) || it.tb?.rows.some(r => r.c.some(tieneH)), tab: () => it.tb.rows.some(r => r.c.some(tieneH)) })[it.type]?.() ?? /^(vf|par|sec)$/.test(it.type);
function piezasG(ev, pau) {
  const o = []; let dst = o, ii; const add = (html, keep, x) => dst.push({ html, keep, i: ii, ...x }), rom = romG(ev), lad = it => !pau && !ev.easy && it.img ? it.lad : '';
  if (pau) add(`<div class="top"><div><div>Pauta de la guía · uso docente</div><h1>${vac(ev.title, 'Nombre de la guía')}</h1></div></div>`);
  else {
    const l2 = [ev.cole, ev.subject, ev.nivel, ev.prof && 'Docente: ' + ev.prof].filter(Boolean).map(esc).join(' · ');
    add(`<div class="top" data-go="title">${src(ev.logo) ? `<img src="${src(ev.logo)}" alt="">` : ''}<div>${l2 ? `<div>${l2}</div>` : ''}<h1>${vac(ev.title, 'Nombre de la guía')}</h1></div>${plain(ev.etq) ? `<b class="fo">${esc(ev.etq)}</b>` : ''}</div>`);
    add('<div class="id g"><div class="f">Nombre:<i></i></div><div class="f">Curso:<i></i></div><div class="f">Fecha:<i></i></div></div>');
    if (plain(ev.obj)) add(`<div class="bx" data-go="obj"><h3>Objetivo</h3>${br(ev.obj)}</div>`);
  }
  let hay = 0;
  const una = (it, i, an = 1) => {
    if (pau && !conPauta(it)) return; hay++; ii = i;
    const P = `items.${i}`, t = it.type, n = cuantasG(it);
    const cab = plain(it.title) || (pau ? plain(it.bt) || PZ[t].name : ''); if (cab) add(`<div class="it" data-go="${P}.title"><span>${rom[i]}${plain(it.title) ? esc(it.title) : cab}</span></div>`, 1);
    if (!pau && plain(it.ins)) add(`<div class="in" data-go="${P}.ins">${br(it.ins)}</div>`, 1);
    if (t === 'exp') { const b = bloques(it.body), l = lad(it), k = l && b.length ? junto(b.map(txB)) : 0; if (k) add(`<div class="ex fl" data-go="${P}.body">${foto(it, l)}${b.splice(0, k).map(x => blq(x, pau)).join('')}</div>`); else if (!pau && it.img) add(foto(it), 0); if (b.length) b.forEach(x => add(`<div class="ex" data-go="${P}.body">${blq(x, pau)}</div>`)); else if (!it.img) add(`<div class="ex" data-go="${P}.body"><p class="vac">Escribe la explicación</p></div>`); }
    if (t === 'rec') {
      const b = bloques(it.body), tb = it.tb ? filasTb(it.tb, P + '.tb', pau, an).map(x => x[0]).join('') : '';
      add(`<div class="rec ${it.est}${lad(it) ? ' fl' : ''}" data-go="${P}.body">${plain(it.bt) ? `<h3>${esc(it.bt)}</h3>` : ''}${pau ? '' : foto(it, lad(it))}${b.length ? b.map(x => blq(x, pau)).join('') : tb || it.img ? '' : '<p class="vac">Escribe el contenido del recuadro</p>'}${tb}</div>`);
    }
    if (t === 'tab') { filasTb(it.tb, P + '.tb', pau, an).forEach(x => add(x[0], x[1])); add('<div class="sep"></div>'); }
    if (t === 'img') add(it.img ? `<div data-go="${P}">${foto(it)}${plain(it.pie) ? `<p class="pie">${br(it.pie)}</p>` : ''}</div>` : `<div data-go="${P}"><p class="vac">Agrega una imagen</p></div>`);
    if (t === 'txt') it.parts.forEach((p, j) => add('', 0, { txt: p, go: `${P}.parts.${j}.body` }));
    if (t === 'esp') add(it.modo === 'cua' ? `<div class="cua" data-go="${P}.n" style="height:${Math.min(30, Math.max(1, +it.n || 1)) * 20}pt"></div>` : `<div data-go="${P}.n">${lineas(it.n)}</div>`);
    if (t === 'pre') {
      if (pau) it.rows.forEach((r, j) => add(`<table class="tb"><tr>${n > 1 ? `<td class="k">${j + 1}</td>` : ''}<td>${br(r.q)}${plain(r.crit) ? `${plain(r.q) ? '<br>' : ''}<b>Respuesta esperada:</b> ${br(r.crit)}` : ''}</td></tr></table>`));
      else {
        let a = ''; it.rows.forEach((r, j) => {
          if (it.hab && r.sk && r.sk !== a) add(`<div><h4>${esc(r.sk)}</h4></div>`, 1); a = r.sk;
          const q = plain(r.q) ? `<p>${br(r.q)}</p>` : n > 1 || !plain(it.ins) ? '<p class="vac">Escribe la pregunta</p>' : '';
          add(`<div class="pr ${n > 1 ? '' : 'u'}" data-go="${P}.rows.${j}.q">${n > 1 ? `<b>${j + 1}.</b>` : ''}<div>${q}${lineas(r.esp)}</div></div>`);
        });
      }
    }
    if (t === 'alt') {
      if (pau) { add(`<div class="kg">${it.parts.map((p, j) => `<span>${j + 1}. <b>${p.ok == null ? '¿?' : LT[p.ok]}</b></span>`).join('')}</div>`); return; }
      const col = ev.easy ? 1 : +it.cols; let g = []; const sale = () => { if (g.length) add(`<div class="qr ${g.length < 2 ? 'u' : ''}">${g.join('')}</div>`); g = []; };
      it.parts.forEach((p, j) => { const Q = `${P}.parts.${j}.`; g.push(`<div class="q" data-go="${Q}q"><b class="n">${j + 1}.</b><p>${vac(p.q, 'Escribe la pregunta')}</p>${foto(p)}${p.a.map((x, k) => `<div class="a" data-go="${Q}a.${k}"><b>${LT[k]})</b><span>${vac(x, 'Alternativa')}</span></div>`).join('')}</div>`); if (g.length >= col) sale(); }); sale(); add('<div class="sep"></div>');
    }
    if (t === 'vf') { it.rows.forEach((r, j) => add(pau ? `<table class="tb"><tr><td class="k">${j + 1}</td><td class="k">${r.ok || '¿?'}</td><td>${br(r.q)}${r.ok === 'F' && plain(r.crit) ? `<br><b>Corrección:</b> ${br(r.crit)}` : ''}</td></tr></table>`
      : `<table class="tb" data-go="${P}.rows.${j}.q"><tr><td class="k">${j + 1}</td><td>${vac(r.q, 'Escribe la sentencia')}${+it.just ? lineas(it.just) : ''}</td><td class="vfc"><i>V</i><i>F</i></td></tr></table>`)); add('<div class="sep"></div>'); }
    if (t === 'com') {
      const c = caja(it); if (!pau && it.caja && c.length) add(`<div class="ba" data-go="${P}.body">${c.map(x => `<span>${esc(x)}</span>`).join('')}</div>`, 1);
      const b = trozos(it.body, /\n/); b.length ? b.forEach(x => add(`<p class="${pau ? 'pa' : 'co'}" data-go="${P}.body">${hue(x, pau)}</p>`)) : add(`<p class="vac" data-go="${P}.body">Escribe las oraciones, con las respuestas entre [corchetes]</p>`);
    }
    if (t === 'par') {
      const DF = [...it.rows, ...it.ext]; if (pau) { add(`<div class="kg kp">${it.rows.map(r => `<span>${vac(r.c, '…')}: <b>${LT[it.ord.indexOf(r.id)]}</b></span>`).join('')}</div>`); return; }
      const cg = '<colgroup><col style="width:38pt"><col style="width:28%"><col style="width:27pt"><col></colgroup>', N = DF.length; add(`<table class="tb">${cg}<tr><th></th><th>Concepto</th><th></th><th>Definición</th></tr></table>`, 1);
      for (let k = 0; k < N; k++) { const r = it.rows[k], q = DF.findIndex(x => x.id === it.ord[k]), go = q < it.rows.length ? `rows.${q}.d` : `ext.${q - it.rows.length}.d`; add(`<table class="tb">${cg}<tr>${r ? `<td><i class="cj"></i></td><td data-go="${P}.rows.${k}.c">${vac(r.c, 'Concepto')}</td>` : '<td colspan="2"></td>'}<td class="k">${LT[k]}</td><td data-go="${P}.${go}">${vac(DF[q].d, 'Definición')}</td></tr></table>`, k < N - 1); } add('<div class="sep"></div>');
    }
    if (t === 'sec') {
      if (pau) { add(`<div class="kg kp">${it.rows.map((r, k) => `<span>${LUG[k]}: <b>${it.ord.indexOf(r.id) + 1}</b></span>`).join('')}</div>`); return; }
      add(`<div><table class="tb"><colgroup><col style="width:27pt"><col></colgroup>${it.ord.map((id, k) => { const j = it.rows.findIndex(r => r.id === id); return `<tr data-go="${P}.rows.${j}.t"><td class="k">${k + 1}</td><td>${vac(it.rows[j].t, 'Escribe el hecho')}</td></tr>`; }).join('')}</table><div class="tl"><div class="g" style="grid-template-columns:repeat(${n},1fr)">${it.rows.map((_, k) => `<div><i></i><small>${LUG[k]}</small></div>`).join('')}</div></div></div>`);
    }
    if (t === 'aut') { const cg = `<colgroup><col>${it.lv.map(() => '<col style="width:15%">').join('')}</colgroup>`; add(`<table class="tb ca">${cg}<tr><th></th>${it.lv.map((x, k) => `<th data-go="${P}.lv.${k}">${vac(x, '…')}</th>`).join('')}</tr></table>`, 1); it.rows.forEach((r, j) => add(`<table class="tb" data-go="${P}.rows.${j}.q">${cg}<tr><td>${vac(r.q, 'Escribe lo que debe revisar')}</td>${it.lv.map(() => '<td></td>').join('')}</tr></table>`, j < n - 1)); add('<div class="sep"></div>'); }
  };
  for (const u of unidades(ev)) {
    if (u.length < 2 || pau || ev.easy) { u.forEach(i => una(ev.items[i], i)); continue; } // en la pauta y en lectura fácil van una bajo la otra
    const a = ev.items[u[0]].an || 50, c = u.map((i, k) => { dst = []; una(ev.items[i], i, (k ? 100 - a : a) / 100); return `<div data-i="${i}">${dst.map(x => x.html).join('')}</div>`; });
    dst = o; ii = u[0]; add(`<div class="lado" style="grid-template-columns:minmax(0,${a}fr) minmax(0,${100 - a}fr)">${c.join('')}</div>`);
  }
  ii = undefined;
  if (pau && !hay) add('<p>Aquí aparecerán las respuestas a medida que las escribas: claves, verdadero o falso, respuestas esperadas y lo que pongas entre [corchetes].</p>');
  return o;
}
/* Un solo aviso por pieza: lo primero que falte */
function avisosG(ev) {
  const o = [], w = (m, p) => o.push({ m, p }), rom = romG(ev); if (!ev.title.trim()) w('Falta el nombre de la guía.', 'title');
  ev.items.forEach((it, i) => {
    const P = `items.${i}.`, N = `${plain(it.title) ? `«${rom[i]}${it.title.trim()}»` : `${PZ[it.type].name}${plain(it.bt) ? ` «${it.bt.trim()}»` : ''}`}: `, R_ = it.rows || [], de = (l, f) => l.findIndex(f); let k;
    switch (it.type) {
      case 'exp': if (!plain(it.body) && !it.img) w(N + 'falta la explicación.', P + 'body'); break;
      case 'rec': if (!plain(it.body) && !it.img && !it.tb) w(N + 'falta el contenido.', P + 'body'); break;
      case 'tab': if (it.tb.h.every(x => !plain(x)) && it.tb.rows.every(r => r.c.every(x => !plain(x)))) w(N + 'la tabla está vacía.', P + 'tb.h.0'); else if (it.title === 'Vocabulario' && (k = de(it.tb.rows, r => !plain(r.c[0]))) >= 0) w(N + 'faltan palabras.', `${P}tb.rows.${k}.c.0`); break;
      case 'img': if (!it.img) w(N + 'falta agregar la imagen.', P + 'pie'); break;
      case 'txt': if (it.parts.some(p => !plain(p.body) && !p.img)) w(N + 'falta el texto.', P + 'parts.0.body'); break;
      case 'com': if (!plain(it.body)) w(N + 'faltan las oraciones.', P + 'body'); else if (!tieneH(it.body)) w(N + 'aún no tiene espacios para completar.', P + 'body'); break;
      case 'pre': if ((k = de(R_, r => !plain(r.q))) >= 0 && !(R_.length < 2 && plain(it.ins))) w(N + (R_.length > 1 ? `falta la pregunta ${k + 1}.` : 'falta la pregunta.'), `${P}rows.${k}.q`); break;
      case 'aut': if ((k = de(R_, r => !plain(r.q))) >= 0) w(N + 'falta escribir qué se revisa.', `${P}rows.${k}.q`); break;
      case 'sec': if ((k = de(R_, r => !plain(r.t))) >= 0) w(N + `falta el hecho ${k + 1}.`, `${P}rows.${k}.t`); break;
      case 'par': if ((k = de(R_, r => !plain(r.c) || !plain(r.d))) >= 0) w(N + `falta completar la pareja ${k + 1}.`, `${P}rows.${k}.${plain(R_[k].c) ? 'd' : 'c'}`); else if ((k = de(it.ext, r => !plain(r.d))) >= 0) w(N + 'hay un distractor vacío.', `${P}ext.${k}.d`); break;
      case 'vf': if ((k = de(R_, r => !plain(r.q) || !r.ok)) >= 0) w(N + (plain(R_[k].q) ? `indica si la ${k + 1} es verdadera o falsa.` : `falta la sentencia ${k + 1}.`), `${P}rows.${k}.q`); break;
      case 'alt': if (!it.parts.length) w(N + 'no tiene preguntas.', P + 'title'); else if ((k = de(it.parts, p => !plain(p.q) || p.a.some(x => !plain(x)) || p.ok == null)) >= 0) { const p = it.parts[k], a = p.a.findIndex(x => !plain(x)); w(N + (!plain(p.q) ? `falta la pregunta ${k + 1}.` : a >= 0 ? `falta la alternativa ${LT[a]} de la ${k + 1}.` : `marca la respuesta correcta de la ${k + 1}.`), `${P}parts.${k}.${a >= 0 && plain(p.q) ? 'a.' + a : 'q'}`); }
    }
  });
  return o;
}
/* ---------- Word ---------- */
async function wordGuia(ev, pau) {
  const { W, Z, K, o, X, run, R, P, celda, tabla, hueco, parrafos, imagen, IW, H3, kc, cuerpo, empaca } = kitWord(ev), rom = romG(ev);
  const lin = (pau ? ['Pauta de la guía', 'uso docente'] : [ev.cole, ev.subject, ev.nivel, ev.prof && 'Docente: ' + ev.prof]).filter(Boolean).join(' · '), lg = pau ? '' : await imagen(ev.logo, 1, 1700, 1000), eq = !pau && plain(ev.etq), e = eq ? 2700 : 0, a = lg ? 2000 : 0;
  const tit = (lin ? P(run(lin, { z: 10 }), { af: 20 }) : '') + P(run(plain(ev.title), { b: 1, z: 16 }));
  o.push(lg || eq ? tabla([...(a ? [a] : []), W - a - e, ...(e ? [e] : [])], [(a ? celda(P(lg), a, { va: 'center' }) : '') + celda(tit, W - a - e, { va: 'center' }) + (e ? celda(P(run(eq, { b: 1, z: 13, f: 'Lexend' }), { jc: 'center', be: 60, af: 60 }), e, { box: 'tlbr', va: 'center' }) : '')], { sin: 1 }) : tit, hueco(4));
  if (!pau) {
    const g = 200, c1 = 6300, c2 = 1900, c3 = W - c1 - c2 - 2 * g, f = (t, w) => celda(P(run(t)), w, { box: 'b' }), v = celda('', g, { box: '' }); o.push(tabla([c1, g, c2, g, c3], [f('Nombre:', c1) + v + f('Curso:', c2) + v + f('Fecha:', c3)], { sin: 1 }), hueco());
    if (plain(ev.obj)) o.push(tabla([W], [celda(H3('Objetivo') + parrafos(ev.obj), W)]), hueco());
  }
  const hw = s => pau ? String(s ?? '').replace(HUE, '<b>$1</b>') : String(s ?? '').replace(HUE, (_, x) => '_'.repeat(Math.min(24, Math.max(10, plain(x).length + 5))));
  const bl = (s, x = {}) => bloques(s).map(b => b.li ? b.li.map(y => P(R(hw(y)), { bul: 1, h: 260, ...x })).join('') : P(R(hw(b.p)), { af: 80, ...x })).join('');
  const lins = (n, w = W, h = 0) => Array.from({ length: Math.max(0, Math.min(30, Math.round(+n || 0))) }, () => P((h ? '<w:r><w:tab/></w:r>' : '') + '<w:r><w:tab/></w:r>', { tab: w, lead: 1, af: 0, be: 110, ...(h ? { h } : {}) })).join('');
  const tbl = (tb, w0) => { const k = tb.num ? K : 0, p = anchos(tb, w0 / W), s = p.reduce((x, y) => x + y), ws = p.map(x => Math.round(x / s * (w0 - k))), al = { 1: 380, 2: 640, 3: 960 }[tb.alto] || 380, fl = [];
    if (tb.h.some(plain)) fl.push((k ? celda('', K, { gris: 1 }) : '') + tb.h.map((x, j) => celda(P(R(x, { b: 1 })), ws[j], { gris: 1 })).join(''));
    tb.rows.forEach((r, i) => fl.push({ alto: !pau && r.c.some(vacia) ? al : 0, c: (k ? kc(i + 1) : '') + r.c.map((x, j) => celda(vacia(x) && !pau ? '' : P(R(hw(x))), ws[j])).join('') })); return tabla([...(k ? [K] : []), ...ws], fl); };
  const junta = l => l.map((f, i) => { const k = x => i < l.length - 1 ? x.replace(/<w:pPr>/g, '<w:pPr><w:keepNext/>') : x; return f.c ? { ...f, c: k(f.c) } : k(f); }); // la tabla no se separa entre páginas
  const lad = it => !pau && !ev.easy && it.img ? it.lad : '', fin = P('', { af: 0, l: 20 }).replace('lineRule="auto"', 'lineRule="exact"');
  /* imagen a un costado: dos casillas sin borde, para que quede igual en cualquier versión de Word */
  const costado = async (it, l, w, ps, arma) => { // ps: párrafos; van al lado los que caben junto a la imagen y el resto sigue abajo
    const p = { S: .25, M: .38, L: .5 }[it.iw] || .38, g = 220, a = Math.round(w * p), b = w - a - g, im = await imagen(it.img, 1, a, 7200), [, x, y] = im.match(/cx="(\d+)" cy="(\d+)"/) || [0, 635, 635], ren = b / 108, k = junto(ps, y / 635 / 275 * ren, ren);
    const ci = celda(P(im), a), ct = celda(arma(ps.slice(0, k)), b), cg = celda('', g); return tabla(l === 'i' ? [a, g, b] : [b, g, a], [l === 'i' ? ci + cg + ct : ct + cg + ci], { sin: 1, m0: 1 }) + hueco(3) + (k < ps.length ? arma(ps.slice(k)) : ''); };
  const blL = l => bl(l.join('\n'));
  const una = async (it, i, W, o) => {
    if (pau && !conPauta(it)) return; const t = it.type, n = cuantasG(it), cab = plain(it.title) || (pau ? plain(it.bt) || PZ[t].name : '');
    if (cab) o.push(P(run(rom[i] + cab, { b: 1, f: 'Lexend' }), { k: 1, be: 180 })); if (!pau && plain(it.ins)) o.push(P(R(it.ins), { k: 1, af: 80 }));
    const l = plain(it.body) && lad(it), im = !pau && it.img && !l ? await imagen(it.img, IW(it), t === 'rec' ? W - 400 : W, 7200) : '', foto_ = im ? P(im, { jc: 'center' }) : '';
    if (t === 'exp') { if (l) o.push(await costado(it, l, W, trozos(it.body, /\n/), blL)); else o.push(foto_ + bl(it.body)); }
    if (t === 'img') o.push(foto_ + (plain(it.pie) ? P(R(it.pie, { z: Z - 1 }), { jc: 'center' }) : ''));
    if (t === 'rec') o.push(tabla([W], [celda((plain(it.bt) ? H3(it.bt) : '') + foto_ + (l ? await costado(it, l, W - 280, trozos(it.body, /\n/), blL) : bl(it.body)) + (it.tb ? tbl(it.tb, W - 300) + P('', { af: 0 }) : ''), W, { gris: it.est === 'clave' })]), hueco());
    if (t === 'tab') o.push(tbl(it.tb, W), hueco());
    if (t === 'txt') for (const p of it.parts) {
      const l = p.verse || p.cols == 1 ? !p.num && plain(p.body) && lad(p) : ''; if (!l) { await cuerpo(p); continue; }
      if (plain(p.title)) o.push(P(run(p.title, { b: 1, z: Z + 2 }), { k: 1 })); if (p.src?.trim()) o.push(P(run(p.src, { z: Z - 1 }), { k: 1 }));
      o.push(await costado(p, l, W, trozos(p.body, p.verse ? /\n\s*\n/ : /\n/), b => b.map(x => P(R(x), { af: p.verse ? 200 : 80 })).join('')));
    }
    if (t === 'esp') o.push(it.modo === 'cua' ? tabla([W], [{ alto: Math.min(30, Math.max(1, +it.n || 1)) * 400, c: celda('', W) }]) + hueco() : lins(it.n, W));
    if (t === 'pre') { let sk = ''; it.rows.forEach((r, j) => {
      if (pau) { const k = n > 1 ? K : 0; return o.push(tabla([...(k ? [K] : []), W - k], [(k ? kc(j + 1) : '') + celda((plain(r.q) ? P(R(r.q)) : '') + (plain(r.crit) ? P(R('<b>Respuesta esperada:</b> ' + r.crit)) : '') || P(''), W - k)])); };
      if (it.hab && r.sk && r.sk !== sk) o.push(P(run(r.sk, { b: 1, f: 'Lexend', z: Z - .5 }), { k: 1, be: 100 })); sk = r.sk;
      if (plain(r.q)) o.push(P((n > 1 ? run(j + 1 + '. ', { b: 1 }) : '') + R(r.q), { k: 1, ...(n > 1 ? { h: 380 } : {}) })); o.push(lins(r.esp, W), hueco());
    }); if (pau) o.push(hueco()); }
    if (t === 'alt') {
      if (pau) { o.push(P(run(it.parts.map((p, j) => `${j + 1}. ${p.ok == null ? '¿?' : LT[p.ok]}`).join('     '), { b: 1 }))); return; }
      const col = ev.easy ? 1 : +it.cols, w = col > 1 ? W / 2 : W, fl = []; let g = []; const fila = () => { if (g.length) fl.push(g.length < col ? celda(g[0], W, { span: 2 }) : g.map(x => celda(x, w)).join('')); g = []; };
      for (const [j, p] of it.parts.entries()) { const im = await imagen(p.img, IW(p), w - 300, 5000); g.push(P(run(j + 1 + '. ', { b: 1 }) + R(p.q), { h: 380 }) + (im ? P(im, { jc: 'center' }) : '') + p.a.map((x, k) => P(run(LT[k] + ') ') + R(x), { h: 760, af: 20 }).replace('w:hanging="760"', 'w:hanging="330"')).join('')); if (g.length >= col) fila(); }
      fila(); if (fl.length) o.push(tabla(col > 1 ? [w, w] : [W], fl), hueco());
    }
    if (t === 'vf') { const v = 1100, w = W - K - v; o.push(tabla([K, w, v], it.rows.map((r, j) => kc(j + 1) + celda(P(R(r.q)) + (pau ? r.ok === 'F' && plain(r.crit) ? P(R('<b>Corrección:</b> ' + r.crit)) : '' : +it.just ? lins(it.just, w - 300) : ''), w) + celda(P(run(pau ? r.ok || '¿?' : 'V      F', { b: 1 }), { jc: 'center' }), v))), hueco()); }
    if (t === 'com') { const c = caja(it); if (!pau && it.caja && c.length) o.push(tabla([W], [celda(P(run(c.join('        '), { b: 1 }), { jc: 'center', be: 40 }), W)]), hueco()); trozos(it.body, /\n/).forEach(x => o.push(P(R(hw(x)), { af: 80, l: pau ? 0 : 400 }))); }
    if (t === 'par') {
      if (pau) { o.push(P(R(it.rows.map(r => `${r.c}: <b>${LT[it.ord.indexOf(r.id)]}</b>`).join('     ')))); return; }
      const DD = [...it.rows, ...it.ext], A = 3100, C = W - A - 2 * K, g = { gris: 1 }; o.push(tabla([K, A, K, C], junta([celda('', K, g) + celda(P(run('Concepto', { b: 1 })), A, g) + celda('', K, g) + celda(P(run('Definición', { b: 1 })), C, g), ...it.ord.map((id, k) => (it.rows[k] ? celda('', K) + celda(P(R(it.rows[k].c)), A) : celda('', K + A, { span: 2 })) + kc(LT[k]) + celda(P(R(DD.find(x => x.id === id).d)), C))])), hueco());
    }
    if (t === 'sec') {
      if (pau) { o.push(P(R(it.rows.map((r, k) => `${LUG[k]}: <b>${it.ord.indexOf(r.id) + 1}</b>`).join('     ')))); return; }
      const w = Math.floor(W / n), ws = Array(n).fill(w); o.push(tabla([K, W - K], junta([...it.ord.map((id, k) => kc(k + 1) + celda(P(R(it.rows.find(r => r.id === id).t)), W - K)), '']).slice(0, -1)), P('', { af: 0, l: 120, k: 1 }), tabla(ws, [ws.map((_, k) => celda(P(run(LUG[k], { z: 9.5 }), { jc: 'center', k: 1 }), w, { gris: 1 })).join(''), { alto: 620, c: ws.map(() => celda('', w)).join('') }]), hueco());
    }
    if (t === 'aut') { const c = 1600, A = W - c * it.lv.length; o.push(tabla([A, ...it.lv.map(() => c)], junta([celda('', A, { gris: 1 }) + it.lv.map(x => celda(P(R(x, { b: 1 }), { jc: 'center' }), c, { gris: 1 })).join(''), ...it.rows.map(r => celda(P(R(r.q)), A) + it.lv.map(() => celda('', c)).join(''))])), hueco()); }
  };
  for (const u of unidades(ev)) {
    if (u.length < 2 || pau || ev.easy) { for (const i of u) await una(ev.items[i], i, W, o); continue; }
    const g = 240, a = Math.round((W - g) * (ev.items[u[0]].an || 50) / 100), ws = [a, W - g - a], c = []; for (const [k, i] of u.entries()) { const p = []; await una(ev.items[i], i, ws[k], p); c.push(celda(p.join('') + fin, ws[k])); }
    o.push(tabla([ws[0], g, ws[1]], [c[0] + celda('', g) + c[1]], { sin: 1, m0: 1 }), hueco(3));
  }
  return empaca();
}
