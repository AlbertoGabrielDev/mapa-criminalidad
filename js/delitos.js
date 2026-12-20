// Catálogo de delitos. Cada entrada: [clave, nombre, posiciones, tasa por, cortes de color (0 = automáticos), 1 = subtipo / 2 = suma propia]
// Posiciones en d: 0 hom 1 tentativa 2 lesiones 3 secuestro 4 sexual con penetración 5 sexual resto 6 violencia 7 fuerza 8 viviendas (incluida en 7) 9 hurtos 10 vehículos 11 drogas 12 resto 13 estafas 14 otros ciber
const CONV=[0,1,2,3,4,5,6,7,9,10,11,12],CIB=[13,14],MIL=1000,CM=100000;
export const TIPOS=[['Robos y hurtos',[['h','Hurtos',[9],MIL,[4,7,10,16]],['v','Robos con violencia',[6],MIL,[.25,.5,1,2]],['f','Robos con fuerza',[7],MIL,[.75,1.25,1.8,2.5]],['fd','Robos con fuerza en viviendas',[8],MIL,0,1],['t','Hurtos y robos juntos',[6,7,9],MIL,[5,9,13,20],2],['ve','Sustracción de vehículos',[10],MIL]]],
['Contra las personas',[['ho','Homicidios y asesinatos',[0]],['te','Intentos de homicidio',[1]],['le','Lesiones graves y riñas',[2],CM],['se','Secuestros',[3]]]],
['Libertad sexual',[['sx','Delitos sexuales, todos',[4,5],CM],['s1','Agresión sexual con penetración',[4],CM,0,1],['s2','Resto de delitos sexuales',[5],CM,0,1]]],
['Drogas',[['dr','Tráfico de drogas',[11],CM]]],
['Por internet',[['ci','Cibercriminalidad, toda',CIB,MIL],['es','Estafas informáticas',[13],MIL,0,1],['oc','Otros ciberdelitos',[14],MIL,0,1]]],
['Totales',[['to','Todos los delitos',[...CONV,...CIB],MIL],['co','Criminalidad convencional',CONV,MIL],['re','Resto de convencional',[12],MIL,0,1]]]];
export const LISTA=TIPOS.flatMap(g=>g[1]),K={},NOM={},UNI={},CORTES={};for(const[q,n,i,u,c]of LISTA){K[q]=i;NOM[q]=n;UNI[q]=u;CORTES[q]=c}
export const NAC=[275,1085,23964,85,4134,12457,47091,77647,54993,480170,24368,17081,807376,327098,46394,300,1109,25769,97,4387,13109,46672,72767,52420,459582,25232,17943,834013,332356,47573];
