import {TIPOS, LISTA, K, NOM, UNI, NAC} from './delitos.js';

// ---- Ajustes: los mismos mínimos que el mapa ----
const MIN_VARIACION = 30, MIN_TASA = 10, TOPE = 25;
const COMUNIDADES = [['Andalucía', '04 11 14 18 21 23 29 41'], ['Aragón', '22 44 50'], ['Asturias', '33'], ['Illes Balears', '07'], ['Canarias', '35 38'], ['Cantabria', '39'], ['Castilla y León', '05 09 24 34 37 40 42 47 49'], ['Castilla-La Mancha', '02 13 16 19 45'], ['Cataluña', '08 17 25 43'], ['Comunitat Valenciana', '03 12 46'], ['Extremadura', '06 10'], ['Galicia', '15 27 32 36'], ['Comunidad de Madrid', '28'], ['Región de Murcia', '30'], ['Navarra', '31'], ['País Vasco', '01 20 48'], ['La Rioja', '26'], ['Ceuta', '51'], ['Melilla', '52']];
const PARTES = ['h', 'v', 'f', 've', 'ho', 'te', 'le', 'se', 'sx', 'dr', 'ci', 're'];   // juntos suman el total de delitos

const $ = id => document.getElementById(id);
const crea = (t, txt, cl) => { const e = document.createElement(t); if (txt != null) e.textContent = txt; if (cl) e.className = cl; return e; };
const num = (x, d = 0) => x.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always'});
const pct = x => (x > 0 ? '+' : x < 0 ? '−' : '') + num(Math.abs(x), 1) + '\u00a0%';
const porNombre = (a, b) => a.n.localeCompare(b.n, 'es');

// ---- Cálculos ----
const tot = (m, y, q = f.q) => K[q].reduce((a, i) => a + m.d[y * 15 + i], 0);          // y: 0 = 2025, 1 = 2026
const tasa = (m, q = f.q) => UNI[q] && m.pob && tot(m, 1, q) >= MIN_TASA ? tot(m, 1, q) / m.pob * UNI[q] : null;
const vari = (m, q = f.q) => tot(m, 0, q) >= MIN_VARIACION ? (tot(m, 1, q) / tot(m, 0, q) - 1) * 100 : null;
const val = m => f.ver === 'tasa' ? tasa(m) : f.ver === 'vari' ? vari(m) : tot(m, 1);
const dec = x => x < 10 ? 2 : 1;
const txt = (v, ver = f.ver) => v == null ? 'pocos casos' : ver === 'vari' ? pct(v) : ver === 'num' ? num(v) : num(v, dec(v));
const por = q => `por ${num(UNI[q])} habitantes`;
const junta = (id, n, tipo, l, extra) => ({id, n, tipo, pob: l.reduce((a, m) => a + m.pob, 0), d: NAC.map((_, i) => l.reduce((a, m) => a + m.d[i], 0)), ...extra});

// ---- Datos y filtros ----
const f = {ca: '', prov: '', mun: '', q: 'h', ver: 'tasa', nivel: '', tam: 0, orden: 'val', sube: false};
let muns, provs, cas, espana;
const ambito = () => muns.find(m => m.id === f.mun) ?? provs.find(m => m.id === f.prov) ?? cas.find(m => m.id === f.ca) ?? espana;
const dentro = l => l.filter(m => (!f.ca || m.ca === f.ca) && (!f.prov || m.prov === f.prov));
const niveles = () => f.prov ? [['mun', 'Municipios']] : f.ca ? [...(dentro(provs).length > 1 ? [['prov', 'Provincias']] : []), ['mun', 'Municipios']] : [['ca', 'Comunidades'], ['prov', 'Provincias'], ['mun', 'Municipios']];
const filas = () => f.nivel === 'ca' ? cas : f.nivel === 'prov' ? dentro(provs) : dentro(muns).filter(m => !f.tam || !m.num && m.pob > f.tam);
function ponAmbito(tipo, id) {
  if (tipo === 'ca') Object.assign(f, {ca: id, prov: '', mun: ''});
  if (tipo === 'prov') { const p = provs.find(m => m.id === id); Object.assign(f, {prov: id, mun: '', ca: p?.ca ?? f.ca}); }
  if (tipo === 'mun') { const m = muns.find(m => m.id === id); Object.assign(f, {mun: id}, m && {prov: m.prov, ca: m.ca}); }
  if (tipo !== 'mun' || !niveles().some(([v]) => v === f.nivel)) f.nivel = niveles()[0][0];
  pinta();
}
const ponDelito = q => { const era = !UNI[f.q]; f.q = q; if (!UNI[q]) f.ver = 'num'; else if (era) f.ver = 'tasa'; pinta(); };
const opciones = (s, todas, l, v) => { s.replaceChildren(...(todas ? [new Option(todas, '')] : []), ...l.map(([a, b]) => new Option(b, a))); s.value = v; };

