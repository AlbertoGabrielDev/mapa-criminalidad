import {TIPOS, LISTA, K, NOM, UNI, CORTES, NAC} from './delitos.js';

// ---- Ajustes ----
const FONDO = 'https://tiles.openfreemap.org/styles/dark';   // calles: OpenStreetMap vía OpenFreeMap, sin clave
const DIRECCIONES = 'https://photon.komoot.io/api/';          // buscador de direcciones, sin clave
const MIN_VARIACION = 30, MIN_TASA = 10;                      // con menos casos, el dato no es fiable
const ESCALA = ['#6b2f20', '#a3401f', '#dd4d22', '#ff8257', '#ffc9b5'];
const CAMBIO = ['#5fd0de', '#2c7a85', '#80716a', '#c84420', '#ff6a40'];
const SIN = '#3a322f';
const ESPANA = [[-18.4, 27.5], [4.5, 43.9]], PENINSULA = [[-9.5, 35.8], [4.5, 43.9]];

const $ = id => document.getElementById(id), movil = () => innerWidth <= 760;
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
const num = (x, d = 0) => x.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always'});
const pct = x => (x > 0 ? '+' : x < 0 ? '−' : '') + num(Math.abs(x), 1) + '\u00a0%';
const limpio = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const crea = (t, txt, cl) => { const e = document.createElement(t); if (txt != null) e.textContent = txt; if (cl) e.className = cl; return e; };

// ---- Cálculos ----
let datos = [], geo, porId, k = 'h', modo = 'tasa', sel = null, cortes = [], marca = null, direccion = null;
const raro = q => !UNI[q];
const suma = (d, y, q) => K[q].reduce((a, i) => a + d[y * 15 + i], 0);     // y: 0 = 2025, 1 = 2026
const tot = (m, y, q = k) => suma(m.d, y, q);
const tasa = (m, q = k) => m.pob && tot(m, 1, q) >= MIN_TASA ? tot(m, 1, q) / m.pob * UNI[q] : null;
const vari = (m, q = k) => tot(m, 0, q) >= MIN_VARIACION ? (tot(m, 1, q) / tot(m, 0, q) - 1) * 100 : null;
const val = m => modo === 'tasa' ? tasa(m) : modo === 'vari' ? vari(m) : tot(m, 1);
const clase = (v, c = cortes) => c.filter(x => v >= x).length;
const color = m => { const v = val(m); return v == null ? SIN : (modo === 'vari' ? CAMBIO : ESCALA)[clase(v)]; };
const por = () => ` por ${num(UNI[k])} habitantes`;
const dec = () => cortes[1] < 3 ? 2 : 1;
const txt = m => { const v = val(m); return v == null ? 'sin dato' : modo === 'vari' ? pct(v) : num(v, modo === 'num' ? 0 : dec()); };
function calculaCortes() {
  if (modo === 'vari') return [-20, -5, 5, 20];
  if (raro(k)) return [1, 3, 10, 30];
  if (modo === 'tasa' && CORTES[k]) return CORTES[k];
  const v = datos.map(val).filter(x => x != null).sort((a, b) => a - b);
  return [.2, .4, .6, .85].map(q => { const i = (v.length - 1) * q, f = Math.floor(i), x = +(v[f] + ((v[f + 1] ?? v[f]) - v[f]) * (i - f)).toPrecision(2); return modo === 'num' ? Math.max(1, Math.round(x)) : x; });
}
const orden = () => datos.filter(m => val(m) != null).sort((a, b) => val(b) - val(a));

