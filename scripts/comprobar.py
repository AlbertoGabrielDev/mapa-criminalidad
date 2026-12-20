"""Suma de categorias (sin subtipos) = total oficial, por municipio y periodo. Domicilios <= robos con fuerza."""
A={l.split()[0]:list(map(int,l.split()[1:])) for l in open('fuente/delitos.txt')}
B={l.split()[0]:list(map(int,l.split()[1:])) for l in open('fuente/delitos2.txt')}
m=[c for c in A if c[0].isdigit()]
print('filas',len(B)-1,'faltan',set(m)-set(B),'sobran',set(B)-set(m),'columnas mal',[c for c in B if len(B[c])!=26])
mal=[]
for c in B:
    for p in(0,1):
        b=B[c][13*p:13*p+13];a=A[c][3*p:3*p+3];d=b[12]-(sum(b[:12])-b[6]+sum(a))
        if d or b[6]>a[1]:mal.append((c,2025+p,d,b[6],a[1]))
print('no cuadran',mal)
# Provincias: categorias = filas P.. de delitos.txt, provincias + extranjero = total nacional, y municipios <= provincia.
P={l.split()[0]:list(map(int,l.split()[1:])) for l in open('fuente/provincias.txt')}
def fila(c):
    o=[]
    for p in(0,1): a=A[c][3*p:3*p+3];b=B[c][13*p:13*p+13];o+=b[:6]+[a[0],a[1],b[6],a[2]]+b[7:12]
    return o
q=[c for c in P if c.isdigit()]
print('provincias',len(q),'robos distintos',[c for c in q if [P[c][1+15*y+i] for y in(0,1) for i in(6,7,9)]!=A['P'+c]])
print('nacional distinto',[i for i in range(30) if sum(P[c][i+1] for c in q+['EXT'])!=P['NAC'][i+1]],P['NAC'][1:]==fila('NAC'))
print('municipios > provincia',[(c,i) for c in q for i in range(30) if sum(fila(x)[i] for x in m if x[:2]==c)>P[c][i+1]])
