"""Genera datos/datos.json y datos/municipios.geojson.
Uso, desde la carpeta scripts:
    npm pack es-atlas && mkdir -p es-atlas && tar xzf es-atlas-*.tgz -C es-atlas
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
def poligonos(g,ar):
    ps=g['arcs'] if g['type']=='MultiPolygon' else [g['arcs']];o=[]
    for p in ps:
        q=[]
        for j,ring in enumerate(p):
            l=[]
            for i in ring:
                s=ar[i] if i>=0 else ar[~i][::-1]; l+=s[1:] if l else s
            if (area(l)<0)==(j==0): l=l[::-1]
            q.append([[round(x,4),round(y,4)] for x,y in l])
        o.append(q)
    return o
t=json.load(open(A+'municipalities.json'));ar=arcs(t)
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
mu=[];geo=[]
for c in M:
    x,y=centro(rings(G[c],ar))
    mu.append({'id':c,'n':nice(G[c]['properties']['name']),'p':nice(PR[c[:2]]['properties']['name']),'pob':P.get(c),'x':x,'y':y,'d':fila(c)})
    geo.append({'type':'Feature','properties':{'id':c},'geometry':{'type':'MultiPolygon','coordinates':poligonos(G[c],ar)}})
J=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
open('../datos/datos.json','w').write('[\n'+',\n'.join(map(J,mu))+'\n]\n')
open('../datos/municipios.geojson','w').write('{"type":"FeatureCollection","features":[\n'+',\n'.join(map(J,geo))+'\n]}\n')
print(len(mu),'municipios. Total nacional para js/delitos.js (NAC):',fila('NAC'))
