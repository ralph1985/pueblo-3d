import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

export const ficha = {
  id: 'plaza-toros',
  nombre: 'Plaza de toros',
  partes: ['4718001VK3241N_part2'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    catastro: 'Catastro INSPIRE BU (partes de edificios)',
    ortofoto: 'Ortofotografía PNOA máxima actualidad del IGN',
    mds: 'Modelos digitales de superficies del IGN (mds05 y mdsn_e025)',
    fotos: 'Fotografías aportadas, conservadas fuera del repositorio; proporciones interpretadas sin medición',
  },
  medidas: {
    radioExterior: { valor: 19.3, condicion: 'verificada', fuente: 'catastro' },
    radioRuedo: { valor: 13.55, condicion: 'estimada', fuente: 'ortofoto' },
    cotaRuedo: { valor: 895, condicion: 'verificada', fuente: 'mds' },
    cotaRemate: { valor: 899, condicion: 'estimada', fuente: 'mds' },
    gradas: { valor: 7, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 4700,
} satisfies FichaModelo;
