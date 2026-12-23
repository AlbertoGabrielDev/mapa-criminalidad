import {estilo} from './fondo.js';

const PREMIOS = [                                             // [categoría, nombre, euros por décimo]
  [1, 'El Gordo', 400000], [2, 'Segundo premio', 125000], [3, 'Tercer premio', 50000], [4, 'Cuartos premios', 20000], [5, 'Quintos premios', 6000]];
const FUENTES = {
  A: ['OKDiario, zonas premiadas', 'https://okdiario.com/loteria-navidad/donde-tocado-loteria-navidad-2026-mapa-zonas-premiadas-gordo-resto-premios-21397030'],
  B: ['OKDiario, directo', 'https://okdiario.com/loteria-navidad/comprobar-loteria-navidad-2026-directo-11076-gordo-donde-vendido-lista-premios-tabla-oficial-numeros-premiados-aproximaciones-reintegro-cuanto-toca-segundo-premio-compr-21414136'],
  C: ['Canal 4 Diario', 'https://canal4diario.com/destacada/2026/12/22/el-11076-el-gordo-de-la-loteria-de-navidad-2026/'],
  E: ['Vozpópuli', 'https://www.vozpopuli.com/loterias/loteria-navidad/los-quintos-premios-de-la-loteria-de-navidad-2026-46081.html'],
  F: ['Ahora León', 'https://ahoraleon.com/loteria-navidad-2026-resultados/'],
  G: ['Vibras en Corte, tercer quinto', 'https://vibrasencorte.es/actualidad/loteria-navidad-2026-94529-tercer-quinto-premio-donde-ha-tocado/'],
  H: ['Vibras en Corte, segundo cuarto', 'https://vibrasencorte.es/actualidad/loteria-navidad-2026-63042-segundo-cuarto-premio-dona-manolita-getafe-mostoles/'],
  D: ['El Comercio', 'https://elcomercio.pe/mag/usa/loterias/donde-ha-tocado-el-gordo-de-navidad-2026-11076-estas-son-las-localidades-y-administraciones-confirmadas-de-los-premios-nnda-nnrt-noticia/']};
const TIPOS = {A: 'Administración de lotería', T: 'Tienda', B: 'Bar', '': 'Tipo de vendedor no publicado'};
const CANARIAS = [[-18.2, 27.6], [-13.4, 29.3]], PENINSULA = [[-9.5, 35.8], [4.5, 43.9]], ESPANA = [[-18.4, 27.5], [4.5, 43.9]];

const $ = id => document.getElementById(id), movil = () => innerWidth <= 760;
const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
const crea = (t, txt, cl) => { const e = document.createElement(t); if (txt != null) e.textContent = txt; if (cl) e.className = cl; return e; };
const euros = x => x.toLocaleString('es-ES', {useGrouping: 'always'}) + '\u00a0€';
const lugares = n => `${n} ${n === 1 ? 'municipio' : 'municipios'}`;
const nombre = p => PREMIOS[p.premio - 1][1].replace('Cuartos premios', 'Cuarto premio').replace('Quintos premios', 'Quinto premio');

let puntos = [], filtro = 0, vende = 'todos', sel = null, mapa, marcas = [];
const visibles = () => puntos.filter(p => (!filtro || p.premio === filtro) && esTipo(p));
const esTipo = p => vende === 'todos' || (vende === 'TB' ? 'TB'.includes(p.tipo) && p.tipo !== '' : p.tipo === vende);
const cuenta = l => new Set(l.map(p => p.mun)).size;

function sitios() {                                           // un marcador por posición, con el color del mejor premio
  const g = new Map();
  for (const p of visibles()) { const c = p.x + ',' + p.y; g.has(c) ? g.get(c).push(p) : g.set(c, [p]); }
  return [...g.values()];
}
function pintaMarcas() {
  marcas.forEach(m => m.remove());
  marcas = sitios().map(l => {
    const p = l.reduce((a, b) => b.premio < a.premio ? b : a), b = crea('button', p.premio, `punto p${p.premio}`);
    b.type = 'button'; b.dataset.mun = p.mun; b.title = p.loc;
    b.onclick = e => { e.stopPropagation(); elige(p.mun); };
    const m = new maplibregl.Marker({element: b}).setLngLat([p.x, p.y]).addTo(mapa);
    b.setAttribute('aria-label', `${p.loc}: ${[...new Set(l.map(nombre))].join(', ')}`);   // MapLibre pone su propia etiqueta al añadirlo
    return m;
  });
  activa();
}
const activa = () => marcas.forEach(m => m.getElement().classList.toggle('activo', m.getElement().dataset.mun === sel));

