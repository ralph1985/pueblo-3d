import { crearAlmacen } from '../almacen';
import type { Respuesta } from './respuestas';

export type Modo = 'casa' | 'muro' | 'otro';
/** Lo tocado en modo muro: un tramo dibujado, uno de contención o un sitio sin muro. */
export type Seleccion =
  | { clase: 'tapia'; muro: number; s: number; largo: number | null; x: number; z: number }
  | { clase: 'contencion' | null; x: number; z: number };

/** Casa elegida: la que se tiene delante o, si se ha tocado una, esa. */
const almacen = crearAlmacen<{
  delante?: string;
  tocada?: string;
  modo: Modo;
  muro?: Seleccion;
  punto?: { x: number; z: number };
  respuestas: Respuesta[];
  /** Respuesta que espera su foto: hasta hacerla o cancelar, la cámara está abierta. */
  fotoDe?: string;
}>({ modo: 'casa', respuestas: [] });
export const getCasa = almacen.leer,
  setCasa = almacen.poner,
  useCasa = almacen.usar;
