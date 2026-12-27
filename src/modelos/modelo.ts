import { conPlazoOpcional } from '../recursos-opcionales.ts';
import type { ModeloMunicipal } from './contrato';

export type { ColisionesModelo, ModeloMunicipal } from './contrato';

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