// ---- Mapa ----
let mapa, listo = false;
async function estilo() {
  try {
    const r = await fetch(FONDO, {signal: AbortSignal.timeout(8000)}); if (!r.ok) throw r.status;
    const e = await r.json();
    for (const c of e.layers) {
      const tf = c.layout?.['text-field'];
      if (tf && JSON.stringify(tf).includes('name_en')) c.layout['text-field'] = ['coalesce', ['get', 'name:es'], ['get', 'name']];
      if (c.type === 'symbol' && c.paint?.['text-color']) { c.paint['text-color'] = c.id.startsWith('place') ? '#d9cec9' : '#9c908b'; c.paint['text-halo-color'] = '#120d0b'; c.paint['text-halo-width'] = 1.2; }
      if (c.id === 'highway_minor') c.paint['line-color'] = '#3a3330';        // el estilo original deja las calles casi invisibles
      if (c.id === 'highway_major_inner' || c.id === 'highway_motorway_inner') c.paint['line-color'] = '#4d433f';
    }
    return e;
  } catch (err) {
    console.warn('Sin fondo de calles:', err);
    $('aviso').dataset.fondo = 'No se ha podido cargar el fondo de calles. Los datos sí están completos. ';
    return {version: 8, sources: {}, layers: [{id: 'fondo', type: 'background', paint: {'background-color': '#120d0b'}}]};
  }
}
const margen = () => movil() ? {top: 120, bottom: innerHeight * .48, left: 16, right: 16} : {top: 80, bottom: 30, left: 355, right: 60};
const puntos = () => { const mx = Math.max(1, ...datos.map(m => tot(m, 1))); return {type: 'FeatureCollection', features: [...datos].sort((a, b) => tot(b, 1) - tot(a, 1)).map(m => ({type: 'Feature', geometry: {type: 'Point', coordinates: [m.x, m.y]}, properties: {id: m.id, c: color(m), r: 2.5 + 30 * Math.sqrt(tot(m, 1) / mx)}}))}; };
const colores = () => { const g = {}; for (const m of datos) (g[color(m)] ??= []).push(m.id); const e = Object.entries(g); return ['match', ['get', 'id'], ...e.flatMap(([c, ids]) => [ids, c]), SIN]; };
async function monta() {
  mapa = new maplibregl.Map({container: 'mapa', style: await estilo(), bounds: PENINSULA, fitBoundsOptions: {padding: margen()}, minZoom: 3, maxZoom: 17, dragRotate: false, pitchWithRotate: false, attributionControl: false});
  mapa.touchZoomRotate.disableRotation();
  mapa.addControl(new maplibregl.AttributionControl({compact: true, customAttribution: 'Datos: <a href="metodo.html">Ministerio del Interior, INE, IGN</a>'}), 'bottom-right');
  mapa.addControl(new maplibregl.NavigationControl({showCompass: false}), 'top-right');
  mapa.addControl(new maplibregl.GeolocateControl({fitBoundsOptions: {maxZoom: 12}}), 'top-right');
  mapa.on('load', () => {
    const antes = mapa.getStyle().layers.find(l => l.type === 'symbol')?.id;       // debajo de los nombres
    mapa.addSource('mun', {type: 'geojson', data: geo}); mapa.addSource('pun', {type: 'geojson', data: puntos()});
    mapa.addLayer({id: 'mun', type: 'fill', source: 'mun', paint: {'fill-color': colores(), 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 6, .15, 9, .6, 12, .38, 15, .22]}}, antes);
    mapa.addLayer({id: 'borde', type: 'line', source: 'mun', minzoom: 7, paint: {'line-color': '#f6efec', 'line-opacity': .35, 'line-width': 1}}, antes);
    mapa.addLayer({id: 'elegido', type: 'line', source: 'mun', filter: ['==', ['get', 'id'], ''], paint: {'line-color': '#fff', 'line-width': 3}}, antes);
    mapa.addLayer({id: 'pun', type: 'circle', source: 'pun', maxzoom: 9.5, paint: {'circle-color': ['get', 'c'], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, ['*', .6, ['get', 'r']], 8, ['*', 1.5, ['get', 'r']]], 'circle-opacity': ['interpolate', ['linear'], ['zoom'], 7.5, .9, 9.3, 0], 'circle-stroke-opacity': ['interpolate', ['linear'], ['zoom'], 7.5, 1, 9.3, 0], 'circle-stroke-color': '#120d0b', 'circle-stroke-width': 1}}, antes);
    listo = true; pinta();
  });
  mapa.on('click', e => {
    const c = mapa.getZoom() < 8.5 ? ['pun', 'mun'] : ['mun'], d = 14, caja = [[e.point.x - d, e.point.y - d], [e.point.x + d, e.point.y + d]];
    const f = mapa.queryRenderedFeatures(e.point, {layers: c})[0] ?? (c.length > 1 ? mapa.queryRenderedFeatures(caja, {layers: ['pun']})[0] : null);
    if (f) { quitaMarca(); elige(porId.get(f.properties.id)); }
  });
  for (const c of ['pun', 'mun']) { mapa.on('mouseenter', c, () => mapa.getCanvas().style.cursor = 'pointer'); mapa.on('mouseleave', c, () => mapa.getCanvas().style.cursor = ''); }
}
const vuela = (x, y, z) => mapa.flyTo({center: [x, y], zoom: z, animate: !quieto, padding: movil() ? {top: 110, bottom: innerHeight * .6, left: 0, right: 0} : {top: 70, bottom: 0, left: 340, right: 370}});
const quitaMarca = () => { marca?.remove(); marca = direccion = null; };

