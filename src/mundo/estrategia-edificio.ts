// Qué geometría manda en cada parte: pieza municipal, LiDAR o, si no hay ninguna, la procedural.
import { Color } from 'three';
import type { Datos, Edificio } from '../datos.ts';
import { elementosDe, evaluarPieza, incorporarPieza, resolverPieza, segmentosDePlanta } from '../modelos/geometria.ts';
import type { ModeloMunicipal } from '../modelos/contrato';
import { Malla, matiz } from './malla.ts';
import { tejado } from './cubiertas.ts';
import type { Segmento } from './colision.ts';

const cTeja = new Color(),
  cFach = new Color();

/** Resuelve la parte con su pieza municipal o su LiDAR. `false` deja el dibujo a la construcción procedural. */
export function geometriaPropia(
  m: Malla,
  datos: Datos,
  modelo: ModeloMunicipal | undefined,
  e: Edificio,
  t: number,
  segmentos: Segmento[],
  plantasExtra: number[][],
) {
  const dibujar = modelo?.edificios && Object.hasOwn(modelo.edificios, e.id) ? modelo.edificios[e.id] : undefined;
  const personalizado =
    dibujar &&
    incorporarPieza(
      m,
      resolverPieza(datos.piezas, e.id, dibujar, e.p, () => evaluarPieza(e.id, (pieza) => dibujar(pieza, datos, e))),
    );
  const lidar = datos?.partesLidar?.get(e.id);
  if (lidar || personalizado) {
    segmentos.push(...segmentosDePlanta(e.p));
    for (const hueco of e.huecos ?? []) segmentos.push(...segmentosDePlanta(hueco));
    if (personalizado) {
      segmentos.push(...personalizado.segmentos);
      plantasExtra.push(...personalizado.plantas);
      return true;
    }
    if (lidar) {
      tejado(e.color, t, false, cTeja);
      matiz(e.color ?? '#b6afa2', t, 0.03, cFach);
      for (const [tris, color] of [
        [lidar.cubierta, cTeja],
        [lidar.muros, cFach],
      ] as const) {
        for (let i = 0; i < tris.length; i += 3) m.tri(tris[i], tris[i + 1], tris[i + 2], color);
      }
    }
    return true;
  }
  return false;
}

/** Los elementos sueltos del modelo municipal, que no sustituyen a ninguna parte. */
export function incorporarElementos(
  m: Malla,
  datos: Datos,
  modelo: ModeloMunicipal | undefined,
  segmentos: Segmento[],
  plantasExtra: number[][],
) {
  for (const { clave, id, dibujar } of modelo ? elementosDe(modelo) : []) {
    const extras = incorporarPieza(
      m,
      resolverPieza(datos.piezas, clave, dibujar, undefined, () => evaluarPieza(id, (pieza) => dibujar(pieza, datos))),
    );
    if (extras) {
      segmentos.push(...extras.segmentos);
      plantasExtra.push(...extras.plantas);
    }
  }
}
