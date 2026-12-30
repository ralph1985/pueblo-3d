/**
 * Muros del modo campo. Los tramos generados no tienen identificador y su índice cambia al regenerar: una
 * respuesta guarda el trozo tocado como línea, en metros de la escena y en coordenadas, y de ahí sale la zona
 * a despejar o el retoque. Aquí no se aplica nada.
 */
import { posicionEnEscena, type OrigenEscena } from '../geografia.ts';

/** Metros a cada lado de la línea que se despejan: menos de lo que separa dos muros distintos. */
export const HOLGURA = 0.35;
/** Hasta esta distancia del toque se considera tocado un muro. */
export const ALCANCE = 1.5;
/** Radio que se quita de un muro de contención: se generan cada dos metros y así siempre cae alguno. */
export const RADIO_CONTENCION = 1.5;
/** Largos que se pueden elegir, en metros; `null` es el muro entero. */
export const LARGOS = [3, 8, null] as const;

type Muro = { muro: number; s: number; distancia: number };

const distancia = (x: number, z: number, ax: number, az: number, bx: number, bz: number) => {
  const dx = bx - ax,
    dz = bz - az,
    l2 = dx * dx + dz * dz || 1;
  const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
  return { d: Math.hypot(ax + dx * u - x, az + dz * u - z), u };
};

/** El muro más cercano al punto y a cuántos metros de su principio queda. */
export function muroEn(tapias: number[][], x: number, z: number, alcance = ALCANCE): Muro | null {
  let mejor: Muro | null = null;
  tapias.forEach((t, muro) => {
    let s = 0;
    for (let k = 0; k + 3 < t.length; k += 2) {
      const largo = Math.hypot(t[k + 2] - t[k], t[k + 3] - t[k + 1]);
      const { d, u } = distancia(x, z, t[k], t[k + 1], t[k + 2], t[k + 3]);
      if (d <= alcance && (!mejor || d < mejor.distancia)) mejor = { muro, s: s + u * largo, distancia: d };
      s += largo;
    }
  });
  return mejor;
}

export function largoDe(t: number[]) {
  let l = 0;
  for (let k = 0; k + 3 < t.length; k += 2) l += Math.hypot(t[k + 2] - t[k], t[k + 3] - t[k + 1]);
  return l;
}

const cm = (n: number) => Math.round(n * 100) / 100;

/** Hasta aquí, en metros, un muro se elige entero al tocarlo. Hay cerramientos de cientos de metros. */
const ENTERO = 40;
/** Lo que se marca al tocar un muro: entero, o 8 m si es de los largos. */
export const largoInicial = (t: number[]) => (largoDe(t) <= ENTERO ? null : 8);

/** El trozo de `largo` metros centrado en `s`, sin salirse del muro, con sus esquinas. */
export function trozo(t: number[], s: number, largo: number | null): number[] {
  const total = largoDe(t);
  const mide = largo === null ? total : Math.min(largo, total);
  const desde = Math.max(0, Math.min(total - mide, s - mide / 2)),
    hasta = desde + mide;
  const salida: number[] = [];
  const poner = (x: number, z: number) => {
    if (salida.at(-2) !== cm(x) || salida.at(-1) !== cm(z)) salida.push(cm(x), cm(z));
  };
  let a = 0;
  for (let k = 0; k + 3 < t.length; k += 2) {
    const [ax, az, bx, bz] = t.slice(k, k + 4),
      l = Math.hypot(bx - ax, bz - az),
      b = a + l;
    if (l && b > desde && a < hasta) {
      const en = (m: number) => Math.max(0, Math.min(1, (m - a) / l));
      poner(ax + (bx - ax) * en(desde), az + (bz - az) * en(desde));
      poner(ax + (bx - ax) * en(hasta), az + (bz - az) * en(hasta));
    }
    a = b;
  }
  return salida;
}

/** Línea de coordenadas a metros de una escena, aunque su origen haya cambiado. */
export const enEscena = (origen: OrigenEscena, geo: number[][]) =>
  geo.flatMap(([lat, lon]) => posicionEnEscena(origen, lat, lon).map(cm));

/** Polígonos para `sinTapias`: uno estrecho por cada segmento de la línea. */
export function zonasSinTapias(linea: number[], holgura = HOLGURA): number[][] {
  const zonas: number[][] = [];
  for (let k = 0; k + 3 < linea.length; k += 2) {
    const [ax, az, bx, bz] = linea.slice(k, k + 4),
      l = Math.hypot(bx - ax, bz - az);
    if (!l) continue;
    const nx = ((bz - az) / l) * holgura,
      nz = (-(bx - ax) / l) * holgura;
    zonas.push([ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz].map(cm));
  }
  return zonas;
}

/**
 * El retoque equivalente para `scripts/cerramientos.json`. `build.py` actúa sobre la línea más cercana a `en`
 * (hasta 2,5 m): tras regenerar hay que comprobar que es la misma, o usar `zonasSinTapias`.
 */
export function retoque(linea: number[], contencion = false) {
  const l = largoDe(linea);
  let resto = l / 2,
    en = [linea[0], linea[1]];
  for (let k = 0; k + 3 < linea.length; k += 2) {
    const [ax, az, bx, bz] = linea.slice(k, k + 4),
      s = Math.hypot(bx - ax, bz - az);
    if (resto <= s) {
      en = [cm(ax + ((bx - ax) * resto) / (s || 1)), cm(az + ((bz - az) * resto) / (s || 1))];
      break;
    }
    resto -= s;
  }
  return contencion ? { en, r: RADIO_CONTENCION, contencion: false } : { en, r: Math.max(1, cm(l / 2)), quitar: true };
}

/** Lo que deja de verse con las respuestas «No existe». */
export function sinMuros(respuestas: { tipo: string; respuesta?: string; clase?: string | null; linea?: number[] }[]) {
  const no = respuestas.filter((r) => r.tipo === 'muro' && r.respuesta === 'no-existe' && r.linea);
  return {
    zonas: no.flatMap((r) => (r.clase === 'tapia' ? zonasSinTapias(r.linea!) : [])),
    contencion: no.flatMap((r) => (r.clase === 'contencion' ? [[r.linea![0], r.linea![1], RADIO_CONTENCION]] : [])),
  };
}

/** El punto del muro que queda a `s` metros de su principio. */
export const puntoDe = (t: number[], s: number) => trozo(t, s, 0.02).slice(0, 2);

/** La línea de lo seleccionado: el trozo elegido o, sin tramo propio, solo el punto. */
export const lineaDe = (
  tapias: number[][],
  sel: { clase: string | null; x: number; z: number; muro?: number; s?: number; largo?: number | null },
) => (sel.clase === 'tapia' ? trozo(tapias[sel.muro!], sel.s!, sel.largo!) : [cm(sel.x), cm(sel.z)]);

/** La respuesta ya dada sobre lo que se ha tocado, si la hay. */
export function respuestaEn<R extends { tipo: string; linea?: number[] }>(
  respuestas: R[],
  x: number,
  z: number,
): R | undefined {
  return respuestas.find(
    (r) =>
      r.tipo === 'muro' &&
      r.linea &&
      (r.linea.length === 2 ? Math.hypot(r.linea[0] - x, r.linea[1] - z) <= 1 : !!muroEn([r.linea], x, z, HOLGURA)),
  );
}