// ---- Paneles ----
function pinta() {
  if (raro(k)) modo = 'num';
  for (const x of ['tasa', 'vari', 'num']) { $(x).setAttribute('aria-pressed', modo === x); $(x).disabled = x !== 'num' && raro(k); }
  cortes = calculaCortes();
  const a = suma(NAC, 0, k), b = suma(NAC, 1, k), c = cortes, f = x => num(x, x % 1 ? (Math.round(x * 100) % 10 ? 2 : 1) : 0);
  $('nac').replaceChildren(crea('b', pct((b / a - 1) * 100) + ' '), `en España: ${num(b)} casos de enero a septiembre de 2026, frente a ${num(a)} en 2025.`);
  const t = modo === 'vari' ? ['baja más del 20 %', 'baja 5 a 20 %', 'casi igual', 'sube 5 a 20 %', 'sube más del 20 %']
    : [modo === 'num' && c[0] === 1 ? '0' : 'menos de ' + f(c[0]), ...[0, 1, 2].map(i => modo === 'num' ? (c[i + 1] - 1 > c[i] ? `${f(c[i])} a ${f(c[i + 1] - 1)}` : f(c[i])) : `${f(c[i])} a ${f(c[i + 1])}`), f(c[3]) + ' o más'];
  const filas = t.map((x, i) => [(modo === 'vari' ? CAMBIO : ESCALA)[i], x]); if (modo !== 'num') filas.push([SIN, 'pocos casos']);
  $('leg').replaceChildren(...filas.map(([co, x]) => { const d = crea('div'), i = crea('i'); i.style.background = co; d.append(i, x); return d; }));
  $('aviso').textContent = ($('aviso').dataset.fondo ?? '') + (modo === 'tasa' ? `Casos${por()}. ` : modo === 'vari' ? 'Cambio de 2026 respecto a 2025. ' : 'Número de casos. ') + (raro(k) ? 'Hay tan pocos que una tasa por municipio engañaría. ' : '') + 'El color es el de todo el municipio, no el de cada calle.';
  if (listo) { mapa.setPaintProperty('mun', 'fill-color', colores()); mapa.getSource('pun').setData(puntos()); mapa.setFilter('elegido', ['==', ['get', 'id'], sel?.id ?? '']); }
  if (!$('lista').hidden) lista();
  ficha();
  const u = new URLSearchParams({delito: k, ver: modo}); if (sel) u.set('municipio', sel.id); history.replaceState(null, '', '?' + u);
}
function lista() { $('lista').replaceChildren(...orden().slice(0, 100).map((m, i) => { const b = crea('button'); b.append(crea('span', i + 1), crea('span', m.n), crea('b', txt(m))); b.onclick = () => { quitaMarca(); elige(m, true); }; return b; })); }
function ficha() {
  const c = $('ficha'), m = sel; c.hidden = !m; if (!m) return;
  const x = crea('button', '×'); x.id = 'cerrar'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => { quitaMarca(); elige(null); };
  const o = orden(), i = o.indexOf(m) + 1, tb = crea('table'), h = tb.insertRow();
  for (const s of ['Ene-sep', '2025', '2026', 'Cambio']) h.append(crea('th', s));
  for (const [q, nm, , , , s] of LISTA) { if (s === 2) continue; const r = tb.insertRow(), v = vari(m, q); r.className = (s ? 'sub' : '') + (q === k ? ' act' : ''); for (const y of [nm, num(tot(m, 0, q)), num(tot(m, 1, q)), v == null ? '–' : pct(v)]) r.insertCell().textContent = y; }
  c.replaceChildren(x, crea('h2', m.n), crea('p', (m.p === m.n ? '' : m.p + ' · ') + (m.pob ? num(m.pob) + ' habitantes' : 'población no disponible'), 'mut'),
    ...(direccion ? [crea('p', `${direccion} está en ${m.n}. Las cifras son de todo el municipio: no hay datos públicos por calle.`, 'dir')] : []),
    crea('p', i ? `${NOM[k]}: ${txt(m)}${modo === 'tasa' ? por() : modo === 'num' ? (val(m) === 1 ? ' caso' : ' casos') : ''}. Puesto ${i} de ${o.length}, de mayor a menor.` : `${NOM[k]}: muy pocos casos para comparar.`),
    tb, crea('p', `Un guion indica menos de ${MIN_VARIACION} casos en 2025: con tan pocos, el porcentaje cambia mucho por azar.`, 'mut'));
}
function elige(m, ir) { sel = m; pinta(); $('ficha').scrollTop = 0; if (m && ir) vuela(m.x, m.y, (m.pob > 150000 ? 10 : 11) - (movil() ? .7 : 0)); }

