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
