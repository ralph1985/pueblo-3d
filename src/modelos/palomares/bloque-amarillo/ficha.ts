import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

export const ficha = {
  id: 'bloque-amarillo',
  nombre: 'Bloque amarillo de la biblioteca',
  partes: ['4422002VK3242S_part1', '4422002VK3242S_part2', '4422003VK3242S_part2'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    catastro: 'Catastro INSPIRE BU (partes de edificios)',
    fotos: 'Fotografías de Rafa (31-12-2026), conservadas fuera del repositorio',
  },
  medidas: {
    zocalo: { valor: 0.9, condicion: 'estimada', fuente: 'fotos' },
    cambioColor: { valor: 3.3, condicion: 'estimada', fuente: 'fotos' },
    alero: { valor: 6.7, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 1200,
} satisfies FichaModelo;
