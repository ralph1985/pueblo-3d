import { pares } from '../datos.ts';
import type { Segmento } from '../mundo/edificios';
import { Malla } from '../mundo/malla.ts';
import type { ColisionesModelo } from './contrato';

export function segmentosDePlanta(planta: number[]): Segmento[] {
  const puntos = pares(planta);
  return puntos.map((p, i) => [...p, ...puntos[(i + 1) % puntos.length]]);
}

export function integrarModelo(destino: Malla, id: string, dibujar: (malla: Malla) => ColisionesModelo | false | void) {
  try {
    const malla = new Malla();
    const colisiones = dibujar(malla);
    if (colisiones === false || !malla.triangulos) return;
    if (malla.pos.length % 9 || malla.col.length !== malla.pos.length || malla.asp.length * 3 !== malla.pos.length * 4
        || ![malla.pos, malla.col, malla.asp].every(v => v.every(Number.isFinite))) {
      throw new Error('Geometría personalizada inválida');
    }
    const { segmentos = [], plantas = [] } = colisiones ?? {};
    if (segmentos.some(s => s.length !== 4 || !s.every(Number.isFinite))
        || plantas.some(p => p.length < 6 || p.length % 2 || !p.every(Number.isFinite))) {
      throw new Error('Colisiones personalizadas inválidas');
    }
    destino.agregar(malla);
    return { segmentos, plantas };
  } catch (error) {
    console.warn(`Geometría personalizada ${id} omitida`, error);
  }
}
