export type OrigenEscena = { lat: number; lon: number; alt: number; nombre?: string };
type Coordenada = [number, number, number];

function escala({ lat }: OrigenEscena) {
  const phi = (lat * Math.PI) / 180;
  return {
    lat: 111132.92 - 559.82 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi),
    lon: 111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi),
  };
}

/** Coordenadas geográficas a metros de la escena: x al este, z al sur. */
export function posicionEnEscena(origen: OrigenEscena, lat: number, lon: number): [number, number] {
  const e = escala(origen);
  return [(lon - origen.lon) * e.lon, (origen.lat - lat) * e.lat];
}

// Misma proyección local que Proy en scripts/build.py.
export function transformarEscena(desde: OrigenEscena, hacia: OrigenEscena) {
  const a = escala(desde),
    b = escala(hacia);
  const x = (desde.lon - hacia.lon) * b.lon;
  const z = (hacia.lat - desde.lat) * b.lat;
  const y = desde.alt - hacia.alt;
  return (p: Coordenada): Coordenada => [x + p[0] * (b.lon / a.lon), p[1] + y, z + p[2] * (b.lat / a.lat)];
}
