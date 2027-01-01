import { conPlazoOpcional } from '../recursos-opcionales';
import type { DecorateTown } from './contract';

const modules = import.meta.glob<{ default: DecorateTown }>('../modelos/*/navidad.ts');

/** The town's own decorations, if it has them. Failing to load them only leaves the shared ones. */
export async function loadTownDecor(id: string) {
  try {
    const load = modules[`../modelos/${id}/navidad.ts`];
    if (!load) throw new Error('Módulo desconocido');
    const { default: decorate } = await conPlazoOpcional(load);
    if (typeof decorate !== 'function') throw new Error('El módulo no exporta la decoración');
    return decorate;
  } catch (error) {
    console.warn(`Decoración de Navidad de ${id} omitida`, error);
  }
}
