// Integra un inmueble en el visor: coteja la huella, dibuja en coordenadas del modelo y
// traslada geometría y colisiones al origen de la escena.
import { alturaTerreno, pares, type Datos, type Edificio } from '../../datos';
import { transformarEscena, type OrigenEscena } from '../../geografia';
import type { Malla } from '../../mundo/malla';
import { segmentosDePlanta } from '../geometria';
import type { FichaModelo } from './ficha';
import type { Altura, Punto } from './primitivas';

/** Dibuja una parte y devuelve las plantas salientes que cierran el paso. */
export type Casa = (m: Malla, planta: Punto[], suelo: Altura) => number[][];
export type Parte = { huella: number[]; dibujar: Casa };
/** Con varias partes candidatas se dibuja la primera cuya huella coincide. */
export type Inmueble = { ficha: FichaModelo; partes: Record<string, Parte | Parte[]>; despejado?: number[][] };

// Las huellas son anillos de pueblo.json. Se cotejan por geometría porque el WFS puede
// renumerar las partes según el recorte de la consulta.
function ordenar(contorno: Punto[], ref: Punto[]) {
  if (contorno.length !== ref.length) return;
  const n = contorno.length;
  for (const sentido of [1, -1]) {
    for (let k = 0; k < n; k++) {
      const r = ref.map((_, i) => contorno[(k + n + sentido * i) % n]);
      if (r.every(([x, z], i) => Math.hypot(x - ref[i][0], z - ref[i][1]) < 0.45)) return r;
    }
  }
}

export const integrar =
  (origen: OrigenEscena, candidatas: Parte | Parte[]) => (m: Malla, datos: Datos, edificio: Edificio) => {
    if (edificio.huecos?.length) return false as const;
    const aReferencia = transformarEscena(datos.origen, origen);
    const aEscena = transformarEscena(origen, datos.origen);
    const contorno = pares(edificio.p).map(([x, z]): Punto => {
      const [u, , v] = aReferencia([x, 0, z]);
      return [u, v];
    });
    const [hallada] = [candidatas].flat().flatMap(({ huella, dibujar }) => {
      const planta = ordenar(contorno, pares(huella));
      return planta ? [{ planta, dibujar }] : [];
    });
    if (!hallada) return false as const;
    const suelo = ([x, z]: Punto) => {
      const [ex, y, ez] = aEscena([x, 0, z]);
      return alturaTerreno(datos, ex, ez) - y;
    };
    const salientes = hallada.dibujar(m, hallada.planta, suelo);

    for (let i = 0; i < m.pos.length; i += 3) {
      const [x, y, z] = aEscena([m.pos[i], m.pos[i + 1], m.pos[i + 2]]);
      m.pos[i] = x;
      m.pos[i + 1] = y;
      m.pos[i + 2] = z;
    }
    const plantas = salientes.map((poligono) =>
      pares(poligono).flatMap(([x, z]) => {
        const [ex, , ez] = aEscena([x, 0, z]);
        return [ex, ez];
      }),
    );
    return { plantas, segmentos: plantas.flatMap(segmentosDePlanta) };
  };
