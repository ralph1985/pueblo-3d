import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

export const ficha = {
  id: 'nave-cementerio',
  nombre: 'Nave junto al cementerio',
  partes: ['0001037VK3400S_part1'],
  origen: REFERENCIA,
  estado: 'validado',
  fuentes: {
    catastro: 'Catastro INSPIRE BU (partes de edificios)',
    mds: 'Modelos digitales de superficies del IGN (mds05 y mdsn_e025)',
    fotos: 'Fotografías cedidas por un vecino (hastial este y fachada sur), ajustadas sobre la huella',
  },
  // Cotas en metros sobre el nivel del mar; anchos y posiciones en metros desde la esquina sureste.
  medidas: {
    zocalo: { valor: 886.75, condicion: 'estimada', fuente: 'fotos' },
    aleroSur: { valor: 889.8, condicion: 'estimada', fuente: 'fotos' },
    aleroNorte: { valor: 890.1, condicion: 'estimada', fuente: 'fotos' },
    cumbrera: { valor: 892.1, condicion: 'estimada', fuente: 'fotos' },
    posicionCumbrera: { valor: 9.6, condicion: 'estimada', fuente: 'fotos' },
    basamento: { valor: 882.7, condicion: 'estimada', fuente: 'fotos' },
    portonInicio: { valor: 2.5, condicion: 'estimada', fuente: 'fotos' },
    portonAncho: { valor: 6.8, condicion: 'estimada', fuente: 'fotos' },
    portonDintel: { valor: 887.9, condicion: 'estimada', fuente: 'fotos' },
    cartelInicio: { valor: 5.85, condicion: 'estimada', fuente: 'fotos' },
    cartelAncho: { valor: 3.2, condicion: 'estimada', fuente: 'fotos' },
    cartelBase: { valor: 889.2, condicion: 'estimada', fuente: 'fotos' },
    cartelAlto: { valor: 1.3, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 700,
} satisfies FichaModelo;
