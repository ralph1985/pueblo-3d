import { conPlazoOpcional } from '../recursos-opcionales.ts';
import type { Datos, Edificio } from '../datos';
import type { Malla } from '../mundo/malla';
import type { Segmento } from '../mundo/edificios';

export type ColisionesModelo = { segmentos?: Segmento[]; plantas?: number[][] };
type Dibujar = (malla: Malla, datos: Datos) => ColisionesModelo | void;
export type ModeloMunicipal = {
  edificios?: Record<string, (malla: Malla, datos: Datos, edificio: Edificio) => ColisionesModelo | false | void>;
  elementos?: Dibujar;
  // Polígonos [x, z, …] de la escena sin las tapias generadas.
  sinTapias?: number[][];
};

const modulos = import.meta.glob<{ default: ModeloMunicipal }>('./*/index.ts');

export async function cargarModeloEdificio(id?: string) {
  if (!id) return;
  try {
    const cargar = modulos[`./${id}/index.ts`];
    if (!cargar) throw new Error('Módulo desconocido');
    const { default: modelo } = await conPlazoOpcional(cargar);
    if (!modelo || (!modelo.edificios && typeof modelo.elementos !== 'function')) {
      throw new Error('El módulo no define edificios ni elementos');
    }
    return modelo;
  } catch (error) {
    console.warn(`Modelo personalizado ${id} omitido`, error);
  }
}
