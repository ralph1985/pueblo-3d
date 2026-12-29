import { alturaTerreno, caja, pares, type Datos, type Edificio } from '../../../datos';
import { transformarEscena } from '../../../geografia';
import type { Malla, V3 } from '../../../mundo/malla';
import { colisiones, volumenesSalientes } from './colisiones';
import { ficha } from './ficha';
import { nave } from './nave';
import { local, type Planta } from './piezas';
import { portada } from './portada';
import { torre } from './torre';

export const [CUERPO, ANEXO] = ficha.partes;
// Caja de la huella de cada parte en metros sobre el origen; fuera de ella se rechaza.
const LIMITES = {
  [CUERPO]: [-62.1, -251.5, -10.3, -204.6],
  [ANEXO]: [-47.1, -237.3, -36.9, -227.7],
};

export function dibujar(m: Malla, datos: Datos, edificio: Edificio, id: string) {
  const aReferencia = transformarEscena(datos.origen, ficha.origen);
  const aEscena = transformarEscena(ficha.origen, datos.origen);
  const puntos = pares(edificio.p).map(([x, z]) => aReferencia([x, 0, z]));
  const { x0, z0, x1, z1 } = caja(puntos.flatMap(([x, , z]) => [x, z]));
  if ([x0, z0, x1, z1].some((v, i) => Math.abs(v - LIMITES[id][i]) > .8)) return false as const;

  const planta = puntos.map(([x, , z]) => local(x, z));
  const desfase = aReferencia([0, 0, 0])[1];
  const base = edificio.h0 + desfase - 1.5;
  nave(m, planta, base, id === ANEXO);
  const volumenes: Planta[][] = [];
  if (id === CUERPO) {
    torre(m, base, edificio.h1 + desfase, ficha.medidas.cima.valor);
    const v = portada(m, planta, (x, z) => {
      const [ex, , ez] = aEscena([x, 0, z]);
      return alturaTerreno(datos, ex, ez) + desfase;
    });
    volumenes.push(...volumenesSalientes(v));
  }
  for (let i = 0; i < m.pos.length; i += 3) {
    const p: V3 = [m.pos[i], m.pos[i + 1], m.pos[i + 2]];
    const [x, y, z] = aEscena(p);
    m.pos[i] = x;
    m.pos[i + 1] = y;
    m.pos[i + 2] = z;
  }
  return colisiones(volumenes, aEscena);
}

