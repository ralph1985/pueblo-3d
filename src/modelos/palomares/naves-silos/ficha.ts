import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

const m = (valor: number) => ({ valor, condicion: 'estimada' as const, fuente: 'fotos' });

export const ficha = {
  id: 'naves-silos',
  nombre: 'Naves agrícolas y silos del noroeste',
  partes: [
    '4223401VK3242S_part1',
    '4223401VK3242S_part2',
    '16157A51605143_part1',
    '16157A51605143_part2',
    '16157A51605143_part3',
  ],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    catastro: 'Catastro INSPIRE BU (partes de edificios)',
    orto: 'Ortofoto PNOA (cubiertas y lucernarios)',
    fotos: 'Fotografías de Rafa (31-12-2026), conservadas fuera del repositorio',
  },
  // Metros sobre el pie de cada construcción.
  medidas: {
    bovedaZocalo: m(4.8),
    bovedaArranque: m(6.8),
    bovedaClave: m(10.6),
    dosAguasZocalo: m(5.4),
    dosAguasAlero: m(7.2),
    dosAguasCumbrera: m(9.2),
    grisZocalo: m(4.2),
    grisAlero: m(6.2),
    grisCumbrera: m(8.3),
    siloMayor: m(15.2),
    siloMenor: m(14.2),
    siloCono: m(1.6),
    elevador: m(22),
    muro: m(5.2),
  },
  maxTriangulos: 1300,
} satisfies FichaModelo;
