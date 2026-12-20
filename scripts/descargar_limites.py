"""Descarga del IGN los límites oficiales de todos los municipios en ign/municipios.geojson (unos 140 MB).
Uso, desde la carpeta scripts:
    python3 descargar_limites.py
    npx mapshaper ign/municipios.geojson -simplify dp interval=30 keep-shapes -rename-layers municipalities -o ign/limites.json format=topojson quantization=400000 id-field=id
"""
import json,os,time,urllib.request
from concurrent.futures import ThreadPoolExecutor
U='https://api-features.ign.es/collections/administrativeunit/items?f=json&nationallevelname=Municipio&limit=100&offset='
def pagina(o):
    for i in range(4):
        try: return json.load(urllib.request.urlopen(U+str(o),timeout=90))
        except (OSError,ValueError) as e: err=e; time.sleep(2*(i+1))
    raise SystemExit(f'No se ha podido descargar la página {o}: {err}')
def recintos(d):
    return [{'type':'Feature','properties':{'id':f['properties']['nationalcode'][-5:],'name':f['properties']['nameunit']},'geometry':f['geometry']} for f in d['features']]
os.makedirs('ign',exist_ok=True)
d=pagina(0); total=d['numberMatched']; F=recintos(d)
with ThreadPoolExecutor(4) as ex:
    for q in ex.map(pagina,range(100,total,100)): F+=recintos(q)
assert len(F)==total==len({f['properties']['id'] for f in F}),(len(F),total)
with open('ign/municipios.geojson','w') as s: json.dump({'type':'FeatureCollection','features':F},s,ensure_ascii=False,separators=(',',':'))
print(total,'recintos')