// ---- Piezas ----
function etiqueta(e, texto, ...lineas) {                          // al pasar el ratón o al llegar con el teclado
  const t = $('tip'), pon = (x, y) => { t.replaceChildren(crea('b', texto), ...lineas.map(l => crea('span', l))); t.hidden = false; t.style.left = Math.max(8, Math.min(x + 14, innerWidth - t.offsetWidth - 8)) + 'px'; t.style.top = Math.max(8, Math.min(y + 18, innerHeight - t.offsetHeight - 8)) + 'px'; };
  e.onpointermove = v => { if (v.pointerType === 'mouse') pon(v.clientX, v.clientY); };
  e.onfocus = () => { if (e.matches(':focus-visible')) { const r = e.getBoundingClientRect(); pon(r.left + r.width / 2, r.bottom - 14); } };
  e.onpointerleave = e.onblur = () => { t.hidden = true; };
}
function barra(nombre, v, max, {doble, texto, media, activa, pulsa, pistas}) {
  const b = crea('button', null, 'fila'), p = crea('span', null, doble ? 'pista doble' : 'pista'), i = crea('i'), parte = max ? Math.abs(v) / max : 0; b.type = 'button';
  if (doble) { i.className = v > 0 ? 'sube' : 'baja'; i.style.width = parte * 50 + '%'; if (!v) i.style.display = 'none'; const z = crea('div'); z.append(i); p.append(z, crea('b', texto)); }
  else { i.style.width = `calc(${parte} * (100% - 76px))`; if (!v) i.style.visibility = 'hidden'; p.append(i, crea('b', texto)); if (media != null) { const u = crea('u'); u.style.left = `calc(${media / max} * (100% - 76px))`; p.append(u); } }
  b.append(crea('span', nombre), p); b.setAttribute('aria-pressed', !!activa); b.onclick = () => { $('tip').hidden = true; pulsa(); }; etiqueta(b, nombre, ...pistas); return b;
}
const pistas = (m, q = f.q) => [`2026: ${num(tot(m, 1, q))} casos`, `2025: ${num(tot(m, 0, q))} casos`, `Cambio: ${txt(vari(m, q), 'vari')}`, ...(UNI[q] ? [`Tasa: ${txt(tasa(m, q), 'tasa')}${tasa(m, q) == null ? '' : ' ' + por(q)}`] : [])];