function panel() {
  const l = visibles();
  $('resumen').textContent = `${filtro ? PREMIOS[filtro - 1][1] : 'Todos los premios'}: ${lugares(cuenta(l))} con ventas, según la prensa.`;
  $('premios').replaceChildren(...[[0, 'Todos los premios'], ...PREMIOS].map(([c, n, e]) => {
    const b = crea('button'), t = crea('span', n), todos = puntos.filter(p => !c || p.premio === c), de = todos.filter(esTipo);
    b.type = 'button'; b.dataset.premio = c; b.setAttribute('aria-pressed', filtro === c);
    if (c) t.append(crea('small', [...new Set(todos.map(p => p.num))].join(' · ')), crea('small', euros(e) + ' por décimo'));
    b.append(crea('span', c || '', c ? `bola p${c}` : ''), t, crea('b', cuenta(de)));
    b.onclick = () => { filtro = c; if (sel && !visibles().some(p => p.mun === sel)) sel = null; pinta(); $('premios').querySelector(`[data-premio="${c}"]`).focus(); encuadra(); };
    return b;
  }));
  $('lista').replaceChildren(...[...l].sort((a, b) => a.premio - b.premio || a.num.localeCompare(b.num) || a.loc.localeCompare(b.loc, 'es')).map(p => {
    const b = crea('button'), t = crea('span', p.loc + ' '); t.append(crea('small', [p.prov === p.loc ? '' : p.prov, p.adm || (p.tipo && TIPOS[p.tipo]), p.dir].filter(Boolean).join(' · ')));
    b.type = 'button'; b.append(crea('span', p.premio, `bola p${p.premio}`), t, crea('b', p.num));
    b.onclick = () => { elige(p.mun); vuela(p); }; return b;
  }));
}
function ficha() {
  const c = $('ficha'), l = puntos.filter(p => p.mun === sel).sort((a, b) => a.premio - b.premio || a.num.localeCompare(b.num)); c.hidden = !l.length; if (!l.length) return;
  const x = crea('button', '×'); x.id = 'cerrar'; x.setAttribute('aria-label', 'Cerrar'); x.onclick = () => elige(null);
  c.replaceChildren(x, crea('h2', l[0].nmun), crea('p', l[0].prov === l[0].nmun ? '' : l[0].prov, 'mut'), ...l.map(p => {
    const a = crea('article'), d = crea('div'); d.append(crea('b', `${nombre(p)}: ${p.num}`));
    d.append(crea('span', [p.tipo === '' && p.adm ? '' : TIPOS[p.tipo], p.adm.replace(/^Administración (?=n\.º)/, '')].filter(Boolean).join(' · '), p.tipo ? 'vende' : 'mut'));
    for (const t of [euros(PREMIOS[p.premio - 1][2]) + ' por décimo', p.loc === p.nmun || p.nmun.split('/').includes(p.loc) ? '' : p.loc, p.dir, p.cant && 'Vendido: ' + p.cant]) if (t) d.append(crea('span', t));
    if (p.nota) d.append(crea('span', p.nota, 'mut'));
    if (!p.exacto) d.append(crea('span', p.dir ? 'Dirección no localizada: el punto está en el centro de la localidad.' : 'Sin dirección publicada: el punto está en el centro de la localidad.', 'mut'));
    const f = crea('span', p.fu.length > 1 ? 'Fuentes: ' : 'Fuente: ', 'mut');
    [...p.fu].forEach((k, i) => { const e = crea('a', FUENTES[k][0]); e.href = FUENTES[k][1]; f.append(i ? '; ' : '', e); });
    d.append(f); a.append(crea('span', p.premio, `bola p${p.premio}`), d); return a;
  }));
  c.scrollTop = 0;
}
function elige(id) { sel = id; ficha(); activa(); }
function pinta() { panel(); ficha(); pintaMarcas(); }

const margen = () => movil() ? {top: 80, bottom: innerHeight * .46, left: 24, right: 24} : {top: 90, bottom: 40, left: 370, right: 80};
const vuela = p => mapa.flyTo({center: [p.x, p.y], zoom: p.exacto ? 14 : 11, animate: !quieto, padding: movil() ? {top: 60, bottom: innerHeight * .6, left: 0, right: 0} : {top: 70, bottom: 0, left: 340, right: 370}});
function encuadra() {
  if (!filtro) return mapa.fitBounds(PENINSULA, {padding: margen(), animate: !quieto});
  const l = visibles(), b = new maplibregl.LngLatBounds(); l.forEach(p => b.extend([p.x, p.y]));
  mapa.fitBounds(b, {padding: margen(), maxZoom: 9, animate: !quieto});
}

$('vende').onchange = e => { vende = e.target.value; if (sel && !visibles().some(p => p.mun === sel)) sel = null; pinta(); };
$('canarias').onclick = () => mapa.fitBounds(CANARIAS, {padding: margen(), animate: !quieto});
$('verlista').onclick = () => { const h = $('lista').hidden = !$('lista').hidden; $('verlista').textContent = h ? 'Ver la lista de lugares' : 'Ocultar la lista'; $('verlista').setAttribute('aria-expanded', !h); };
$('verfuentes').onclick = e => { e.preventDefault(); $('fuentes').open = true; $('fuentes').scrollIntoView(); };
$('listafuentes').append(...Object.values(FUENTES).map(([n, u]) => { const l = crea('li'), a = crea('a', n); a.href = u; l.append(a); return l; }));
document.addEventListener('keydown', e => { if (e.key === 'Escape') elige(null); });
try {
  const [r, style] = await Promise.all([fetch('datos/loteria.json'), estilo(() => $('aviso').prepend('No se ha podido cargar el fondo de calles. '))]);
  if (!r.ok) throw new Error('datos/loteria.json');
  puntos = await r.json();
  mapa = new maplibregl.Map({container: 'mapa', style, bounds: PENINSULA, maxBounds: [[ESPANA[0][0] - 12, ESPANA[0][1] - 8], [ESPANA[1][0] + 12, ESPANA[1][1] + 6]], fitBoundsOptions: {padding: margen()}, minZoom: 3, maxZoom: 17, dragRotate: false, pitchWithRotate: false, attributionControl: false});
  mapa.touchZoomRotate.disableRotation();
  mapa.addControl(new maplibregl.AttributionControl({compact: true}), 'bottom-right');
  mapa.addControl(new maplibregl.NavigationControl({showCompass: false}), 'top-right');
  mapa.on('click', () => elige(null));
  pinta();
} catch (err) { console.error(err); $('aviso').textContent = 'No se ha podido cargar el mapa. Recarga la página.'; }
