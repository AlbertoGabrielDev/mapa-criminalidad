import {TIPOS, LISTA, K, NOM, UNI, CORTES, NAC} from './delitos.js';

// ---- Ajustes ----
const FONDO = 'https://tiles.openfreemap.org/styles/dark';   // calles: OpenStreetMap vía OpenFreeMap, sin clave
const DIRECCIONES = 'https://photon.komoot.io/api/';          // buscador de direcciones, sin clave
const MIN_VARIACION = 30, MIN_TASA = 10;                      // con menos casos, el dato no es fiable
const PALETAS = {                                             // [de menos a más, de bajada a subida]
  normal: [['#2fa36b', '#a3c644', '#f7cf46', '#f28a35', '#e0393e'], ['#1f9d67', '#8fcf7a', '#e8dfb0', '#f2924a', '#e0393e']],
  daltonicos: [['#3b4cc0', '#3f8fc4', '#7fcdbb', '#f2e36b', '#fffbd6'], ['#2f6fd0', '#8fbbe8', '#e6e6e6', '#f5b15c', '#d9660a']],
};
const guarda = (c, v) => { try { return v === undefined ? localStorage.getItem(c) : localStorage.setItem(c, v); } catch { return null; } };
let paleta = guarda('paleta') === 'daltonicos' ? 'daltonicos' : 'normal', [ESCALA, CAMBIO] = PALETAS[paleta];
const SIN = '#3d4456';
const ESPANA = [[-18.4, 27.5], [4.5, 43.9]], PENINSULA = [[-9.5, 35.8], [4.5, 43.9]];

const $ = id => document.getElementById(id), movil = () => innerWidth <= 760;
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
const num = (x, d = 0) => x.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always'});
const pct = x => (x > 0 ? '+' : x < 0 ? '−' : '') + num(Math.abs(x), 1) + '\u00a0%';
const limpio = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const crea = (t, txt, cl) => { const e = document.createElement(t); if (txt != null) e.textContent = txt; if (cl) e.className = cl; return e; };