function kpis(a) {
  const v = vari(a), t = tasa(a), te = tasa(espana), c = tot(a, 1), dif = c - tot(a, 0), k = (r, b, s) => { const d = crea('div', null, 'kpi'); d.append(crea('span', r), crea('b', b), crea('span', s)); return d; };
  $('kpis').replaceChildren(
    k('Casos, ene-sep 2026', num(c), `${num(tot(a, 0))} en 2025`),
    k('Cambio respecto a 2025', v == null ? 'Pocos casos' : (v > 0 ? '▲ ' : v < 0 ? '▼ ' : '') + pct(v), dif ? `${num(Math.abs(dif))} ${Math.abs(dif) === 1 ? 'caso' : 'casos'} ${dif > 0 ? 'más' : 'menos'}` : 'los mismos casos'),
    k(UNI[f.q] ? `Casos ${por(f.q)}` : 'Tasa por habitante', t == null ? UNI[f.q] ? 'Pocos casos' : 'No se calcula' : txt(t, 'tasa'), !UNI[f.q] ? 'hay tan pocos que engañaría' : a === espana ? 'media de España' : `España: ${txt(te, 'tasa')}`),
    a === espana ? k('De todos los delitos', num(c / tot(a, 1, 'to') * 100, 1) + '\u00a0%', 'peso de este delito en España') : k('Del total de España', num(c / tot(espana, 1) * 100, c / tot(espana, 1) < .01 ? 2 : 1) + '\u00a0%', `con el ${num(a.pob / espana.pob * 100, a.pob / espana.pob < .01 ? 2 : 1)}\u00a0% de la población`));
}
function ranking() {
  const doble = f.ver === 'vari', que = {ca: 'Comunidades', prov: 'Provincias', mun: 'Municipios'}[f.nivel];
  const l = filas().filter(m => !m.num && val(m) != null).sort((a, b) => val(b) - val(a) || porNombre(a, b)), marcada = l.findIndex(m => m.id === f[f.nivel]);
  const ver = l.slice(0, TOPE); if (marcada >= TOPE) ver.push(l[marcada]);
  const media = f.ver === 'tasa' ? tasa(espana) : null, max = Math.max(media ?? 0, ...ver.map(m => Math.abs(val(m))));
  $('trank').textContent = `${que}: ${NOM[f.q].toLowerCase()}`;
  $('srank').textContent = !l.length ? '' : `${doble ? 'Cambio respecto a 2025' : f.ver === 'num' ? 'Número de casos en 2026' : 'Casos ' + por(f.q)}. ${l.length > TOPE ? `Los ${TOPE} valores más altos de ${num(l.length)}` : 'De mayor a menor'}.${media != null ? ` Línea discontinua: media de España, ${txt(media, 'tasa')}.` : ''}`;
  $('rank').replaceChildren(...(l.length ? ver.map((m, i) => barra(`${i < TOPE ? i + 1 : marcada + 1}. ${m.n}`, val(m), max, {doble, media, texto: txt(val(m)), activa: m.id === f[f.nivel], pulsa: () => ponAmbito(f.nivel, m.id === f[f.nivel] ? '' : m.id), pistas: pistas(m)})) : [crea('p', 'Ningún territorio tiene casos suficientes con estos filtros.', 'mut')]));
}
function delitos(a) {
  const l = PARTES.map(q => [q, tot(a, 1, q)]).sort((x, y) => y[1] - x[1]), max = l[0][1];
  $('tipos').replaceChildren(...l.map(([q, v]) => barra(NOM[q], v, max, {texto: num(v), activa: q === f.q, pulsa: () => ponDelito(q), pistas: pistas(a, q)})));
  const c = PARTES.map(q => [q, vari(a, q)]), si = c.filter(x => x[1] != null).sort((x, y) => y[1] - x[1]), no = c.filter(x => x[1] == null), m = Math.max(0, ...si.map(x => Math.abs(x[1])));
  $('cambio').replaceChildren(...si.map(([q, v]) => barra(NOM[q], v, m, {doble: true, texto: pct(v), activa: q === f.q, pulsa: () => ponDelito(q), pistas: pistas(a, q)})));
  $('pocos').textContent = no.length ? `Con menos de ${MIN_VARIACION} casos en 2025, no se calcula: ${no.map(x => NOM[x[0]].toLowerCase()).join(', ')}.` : '';
}
const COLUMNAS = () => [['n', 'Territorio', m => m.n], ['pob', 'Habitantes', m => m.pob], ['a', '2025', m => tot(m, 0)], ['b', '2026', m => tot(m, 1)], ['vari', 'Cambio', m => vari(m)], ...(UNI[f.q] ? [['tasa', 'Tasa', m => tasa(m)]] : [])];
function ordenadas() {
  const c = COLUMNAS(), k = f.orden === 'val' ? {tasa: 'tasa', vari: 'vari', num: 'b'}[f.ver] : f.orden, g = (c.find(x => x[0] === k) ?? c[3])[2], s = f.sube ? 1 : -1;
  return {k, l: [...filas()].sort((x, y) => { const a = g(x), b = g(y); return a == null || b == null ? (a == null) - (b == null) || porNombre(x, y) : (typeof a === 'string' ? a.localeCompare(b, 'es') : a - b) * s || porNombre(x, y); })};
}
function tablas(a) {
  const {k, l} = ordenadas(), t = $('tabla'), cab = crea('thead'), h = cab.insertRow(), cu = crea('tbody');
  for (const [c, n] of COLUMNAS()) { const th = crea('th'), b = crea('button', n + (c === k ? f.sube ? ' ↑' : ' ↓' : '')); th.scope = 'col'; b.type = 'button'; if (c === k) th.setAttribute('aria-sort', f.sube ? 'ascending' : 'descending'); b.onclick = () => { f.sube = c === k ? !f.sube : c === 'n'; f.orden = c; tablas(ambito()); [...$('tabla').querySelectorAll('th button')].find(x => x.textContent.startsWith(n))?.focus(); }; th.append(b); h.append(th); }
  for (const m of l) {
    const r = cu.insertRow(), b = crea('button', m.n + (m.num ? ` (${num(m.num)} municipios pequeños)` : '')); b.type = 'button'; b.onclick = () => { ponAmbito(f.nivel, m.id); scrollTo({top: 0}); }; r.insertCell().append(b); if (m.id === f[f.nivel]) r.className = 'act';
    for (const x of [num(m.pob), num(tot(m, 0)), num(tot(m, 1)), vari(m) == null ? '–' : pct(vari(m)), ...(UNI[f.q] ? [tasa(m) == null ? '–' : txt(tasa(m), 'tasa')] : [])]) r.insertCell().textContent = x;
  }
  t.replaceChildren(cab, cu); $('ttabla').textContent = `${{ca: 'Comunidades', prov: 'Provincias', mun: 'Municipios'}[f.nivel]}: ${NOM[f.q].toLowerCase()}${UNI[f.q] ? `, tasa ${por(f.q)}` : ''}`;
  const d = crea('thead'), e = d.insertRow(), g = crea('tbody'); for (const s of ['Delito', '2025', '2026', 'Cambio', 'Tasa']) { const th = crea('th', s); th.scope = 'col'; e.append(th); }
  for (const [q, n, , , , s] of LISTA) { const r = g.insertRow(), b = crea('button', n); b.type = 'button'; b.onclick = () => ponDelito(q); r.className = (s === 1 ? 'sub' : '') + (q === f.q ? ' act' : ''); r.insertCell().append(b); for (const x of [num(tot(a, 0, q)), num(tot(a, 1, q)), vari(a, q) == null ? '–' : pct(vari(a, q)), tasa(a, q) == null ? '–' : `${txt(tasa(a, q), 'tasa')} por ${num(UNI[q])}`]) r.insertCell().textContent = x; }
  $('detalle').replaceChildren(d, g); $('tdet').textContent = `Todos los delitos: ${a.n}`;
}
function pinta() {
  const a = ambito();
  opciones($('ca'), 'Toda España', cas.map(m => [m.id, m.n]), f.ca);
  opciones($('prov'), 'Todas', provs.filter(m => !f.ca || m.ca === f.ca).map(m => [m.id, m.n]), f.prov);
  opciones($('mun'), 'Todos', dentro(muns).map(m => [m.id, m.num ? `${m.n} (${num(m.num)} pequeños)` : m.n]), f.mun);
  opciones($('nivel'), null, niveles(), f.nivel);
  $('delito').value = f.q; $('ver').value = f.ver; $('tam').value = f.tam; $('tam').disabled = f.nivel !== 'mun';
  for (const o of $('ver').options) o.disabled = o.value !== 'num' && !UNI[f.q];
  $('ambito').textContent = `${a.n}: ${NOM[f.q].toLowerCase()}`;
  $('nota').textContent = `${num(a.pob)} habitantes. ` + (a.num ? `Cifras de ${num(a.num)} municipios pequeños juntos: Interior no los detalla uno a uno.` : a === espana ? 'El total incluye hechos ocurridos en el extranjero.' : 'Enero a septiembre de 2026 frente al mismo periodo de 2025.');
  kpis(a); ranking(); delitos(a); tablas(a);
  const u = new URLSearchParams({delito: f.q, ver: f.ver}); if (f.mun) u.set('municipio', f.mun); $('vermapa').href = 'index.html?' + u;
  if (f.ca && !f.mun) u.set('comunidad', f.ca); if (f.prov && !f.mun) u.set('provincia', f.prov); u.set('comparar', f.nivel); if (f.tam) u.set('tam', f.tam); history.replaceState(null, '', '?' + u);
}
function csv() {
  const {l} = ordenadas(), c = COLUMNAS(), n = x => x == null ? '' : typeof x === 'number' ? String(+x.toFixed(4)).replace('.', ',') : `"${x.replaceAll('"', '""')}"`;
  const cab = c.map(x => x[0] === 'tasa' ? `"Tasa ${por(f.q).replaceAll('.', '')}"` : x[0] === 'vari' ? '"Cambio %"' : `"${x[1]}"`), a = crea('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + [cab, ...l.map(m => c.map(x => n(x[2](m))))].map(r => r.join(';')).join('\r\n') + '\r\n'], {type: 'text/csv;charset=utf-8'}));
  a.download = `${NOM[f.q]} ${ambito().n}`.toLowerCase().replace(/[^\p{L}\d]+/gu, '-') + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---- Arranque ----
try {
  const [datos, restos] = await Promise.all(['datos/datos.json', 'datos/provincias.json'].map(x => fetch(x).then(r => { if (!r.ok) throw new Error(x); return r.json(); })));
  const deCa = {}; COMUNIDADES.forEach(([, l], i) => l.split(' ').forEach(p => deCa[p] = 'c' + i));
  muns = [...datos, ...restos].map(m => { const prov = m.id.startsWith('R') ? m.id.slice(1) : m.id.slice(0, 2); return {...m, tipo: 'mun', prov, ca: deCa[prov]}; }).sort((a, b) => !!a.num - !!b.num || porNombre(a, b));
  provs = Object.keys(deCa).map(p => { const l = muns.filter(m => m.prov === p); return junta(p, l[0].p, 'prov', l, {prov: p, ca: deCa[p]}); }).sort(porNombre);
  cas = COMUNIDADES.map(([n], i) => junta('c' + i, n, 'ca', provs.filter(p => p.ca === 'c' + i), {ca: 'c' + i})).sort(porNombre);
  espana = {id: '', n: 'España', pob: cas.reduce((a, m) => a + m.pob, 0), d: NAC};
  $('delito').append(...TIPOS.map(([g, l]) => { const o = crea('optgroup'); o.label = g; o.append(...l.map(([q, n]) => new Option(n, q))); return o; }));
  for (const t of ['ca', 'prov', 'mun']) $(t).onchange = e => ponAmbito(t, e.target.value);
  $('delito').onchange = e => ponDelito(e.target.value);
  $('ver').onchange = e => { f.ver = e.target.value; f.orden = 'val'; f.sube = false; pinta(); };
  $('nivel').onchange = e => { f.nivel = e.target.value; pinta(); };
  $('tam').onchange = e => { f.tam = +e.target.value; pinta(); };
  $('filtros').onsubmit = e => e.preventDefault();
  $('quitar').onclick = () => { Object.assign(f, {q: 'h', ver: 'tasa', tam: 0, orden: 'val', sube: false}); ponAmbito('ca', ''); };
  $('csv').onclick = csv;
  const u = new URLSearchParams(location.search), g = u.get('comparar');
  if (NOM[u.get('delito')]) f.q = u.get('delito'); if (['tasa', 'vari', 'num'].includes(u.get('ver'))) f.ver = u.get('ver'); if (!UNI[f.q]) f.ver = 'num';
  if (['50000', '100000', '250000'].includes(u.get('tam'))) f.tam = +u.get('tam');
  const [t, id] = [['mun', u.get('municipio'), muns], ['prov', u.get('provincia'), provs], ['ca', u.get('comunidad'), cas]].find(([, i, l]) => l.some(m => m.id === i)) ?? ['ca', ''];
  f.nivel = ''; ponAmbito(t, id); if (niveles().some(([v]) => v === g) && g !== f.nivel) { f.nivel = g; pinta(); }
} catch (err) { console.error(err); $('ambito').textContent = 'No se han podido cargar los datos. Recarga la página.'; }
