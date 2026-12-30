import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

export const ficha = {
  id: 'nave-este',
  nombre: 'Nave al este del camino',
  partes: ['4818602VK3241N_part1'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    catastro: 'Catastro INSPIRE BU (partes de edificios)',
    mds: 'Modelos digitales de superficies del IGN (mds05 y mdsn_e025)',
    ortofoto: 'Ortofotografía PNOA máxima actualidad del IGN',
  },
  medidas: {
    alero: { valor: 899.9, condicion: 'estimada', fuente: 'mds' },
    cumbrera: { valor: 902.4, condicion: 'estimada', fuente: 'mds' },
  },
  maxTriangulos: 20,
} satisfies FichaModelo;
