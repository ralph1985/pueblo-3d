import type { Datos, Edificio } from '../../../datos';
import type { Malla } from '../../../mundo/malla';
import { ajustarCubierta } from '../primitivas';
import { ficha } from './ficha';

const { alero, cumbrera } = ficha.medidas;

export const auxiliarPiscina = (m: Malla, d: Datos, e: Edificio) =>
  ajustarCubierta(m, d, e, [336.6, 187.7], alero.valor, cumbrera.valor, '#d3c3a9', '#ad785f', true);
