"""Genera datos/datos.json, datos/provincias.json y datos/municipios.json.
Uso, desde la carpeta scripts:
    npm pack es-atlas && mkdir -p es-atlas && tar xzf es-atlas-*.tgz -C es-atlas
    python3 descargar_limites.py   # y la orden de mapshaper que indica
    python3 comprobar.py && python3 preparar.py
"""
import json,collections,unicodedata,re
A='es-atlas/package/es/'
def arcs(t):
    k,d=t['transform']['scale'],t['transform']['translate'];o=[]
    for a in t['arcs']:
        x=y=0;l=[]
        for p in a: x+=p[0];y+=p[1];l.append((x*k[0]+d[0],y*k[1]+d[1]))
        o.append(l)
    return o
def rings(g,ar):
    ps=g['arcs'] if g['type']=='MultiPolygon' else [g['arcs']] if g['type']=='Polygon' else []
    r=[]
    for p in ps:
        for ring in p:
            l=[]
            for i in ring:
                s=ar[i] if i>=0 else ar[~i][::-1]; l+=s[1:] if l else s
            r.append(l)
    return r
def area(q): return sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(q,q[1:]+q[:1]))/2
def centro(rs):
    q=max(rs,key=lambda q:abs(area(q)));a=area(q);cx=cy=0
    for p,s in zip(q,q[1:]+q[:1]):
        c=p[0]*s[1]-s[0]*p[1];cx+=(p[0]+s[0])*c;cy+=(p[1]+s[1])*c
    return round(cx/6/a,4),round(cy/6/a,4)
t=json.load(open('ign/limites.json'));ar=arcs(t)                # límites: IGN
NM={x['id']:x['properties']['name'] for x in json.load(open(A+'municipalities.json'))['objects']['municipalities']['geometries'] if x.get('properties')}
for x in t['objects']['municipalities']['geometries']: x['properties']['name']=NM.get(x['id'],x['properties']['name'])   # nombres: es-atlas, y el del IGN si falta
G={x['id']:x for x in t['objects']['municipalities']['geometries'] if x.get('properties')}
pt=json.load(open(A+'provinces.json'))
PR={g['id']:g for g in pt['objects']['provinces']['geometries']}
D={l.split()[0]:list(map(int,l.split()[1:])) for l in open('fuente/delitos.txt')}
M=[c for c in D if c[0].isdigit()]
E2={l.split()[0]:list(map(int,l.split()[1:])) for l in open('fuente/delitos2.txt')}
def fila(c):  # 15 categorias por periodo: hom ten les sec s1 s2 rv rf dom hur veh dro res est otc
    o=[]
    for p in (0,1):
        a=D[c][3*p:3*p+3];b=E2[c][13*p:13*p+13]
        o+=b[:6]+[a[0],a[1],b[6],a[2]]+b[7:12]
    return o
def n(x):
    x=unicodedata.normalize('NFD',x.lower());x=''.join(c for c in x if not unicodedata.combining(c))
    m=re.match(r"(.*), (el|la|los|las|les|l'|a|o)$",x)
    return re.sub('[^a-z]','',(m[2]+' '+m[1]) if m else x)
ix=collections.defaultdict(set)
for c in M:
    for q in [G[c]['properties']['name']]+G[c]['properties']['name'].split('/'): ix[n(q)].add(c)
ix['palmademallorca']={'07040'}
P={}
for e in open('fuente/poblacion.txt').read().strip().split(';'):
    a,b=e.rsplit(' ',1);h=set().union(*(ix.get(n(q),set()) for q in [a]+a.split('/')));assert len(h)==1,(a,h);P[h.pop()]=int(b)
def nice(x):
    def f(y):
        m=re.match(r"(.*), (El|La|Los|Las|Les|L'|A|O|el|la|los|las|l')$",y)
        return (m[2][0].upper()+m[2][1:]+('' if m[2][-1]=="'" else ' ')+m[1]) if m else y
    return '/'.join(map(f,x.split('/')))
mu=[]
for c in M:
    x,y=centro(rings(G[c],ar))
    mu.append({'id':c,'n':nice(G[c]['properties']['name']),'p':nice(PR[c[:2]]['properties']['name']),'pob':P.get(c),'x':x,'y':y,'d':fila(c)})
J=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
open('../datos/datos.json','w').write('[\n'+',\n'.join(map(J,mu))+'\n]\n')
# Resto de cada provincia = total provincial - municipios con dato propio.
PV={l.split()[0]:list(map(int,l.split()[1:])) for l in open('fuente/provincias.txt')}
re_=[]
for q in sorted(c for c in PV if c.isdigit()):
    s=[m for m in mu if m['id'][:2]==q]; d=[a-sum(m['d'][i] for m in s) for i,a in enumerate(PV[q][1:])]
    pob=PV[q][0]-sum(m['pob'] for m in s); num=sum(c[:2]==q for c in G)-len(s)
    if not num: continue
    assert min(d)>=0 and pob>0,(q,d,pob)
    re_.append({'id':'R'+q,'n':'Resto de '+nice(PR[q]['properties']['name']),'p':nice(PR[q]['properties']['name']),'pob':pob,'num':num,'d':d})
open('../datos/provincias.json','w').write('[\n'+',\n'.join(map(J,re_))+'\n]\n')
# Limites de todos los municipios en TopoJSON. g: [codigo, nombre, provincia, anillos]; n: por arco, 0 = municipal, 1 = provincial, 2 = autonomico, 3 = costa o frontera exterior.
CA={p:i for i,l in enumerate('04 11 14 18 21 23 29 41|22 44 50|33|07|35 38|39|05 09 24 34 37 40 42 47 49|02 13 16 19 45|08 17 25 43|03 12 46|06 10|15 27 32 36|28|30|31|01 20 48|26|51|52'.split('|')) for p in l.split()}
def anillos(g): return g['arcs'] if g['type']=='MultiPolygon' else [g['arcs']]
usa=collections.defaultdict(list); TG=[g for g in t['objects']['municipalities']['geometries'] if g['id'][:2]!='54']
for g in TG:
    for i in {i if i>=0 else ~i for p in anillos(g) for r in p for i in r}: usa[i].append(g['id'])
prov={g['id']:g['id'][:2] for g in TG if g['id'][:2] in CA}
pend=[g for g in TG if g['id'] not in prov]   # territorios comunes (53...): se asignan a la provincia con la que mas limitan
while pend:
    antes=len(pend)
    for g in pend[:]:
        c=collections.Counter(prov[v] for p in anillos(g) for r in p for i in r for v in usa[i if i>=0 else ~i] if v in prov)
        if c: prov[g['id']]=c.most_common(1)[0][0]; pend.remove(g)
    assert len(pend)<antes,[g['id'] for g in pend]
def nivel(i):
    q={prov[v] for v in usa[i]}
    return '3' if len(usa[i])<2 else '0' if len(q)==1 else '1' if len({CA[x] for x in q})==1 else '2'
viejos=sorted(usa); nuevo={v:i for i,v in enumerate(viejos)}
re_i=lambda i: nuevo[i] if i>=0 else ~nuevo[~i]
top={'transform':t['transform'],'n':''.join(map(nivel,viejos)),'arcs':[t['arcs'][i] for i in viejos],
     'g':[[g['id'],nice(g['properties']['name']),prov[g['id']],[[[re_i(i) for i in r] for r in p] for p in anillos(g)]] for g in TG]}
open('../datos/municipios.json','w').write(J(top)+'\n')
print(len(re_),'restos provinciales,',len(TG),'recintos')
print(len(mu),'municipios. Total nacional para js/delitos.js (NAC):',fila('NAC'))
