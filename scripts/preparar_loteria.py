"""Genera datos/loteria.json a partir de fuente/loteria.txt.

Sitúa cada punto con Photon y descarta toda coordenada que caiga fuera de su municipio.
Las respuestas se guardan en fuente/loteria_coordenadas.json para no repetir consultas.
"""
import json, re, time, unicodedata, urllib.parse, urllib.request
from pathlib import Path

AQUI = Path(__file__).parent; DATOS = AQUI.parent / 'datos'; CACHE = AQUI / 'fuente/loteria_coordenadas.json'
PREMIO = {'11076': 1, '41078': 2, '65539': 3, '83256': 4, '63042': 4}   # el resto son quintos


def limpio(s):
    s = unicodedata.normalize('NFD', s.lower())
    s = ''.join(c for c in s if not unicodedata.combining(c)).strip()
    return re.sub(r"^(.*), (el|la|los|las|l'|a|o)$", lambda m: m[2] + ('' if m[2] == "l'" else ' ') + m[1], s)


topo = json.loads((DATOS / 'municipios.json').read_text())
(ax, ay), (bx, by) = topo['transform']['scale'], topo['transform']['translate']
arcos = []
for l in topo['arcs']:
    x = y = 0; a = []
    for dx, dy in l: x += dx; y += dy; a.append((x * ax + bx, y * ay + by))
    arcos.append(a)
provincias = {m['id'][1:]: m['p'] for m in json.loads((DATOS / 'provincias.json').read_text())}
provincias |= {m['id'][:2]: m['p'] for m in json.loads((DATOS / 'datos.json').read_text())}
muni, nombres = {}, {}
for i, n, p, g in topo['g']:
    muni[i] = (n, p, g)
    for x in {limpio(n), *map(limpio, n.split('/'))}: nombres.setdefault(x, set()).add(i)


def anillos(g):
    for pol in g:
        for r in pol:
            yield [q for i in r for q in (arcos[i] if i >= 0 else arcos[~i][::-1])]


def dentro(x, y, g):
    c = False
    for r in anillos(g):
        for (x1, y1), (x2, y2) in zip(r, r[1:] + r[:1]):
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: c = not c
    return c


cache = json.loads(CACHE.read_text()) if CACHE.exists() else {}


def busca(q):
    if q not in cache:
        u = 'https://photon.komoot.io/api/?' + urllib.parse.urlencode({'q': q, 'limit': 8, 'bbox': '-18.4,27.5,4.5,43.9'})
        with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'mapa-estatico/1.0'}), timeout=30) as r:
            cache[q] = [[*map(lambda v: round(v, 5), f['geometry']['coordinates']), f['properties'].get('osm_key', ''), f['properties'].get('street') or f['properties'].get('name', '')] for f in json.load(r)['features']]
        CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=0)); time.sleep(1.1)
    return cache[q]


def situa(loc, dire, i):
    n, p, g = muni[i]
    if dire:
        calle = re.sub(r' \(.*|, s/n.*', '', dire)
        clave = limpio(re.sub(r'\W*\d+$', '', calle)).split()[-1]
        for x, y, _, nombre in busca(f'{calle}, {loc}'):
            if clave in limpio(nombre) and dentro(x, y, g): return x, y, 1
    for q in (f'{loc}, {provincias[p]}', loc, n):
        for x, y, tipo, nombre in busca(q):
            if tipo == 'place' and dentro(x, y, g): return x, y, 0
    r = max(anillos(g), key=len); xs, ys = zip(*r)
    print('  centro del término:', loc)
    return round((min(xs) + max(xs)) / 2, 5), round((min(ys) + max(ys)) / 2, 5), 0


sal, mal = [], []
for l in (AQUI / 'fuente/loteria.txt').read_text().splitlines():
    if not l or l[0] == '#': continue
    num, loc, mun, adm, dire, cant, fu, nota, tipo = l.split(';')
    ids = {mun} if mun in muni else nombres.get(limpio(mun or loc), set())
    if len(ids) != 1: mal.append((loc, mun, [(i, muni[i][0], provincias[muni[i][1]]) for i in ids])); continue
    i = next(iter(ids)); sal.append((num, loc, i, adm, dire, cant, fu, nota, tipo or ('A' if adm.startswith('Administración') else '')))
if mal: raise SystemExit('Municipio dudoso:\n' + '\n'.join(map(str, mal)))
puntos = []
for num, loc, i, adm, dire, cant, fu, nota, tipo in sal:
    x, y, exacto = situa(loc, dire, i)
    if dire and not exacto: print('  dirección no localizada, va al centro:', loc, '-', dire)
    puntos.append({'num': num, 'premio': PREMIO.get(num, 5), 'loc': loc, 'mun': i, 'nmun': muni[i][0], 'prov': provincias[muni[i][1]], 'adm': adm, 'dir': dire, 'cant': cant, 'fu': fu, 'nota': nota, 'tipo': tipo, 'x': x, 'y': y, 'exacto': exacto})
(DATOS / 'loteria.json').write_text('[\n' + ',\n'.join(json.dumps(p, ensure_ascii=False, separators=(',', ':')) for p in puntos) + '\n]\n')
print(len(puntos), 'puntos en', len({p['mun'] for p in puntos}), 'municipios;', sum(p['exacto'] for p in puntos), 'con dirección situada')