// ---- Cálculos ----
let datos = [], restos = [], geo, muni, porId, pueblo = null, k = 'h', modo = 'tasa', sel = null, cortes = [], marca = null, direccion = null;
const raro = q => !UNI[q];
const suma = (d, y, q) => K[q].reduce((a, i) => a + d[y * 15 + i], 0);     // y: 0 = 2025, 1 = 2026
const tot = (m, y, q = k) => suma(m.d, y, q);
const tasa = (m, q = k) => m.pob && tot(m, 1, q) >= MIN_TASA ? tot(m, 1, q) / m.pob * UNI[q] : null;
const vari = (m, q = k) => tot(m, 0, q) >= MIN_VARIACION ? (tot(m, 1, q) / tot(m, 0, q) - 1) * 100 : null;
const val = m => modo === 'tasa' ? tasa(m) : modo === 'vari' ? vari(m) : tot(m, 1);
const clase = (v, c = cortes) => c.filter(x => v >= x).length;
const color = m => { const v = m.num && modo === 'num' ? null : val(m);   // el resto de una provincia suma muchos municipios: su número de casos no es comparable
  return v == null ? SIN : (modo === 'vari' ? CAMBIO : ESCALA)[clase(v)]; };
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
const dice = m => (m.num ? `· media de los ${num(m.num)} municipios pequeños de ${m.p}: ` : '') + (val(m) == null ? 'muy pocos casos para comparar' : modo === 'num' ? `${txt(m)} ${val(m) === 1 ? 'caso' : 'casos'}${m.num ? ' en total' : ''}` : modo === 'vari' ? `${txt(m)} respecto a 2025` : `${txt(m)} casos${por()}`);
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
      if (c.type === 'symbol' && c.paint?.['text-color']) { c.paint['text-color'] = c.id.startsWith('place') ? '#ffffff' : '#c3cad8'; c.paint['text-halo-color'] = '#0b0f16'; c.paint['text-halo-width'] = 1.6; }
      if (c.id === 'background') c.paint['background-color'] = '#10141d';
      if (c.id === 'water') c.paint['fill-color'] = '#16233b';
      if (c.id === 'highway_minor') c.paint['line-color'] = '#39404f';        // el estilo original deja las calles casi invisibles
      if (c.id === 'highway_major_inner' || c.id === 'highway_motorway_inner') c.paint['line-color'] = '#4f586b';
    }
    return e;
  } catch (err) {
    console.warn('Sin fondo de calles:', err);
    $('aviso').dataset.fondo = 'No se ha podido cargar el fondo de calles. Los datos sí están completos. ';
    return {version: 8, sources: {}, layers: [{id: 'fondo', type: 'background', paint: {'background-color': '#16233b'}}]};
  }
}
const margen = () => movil() ? {top: 120, bottom: innerHeight * .48, left: 16, right: 16} : {top: 80, bottom: 30, left: 355, right: 60};
const puntos = () => { const mx = Math.max(1, ...datos.map(m => tot(m, 1))); return {type: 'FeatureCollection', features: [...datos].sort((a, b) => tot(b, 1) - tot(a, 1)).map(m => ({type: 'Feature', geometry: {type: 'Point', coordinates: [m.x, m.y]}, properties: {id: m.id, c: color(m), r: 2.5 + 30 * Math.sqrt(tot(m, 1) / mx)}}))}; };
const colores = () => { const g = {}; for (const m of [...datos, ...restos]) (g[color(m)] ??= []).push(m.id); const e = Object.entries(g); return ['match', ['get', 'k'], ...e.flatMap(([c, ids]) => [ids, c]), SIN]; };
function rayas() {                                             // trama de los municipios sin dato propio
  const n = 16, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d');
  x.strokeStyle = '#0b0f16'; x.lineWidth = 2; for (const d of [-n, 0, n]) { x.beginPath(); x.moveTo(d - 2, n + 2); x.lineTo(d + n + 2, -2); x.stroke(); }
  return x.getImageData(0, 0, n, n);
}
function descomprime(t) {                                      // TopoJSON a GeoJSON
  const {scale: [a, b], translate: [c, d]} = t.transform;
  const arcos = t.arcs.map(l => { let x = 0, y = 0; return l.map(p => [(x += p[0]) * a + c, (y += p[1]) * b + d]); });
  const anillo = r => r.flatMap((i, j) => { const s = i < 0 ? [...arcos[~i]].reverse() : arcos[i]; return j ? s.slice(1) : s; });
  const lin = [[], [], [], []]; arcos.forEach((l, i) => lin[t.n[i]].push(l));
  return {type: 'FeatureCollection', features: t.g.map(([id, n, p, g]) => { const r = porId.has(id) ? 0 : 1; return {type: 'Feature', properties: {id, n, r, k: r ? 'R' + p : id}, geometry: {type: 'MultiPolygon', coordinates: g.map(q => q.map(anillo))}}; }),
    lineas: {type: 'FeatureCollection', features: lin.map((l, n) => ({type: 'Feature', properties: {n}, geometry: {type: 'MultiLineString', coordinates: l}}))}};
}
const contorno = id => ({type: 'FeatureCollection', features: geo.features.filter(f => f.properties.id === id)});   // un solo municipio: resaltar no obliga a rehacer todos
async function monta() {
  mapa = new maplibregl.Map({container: 'mapa', style: await estilo(), bounds: PENINSULA, fitBoundsOptions: {padding: margen()}, minZoom: 3, maxZoom: 17, dragRotate: false, pitchWithRotate: false, attributionControl: false});
  mapa.touchZoomRotate.disableRotation();
  mapa.addControl(new maplibregl.AttributionControl({compact: true, customAttribution: 'Datos: <a href="metodo.html">Ministerio del Interior, INE, IGN</a>'}), 'bottom-right');
  mapa.addControl(new maplibregl.NavigationControl({showCompass: false}), 'top-right');
  mapa.addControl(new maplibregl.GeolocateControl({fitBoundsOptions: {maxZoom: 12}}), 'top-right');
  mapa.on('load', () => {
    const capas = mapa.getStyle().layers, antes = capas[capas.findLastIndex(l => l.type !== 'symbol') + 1]?.id;       // encima de las calles y debajo de los nombres
    const z = (...p) => ['interpolate', ['linear'], ['zoom'], ...p], nivel = (...n) => ['in', ['get', 'n'], ['literal', n]];
    mapa.addImage('rayas', rayas(), {pixelRatio: 2});
    mapa.addSource('mun', {type: 'geojson', data: geo, tolerance: .1}); mapa.addSource('lin', {type: 'geojson', data: geo.lineas}); for (const s of ['sobre', 'elegido']) mapa.addSource(s, {type: 'geojson', data: contorno('')}); mapa.addSource('pun', {type: 'geojson', data: puntos()});
    mapa.addLayer({id: 'mun', type: 'fill', source: 'mun', paint: {'fill-color': colores(), 'fill-antialias': false, 'fill-opacity': z(8, .85, 12, .5, 15, .28)}}, antes);
    mapa.addLayer({id: 'rayas', type: 'fill', source: 'mun', filter: ['==', ['get', 'r'], 1], paint: {'fill-pattern': 'rayas', 'fill-opacity': z(5, .16, 9, .28, 13, .15)}}, antes);
    mapa.addLayer({id: 'lmun', type: 'line', source: 'lin', filter: nivel(0, 3), paint: {'line-color': '#f4ffe9', 'line-opacity': z(5, .28, 8, .5), 'line-width': z(5, .4, 8, .8, 12, 1.4)}}, antes);
    mapa.addLayer({id: 'lpro', type: 'line', source: 'lin', filter: nivel(1), paint: {'line-color': '#fff', 'line-opacity': .6, 'line-width': z(5, .7, 9, 1.6)}}, antes);
    mapa.addLayer({id: 'lcom', type: 'line', source: 'lin', filter: nivel(2), paint: {'line-color': '#fff', 'line-opacity': .95, 'line-width': z(5, 1.5, 9, 2.8)}}, antes);
    mapa.addLayer({id: 'sobre', type: 'line', source: 'sobre', paint: {'line-color': '#fff', 'line-width': 2}}, antes);
    mapa.addLayer({id: 'elegido', type: 'line', source: 'elegido', paint: {'line-color': '#fff', 'line-width': 3.5}}, antes);
    mapa.addLayer({id: 'pun', type: 'circle', source: 'pun', maxzoom: 9.5, paint: {'circle-color': ['get', 'c'], 'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, ['*', .6, ['get', 'r']], 8, ['*', 1.5, ['get', 'r']]], 'circle-opacity': z(7.5, .9, 9.3, 0), 'circle-stroke-opacity': z(7.5, 1, 9.3, 0), 'circle-stroke-color': '#0b0f16', 'circle-stroke-width': 1}}, antes);
    listo = true; pinta();
  });
  const bajo = p => { const d = 6, caja = [[p.x - d, p.y - d], [p.x + d, p.y + d]]; return (mapa.getZoom() < 8.5 ? mapa.queryRenderedFeatures(caja, {layers: ['pun']})[0] : null) ?? mapa.queryRenderedFeatures(p, {layers: ['mun']})[0]; };
  mapa.on('click', e => { if (!listo) return; const f = bajo(e.point); if (f) { quitaMarca(); eligeCodigo(f.properties.id); } });
  if (matchMedia('(hover:hover)').matches) {
    let ant = null;
    const fuera = () => { if (ant) mapa.getSource('sobre').setData(contorno('')); ant = null; $('tip').hidden = true; mapa.getCanvas().style.cursor = ''; };
    mapa.on('mousemove', e => {
      if (!listo) return;
      const f = bajo(e.point), id = f?.properties.id; if (!id) return fuera();
      if (id !== ant) { fuera(); ant = id; mapa.getSource('sobre').setData(contorno(id)); mapa.getCanvas().style.cursor = 'pointer'; const u = muni.get(id), m = porId.get(u.k); $('tip').replaceChildren(crea('b', u.n), ' ' + dice(m)); }
      const c = $('tip'); c.hidden = false; c.style.left = Math.max(8, Math.min(e.point.x + 14, innerWidth - c.offsetWidth - 8)) + 'px'; c.style.top = Math.min(e.point.y + 18, innerHeight - c.offsetHeight - 8) + 'px';
    });
    mapa.on('mouseout', fuera); mapa.on('movestart', fuera);
  }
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
  const filas = t.map((x, i) => [(modo === 'vari' ? CAMBIO : ESCALA)[i], x]); filas.push([SIN, modo === 'num' ? 'sin dato propio' : 'pocos casos']);
  $('leg').replaceChildren(...filas.map(([co, x]) => { const d = crea('div'), i = crea('i'); i.style.background = co; d.append(i, x); return d; }));
  if (modo !== 'num') { const d = crea('div', null, 'ancho'), i = crea('i', null, 'rayas'); d.append(i, 'con rayas: media de los municipios pequeños de su provincia'); $('leg').append(d); }
  $('aviso').textContent = ($('aviso').dataset.fondo ?? '') + (modo === 'tasa' ? `Casos${por()}. ` : modo === 'vari' ? 'Cambio de 2026 respecto a 2025. ' : 'Número de casos. ') + (raro(k) ? 'Hay tan pocos que una tasa por municipio engañaría. ' : '') + 'El color no distingue entre calles.';
  if (listo) { mapa.setPaintProperty('mun', 'fill-color', colores()); mapa.getSource('pun').setData(puntos()); mapa.getSource('elegido').setData(contorno(pueblo?.id ?? sel?.id ?? '')); mapa.setLayoutProperty('pun', 'visibility', modo === 'num' ? 'visible' : 'none'); mapa.setLayoutProperty('rayas', 'visibility', modo === 'num' ? 'none' : 'visible'); }
  if (!$('lista').hidden) lista();
  ficha();
  const u = new URLSearchParams({delito: k, ver: modo}); if (sel) u.set('municipio', sel.id); history.replaceState(null, '', '?' + u); $('dash').href = 'dashboard.html?' + u;
}
function lista() { $('lista').replaceChildren(...orden().slice(0, 100).map((m, i) => { const b = crea('button'); b.append(crea('span', i + 1), crea('span', m.n), crea('b', txt(m))); b.onclick = () => { quitaMarca(); elige(m, true); }; return b; })); }
function ficha() {
  const c = $('ficha'), m = sel; c.hidden = !m; if (!m) return;
  const x = crea('button', '×'); x.id = 'cerrar'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => { quitaMarca(); elige(null); };
  const o = orden(), i = o.indexOf(m) + 1, tb = crea('table'), h = tb.insertRow();
  for (const s of ['Ene-sep', '2025', '2026', 'Cambio']) h.append(crea('th', s));
  for (const [q, nm, , , , s] of LISTA) { if (s === 2) continue; const r = tb.insertRow(), v = vari(m, q); r.className = (s ? 'sub' : '') + (q === k ? ' act' : ''); for (const y of [nm, num(tot(m, 0, q)), num(tot(m, 1, q)), v == null ? '–' : pct(v)]) r.insertCell().textContent = y; }
  c.replaceChildren(x, crea('h2', pueblo?.n ?? m.n), crea('p', (m.num ? m.n + ' · ' : m.p === m.n ? '' : m.p + ' · ') + (m.pob ? num(m.pob) + ' habitantes' : 'población no disponible'), 'mut'),
    ...(m.num ? [crea('p', `Interior no publica cifras ${pueblo ? 'de ' + pueblo.n : 'de cada municipio pequeño'}. Estas son las de los ${num(m.num)} municipios de ${m.p} sin dato propio, todos juntos.`, 'dir')] : []),
    ...(direccion && !m.num ? [crea('p', `${direccion} está en ${m.n}. Las cifras son de todo el municipio: no hay datos públicos por calle.`, 'dir')] : []),
    crea('p', m.num ? `${NOM[k]}: ${dice(m).split(': ').pop()}.` : i ? `${NOM[k]}: ${txt(m)}${modo === 'tasa' ? por() : modo === 'num' ? (val(m) === 1 ? ' caso' : ' casos') : ''}. Puesto ${i} de ${o.length}, de mayor a menor.` : `${NOM[k]}: muy pocos casos para comparar.`),
    tb, crea('p', `Un guion indica menos de ${MIN_VARIACION} casos en 2025: con tan pocos, el porcentaje cambia mucho por azar.`, 'mut'));
}
const eligeCodigo = (id, ir) => { const u = muni.get(id), m = porId.get(u.k); elige(m, ir && !m.num, m.num ? u : null); if (ir && m.num) { const c = centro(id); vuela(...c, 11 - (movil() ? .7 : 0)); } };
const centro = id => { const p = geo.features.find(f => f.properties.id === id).geometry.coordinates.map(q => q[0]).sort((a, b) => b.length - a.length)[0], m = i => { const v = p.map(c => c[i]); return (Math.min(...v) + Math.max(...v)) / 2; }; return [m(0), m(1)]; };
function elige(m, ir, u = null) { sel = m; pueblo = u; pinta(); $('ficha').scrollTop = 0; if (m && ir) vuela(m.x, m.y, (m.pob > 150000 ? 10 : 11) - (movil() ? .7 : 0)); }

// ---- Buscador ----
const dentro = (x, y) => { for (const f of geo.features) for (const p of f.geometry.coordinates) { let c = false; for (const r of p) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; if (c) return f.properties; } return null; };
const opcion = (t, f) => { const l = crea('li'), b = crea('button', t); b.type = 'button'; b.onclick = f; l.append(b); return l; };
const cierra = () => { $('sug').hidden = true; $('q').blur(); };
const muestra = l => { $('sug').replaceChildren(...l); $('sug').hidden = !l.length; };
const igual = (u, q) => limpio(u.n).split('/').concat(limpio(u.n)).includes(q), hab = u => u.r ? 0 : porId.get(u.k).pob ?? 0;
const locales = q => [...muni.values()].filter(u => limpio(u.n).includes(q)).sort((a, b) => igual(b, q) - igual(a, q) || limpio(b.n).startsWith(q) - limpio(a.n).startsWith(q) || hab(b) - hab(a) || a.n.localeCompare(b.n, 'es')).slice(0, 6);
const rotulo = u => { const p = porId.get(u.k).p; return p === u.n ? u.n : `${u.n} (${p})`; };
const irA = u => { $('q').value = u.n; quitaMarca(); eligeCodigo(u.id, true); cierra(); };
$('q').oninput = () => { const t = $('q').value.trim(), q = limpio(t); muestra(q.length < 2 ? [] : [...locales(q).map(u => opcion(rotulo(u), () => irA(u))), opcion(`Buscar «${t}» como dirección`, () => calle(t))]); };
$('buscar').onsubmit = e => { e.preventDefault(); const t = $('q').value.trim(), q = limpio(t); if (!q) return; const u = locales(q).find(u => igual(u, q)); u ? irA(u) : calle(t); };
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
  const u = dentro(x, y); direccion = u && n.split(',')[0]; u ? eligeCodigo(u.id) : elige(null); vuela(x, y, 15); cierra();
  if (!u) $('aviso').textContent = 'Esa dirección queda fuera de los límites municipales del mapa.';
}

// ---- Arranque ----
$('delito').append(...TIPOS.map(([g, l]) => { const o = crea('optgroup'); o.label = g; o.append(...l.map(([q, n]) => new Option(n, q))); return o; }));
$('delito').onchange = e => { const era = raro(k); k = e.target.value; if (era && !raro(k)) modo = 'tasa'; pinta(); };
for (const x of ['tasa', 'vari', 'num']) $(x).onclick = () => { modo = x; pinta(); };
const rotulaPaleta = () => { $('paleta').textContent = paleta === 'normal' ? 'Colores para daltónicos' : 'Colores normales'; };
$('paleta').onclick = () => { paleta = paleta === 'normal' ? 'daltonicos' : 'normal'; [ESCALA, CAMBIO] = PALETAS[paleta]; guarda('paleta', paleta); rotulaPaleta(); pinta(); };
rotulaPaleta();
$('verlista').onclick = () => { const h = $('lista').hidden = !$('lista').hidden; $('verlista').textContent = h ? 'Ver la clasificación' : 'Ocultar la clasificación'; $('verlista').setAttribute('aria-expanded', !h); if (!h) lista(); };
try {
  let topo; [datos, restos, topo] = await Promise.all(['datos/datos.json', 'datos/provincias.json', 'datos/municipios.json'].map(f => fetch(f).then(r => { if (!r.ok) throw new Error(f); return r.json(); })));
  porId = new Map([...datos, ...restos].map(m => [m.id, m])); geo = descomprime(topo); muni = new Map(geo.features.map(f => [f.properties.id, f.properties]));
  const u = new URLSearchParams(location.search); if (NOM[u.get('delito')]) k = u.get('delito'); if (['tasa', 'vari', 'num'].includes(u.get('ver'))) modo = u.get('ver'); $('delito').value = k; sel = porId.get(u.get('municipio')) ?? null;
  pinta(); await monta(); pinta(); if (sel?.x) mapa.once('load', () => vuela(sel.x, sel.y, 11));
} catch (err) { console.error(err); $('aviso').textContent = 'No se ha podido cargar el mapa. Recarga la página.'; }
