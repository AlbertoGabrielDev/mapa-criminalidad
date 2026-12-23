// Fondo de calles que comparten el mapa de criminalidad y el de la lotería.
const FONDO = 'https://tiles.openfreemap.org/styles/dark';   // calles: OpenStreetMap vía OpenFreeMap, sin clave

export async function estilo(alFallar) {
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
    alFallar();
    return {version: 8, sources: {}, layers: [{id: 'fondo', type: 'background', paint: {'background-color': '#16233b'}}]};
  }
}
