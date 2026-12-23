# Mapa de la criminalidad en España

Mapa web con los delitos registrados en España (enero-septiembre de 2026 y 2025): 433 municipios con dato propio y, para los demás, la media del resto de su provincia. Va sobre un fondo de calles de OpenStreetMap. Es una web estática: no necesita servidor, compilación ni claves de API.

## Publicarlo en GitHub Pages

1. Crea un repositorio en GitHub. Con el plan gratuito tiene que ser **público**.
2. Sube **el contenido** de esta carpeta, de modo que `index.html` quede en la raíz del repositorio.
3. Ve a **Settings > Pages**. En *Source* elige *Deploy from a branch*, la rama `main` y la carpeta `/ (root)`, y guarda.
4. Espera unos minutos. La dirección aparece en esa misma página.

Desde un ordenador con Git:

```bash
git init -b main
git add .
git commit -m "Mapa de la criminalidad"
git remote add origin https://github.com/TU-USUARIO/TU-REPOSITORIO.git
git push -u origin main
```

## Probarlo en tu ordenador

No funciona abriendo `index.html` con doble clic. Arranca un servidor local y entra en http://localhost:8000

```bash
python3 -m http.server 8000
```

## Archivos

| Ruta | Contenido |
|---|---|
| `index.html`, `metodo.html` | El mapa y la página de método |
| `dashboard.html`, `js/dashboard.js`, `css/dashboard.css` | Dashboard con filtros, gráficos, tablas y descarga en CSV |
| `loteria.html`, `js/loteria.js`, `css/loteria.css` | Mapa de los premios de la Lotería de Navidad 2026 |
| `js/fondo.js` | Fondo de calles que comparten los dos mapas |
| `js/app.js` | Mapa, filtros, ficha y buscador. Los ajustes están al principio |
| `js/delitos.js` | Catálogo de delitos, colores y totales nacionales |
| `datos/` | Datos y límites municipales que lee la web |
| `scripts/` | Python para comprobar y regenerar `datos/` |
| `vendor/` | MapLibre GL JS 5.24.2 |

## Actualizar los datos

1. Cambia las cifras en `scripts/fuente/`. Los archivos siguen el orden de columnas que se describe abajo.
2. Regenera los datos:

```bash
cd scripts
npm pack es-atlas && mkdir -p es-atlas && tar xzf es-atlas-*.tgz -C es-atlas
python3 descargar_limites.py   # límites del IGN, unos 140 MB
npx mapshaper ign/municipios.geojson -simplify dp interval=30 keep-shapes -rename-layers municipalities -o ign/limites.json format=topojson quantization=400000 id-field=id
python3 comprobar.py   # cada municipio debe sumar el total oficial
python3 preparar.py
```

3. Copia en `NAC`, dentro de `js/delitos.js`, el total nacional que imprime `preparar.py`.
4. Cambia los periodos que aparecen en los textos de `index.html`, `metodo.html` y `js/app.js`.

Columnas, primero las del año anterior y después las del actual:

- `delitos.txt`: código INE; robos con violencia, robos con fuerza, hurtos. Las filas `P..` son provincias y `NAC` es el total nacional.
- `delitos2.txt`: código INE; homicidios, tentativas, lesiones, secuestros, agresión sexual con penetración, resto de delitos sexuales, robos en viviendas, vehículos, drogas, resto convencional, estafas informáticas, otros ciberdelitos, total.
- `provincias.txt`: código de provincia (`NAC` nacional, `EXT` en el extranjero); habitantes; y las 15 categorías de `js/delitos.js` de cada año.
- `poblacion.txt`: nombre del INE y habitantes, separados por `;`.

## Datos de la lotería

Están en `scripts/fuente/loteria.txt`, una línea por punto de venta. Tras cambiarlos, ejecuta `python3 scripts/preparar_loteria.py`: sitúa los puntos con Photon, comprueba que caen dentro de su municipio y genera `datos/loteria.json`. Son provisionales: proceden de prensa y falta contrastarlos con Loterías y Apuestas del Estado.

## Servicios externos

- **Calles:** [OpenFreeMap](https://openfreemap.org), gratuito y sin clave. Puede cambiar o cerrar; se sustituye en la constante `FONDO` de `js/fondo.js`. Si falla, el mapa sigue mostrando los datos sin calles.
- **Direcciones:** [Photon](https://photon.komoot.io), gratuito y compartido. Solo se consulta al confirmar una búsqueda. Revisa sus condiciones si el mapa va a tener muchas visitas; se cambia en `DIRECCIONES`.

## Límites

No hay datos públicos por calle. Los municipios con rayas no tienen cifra propia: muestran la media conjunta de los pequeños de su provincia. Lee `metodo.html` antes de sacar conclusiones.

## Fuentes y licencias

- Delitos: Ministerio del Interior, balance del tercer trimestre de 2026 (provisional).
- Población: INE, 1 de enero de 2025.
- Límites: Instituto Geográfico Nacional (CC BY 4.0), simplificados a 30 m con [mapshaper](https://github.com/mbloch/mapshaper). Nombres: [es-atlas](https://github.com/martgnz/es-atlas) (MIT).
- Calles: © colaboradores de OpenStreetMap (ODbL).
- MapLibre GL JS: BSD de 3 cláusulas, en `vendor/LICENSE-maplibre.txt`.

El código propio aún no tiene licencia. Si quieres que otros lo reutilicen, añade un archivo `LICENSE`.