// ---- Buscador ----
const dentro = (x, y) => { for (const f of geo.features) for (const p of f.geometry.coordinates) { let c = false; for (const r of p) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; if (c) return porId.get(f.properties.id); } return null; };
const opcion = (t, f) => { const l = crea('li'), b = crea('button', t); b.type = 'button'; b.onclick = f; l.append(b); return l; };
const cierra = () => { $('sug').hidden = true; $('q').blur(); };
const muestra = l => { $('sug').replaceChildren(...l); $('sug').hidden = !l.length; };
const locales = q => datos.filter(m => limpio(m.n).includes(q)).sort((a, b) => limpio(b.n).startsWith(q) - limpio(a.n).startsWith(q) || (b.pob ?? 0) - (a.pob ?? 0)).slice(0, 5);
const irA = m => { $('q').value = m.n; quitaMarca(); elige(m, true); cierra(); };
$('q').oninput = () => { const t = $('q').value.trim(), q = limpio(t); muestra(q.length < 2 ? [] : [...locales(q).map(m => opcion(m.n, () => irA(m))), opcion(`Buscar «${t}» como dirección`, () => calle(t))]); };
$('buscar').onsubmit = e => { e.preventDefault(); const t = $('q').value.trim(), q = limpio(t); if (!q) return; const m = datos.find(m => limpio(m.n).split('/').concat(limpio(m.n)).includes(q)); m ? irA(m) : calle(t); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') $('sug').hidden = true; });
document.addEventListener('click', e => { if (!$('buscar').contains(e.target)) $('sug').hidden = true; });
// Solo se consulta al confirmar, no en cada tecla, para no cargar un servicio gratuito y compartido.
async function calle(t) {
  muestra([crea('li', 'Buscando…', 'mut')]);
  try {
    const r = await fetch(DIRECCIONES + '?' + new URLSearchParams({q: t, limit: 6, bbox: ESPANA.flat().join()}), {signal: AbortSignal.timeout(10000)}); if (!r.ok) throw r.status;
    const l = (await r.json()).features.filter(f => f.properties.countrycode === 'ES');
    muestra(l.length ? l.map(f => { const p = f.properties, n = [p.name ?? [p.street, p.housenumber].filter(Boolean).join(' '), p.name && p.street, p.city ?? p.county, p.state].filter((x, i, a) => x && a.indexOf(x) === i).join(', '); return opcion(n, () => situa(n, ...f.geometry.coordinates)); }) : [crea('li', 'No se ha encontrado esa dirección en España.', 'mut')]);
  } catch (err) { console.warn(err); muestra([crea('li', 'El buscador de direcciones no responde. Prueba con el nombre del municipio.', 'mut')]); }
}
function situa(n, x, y) {
  quitaMarca(); marca = new maplibregl.Marker({color: '#ff4a1c'}).setLngLat([x, y]).addTo(mapa);
  const m = dentro(x, y); direccion = m && n.split(',')[0]; elige(m); vuela(x, y, 15); cierra();
  if (!m) $('aviso').textContent = 'Esa dirección está en un municipio sin datos: Interior solo detalla los de más de 20.000 habitantes.';
}

// ---- Arranque ----
$('delito').append(...TIPOS.map(([g, l]) => { const o = crea('optgroup'); o.label = g; o.append(...l.map(([q, n]) => new Option(n, q))); return o; }));
$('delito').onchange = e => { const era = raro(k); k = e.target.value; if (era && !raro(k)) modo = 'tasa'; pinta(); };
for (const x of ['tasa', 'vari', 'num']) $(x).onclick = () => { modo = x; pinta(); };
$('verlista').onclick = () => { const h = $('lista').hidden = !$('lista').hidden; $('verlista').textContent = h ? 'Ver la clasificación' : 'Ocultar la clasificación'; $('verlista').setAttribute('aria-expanded', !h); if (!h) lista(); };
try {
  [datos, geo] = await Promise.all(['datos/datos.json', 'datos/municipios.geojson'].map(f => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.json(); })));
  porId = new Map(datos.map(m => [m.id, m]));
  const u = new URLSearchParams(location.search); if (NOM[u.get('delito')]) k = u.get('delito'); if (['tasa', 'vari', 'num'].includes(u.get('ver'))) modo = u.get('ver'); $('delito').value = k; sel = porId.get(u.get('municipio')) ?? null;
  pinta(); await monta(); pinta(); if (sel) mapa.once('load', () => vuela(sel.x, sel.y, 11));
} catch (err) { console.error(err); $('aviso').textContent = 'No se ha podido cargar el mapa. Recarga la página.'; }
