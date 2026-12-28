import { crearAlmacen } from '../almacen';

/** Casa elegida: la que se tiene delante o, si se ha tocado una, esa. */
const almacen = crearAlmacen<{ delante?: string; tocada?: string }>({});
export const getCasa = almacen.leer, setCasa = almacen.poner, useCasa = almacen.usar;
