import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

export const ficha = {
  id: 'auxiliar-piscina',
  nombre: 'Edificio auxiliar de la piscina',
  partes: ['4718001VK3241N_part1'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    catastro: 'Catastro INSPIRE BU (partes de edificios)',
    mds: 'Modelos digitales de superficies del IGN (mds05 y mdsn_e025)',
    ortofoto: 'Ortofotografía PNOA máxima actualidad del IGN',
  },
  medidas: {
    alero: { valor: 898, condicion: 'estimada', fuente: 'mds' },
    cumbrera: { valor: 900, condicion: 'estimada', fuente: 'mds' },
  },
  maxTriangulos: 20,
} satisfies FichaModelo;
