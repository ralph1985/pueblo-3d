import type { Datos, Edificio } from '../../../datos';
import type { Malla } from '../../../mundo/malla';
import { ajustarCubierta } from '../primitivas';
import { ficha } from './ficha';

const { alero, cumbrera } = ficha.medidas;

export const naveEste = (m: Malla, d: Datos, e: Edificio) =>
  ajustarCubierta(m, d, e, [420.45, 213.6], alero.valor, cumbrera.valor, '#aaa59a', '#a7acac');
