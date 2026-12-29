import { pares } from '../datos.ts';
import type { Segmento } from '../mundo/colision';
import { Malla } from '../mundo/malla.ts';
import type { ColisionesModelo, ModeloMunicipal } from './contrato';

export function segmentosDePlanta(planta: number[]): Segmento[] {
  const puntos = pares(planta);
  return puntos.map((p, i) => [...p, ...puntos[(i + 1) % puntos.length]]);
}

export type Pieza = { malla: Malla; segmentos: Segmento[]; plantas: number[][] };
type Dibujo = (malla: Malla) => ColisionesModelo | false | void;

/** Ejecuta una pieza en su propia malla. Devuelve `undefined` si la rechaza, no dibuja nada o falla. */
export function evaluarPieza(id: string, dibujar: Dibujo): Pieza | undefined {
  try {
    const malla = new Malla();
    const colisiones = dibujar(malla);
    if (colisiones === false || !malla.triangulos) return;
    if (
      malla.pos.length % 9 ||
      malla.col.length !== malla.pos.length ||
      malla.asp.length * 3 !== malla.pos.length * 4 ||
      ![malla.pos, malla.col, malla.asp].every((v) => v.every(Number.isFinite))
    ) {
      throw new Error('Geometría personalizada inválida');
    }
    const { segmentos = [], plantas = [] } = colisiones ?? {};
    if (
      segmentos.some((s) => s.length !== 4 || !s.every(Number.isFinite)) ||
      plantas.some((p) => p.length < 6 || p.length % 2 || !p.every(Number.isFinite))
    ) {
      throw new Error('Colisiones personalizadas inválidas');
    }
    return { malla, segmentos, plantas };
  } catch (error) {
    console.warn(`Geometría personalizada ${id} omitida`, error);
  }
}

export function incorporarPieza(destino: Malla, pieza?: Pieza) {
  if (!pieza) return;
  destino.agregar(pieza.malla);
  return { segmentos: pieza.segmentos, plantas: pieza.plantas };
}

export const integrarModelo = (destino: Malla, id: string, dibujar: Dibujo) =>
  incorporarPieza(destino, evaluarPieza(id, dibujar));

/** Elementos por nombre. La forma antigua, una sola función, es un único elemento sin nombre propio. */
export function elementosDe({ elementos }: ModeloMunicipal) {
  if (typeof elementos === 'function') return [{ clave: 'elementos', id: 'elementos de escena', dibujar: elementos }];
  return Object.entries(elementos ?? {}).map(([nombre, dibujar]) => ({
    clave: `elementos.${nombre}`,
    id: `elementos.${nombre}`,
    dibujar,
  }));
}

// Resultado de las piezas ya ejecutadas al preparar la escena, para que el montaje no las repita.
export type PiezasEvaluadas = Map<string, { dibujar: unknown; p?: number[]; pieza?: Pieza }>;

/** La pieza ya evaluada, o la evalúa ahora. Solo vale si es la misma función sobre la misma huella. */
export function resolverPieza(
  previas: PiezasEvaluadas | undefined,
  clave: string,
  dibujar: unknown,
  p: number[] | undefined,
  evaluar: () => Pieza | undefined,
) {
  const previa = previas?.get(clave);
  return previa && previa.dibujar === dibujar && previa.p === p ? previa.pieza : evaluar();
}
