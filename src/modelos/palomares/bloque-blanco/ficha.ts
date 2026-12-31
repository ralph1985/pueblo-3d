import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

export const ficha = {
  id: 'bloque-blanco',
  nombre: 'Bloque blanco de tres plantas',
  partes: ['4322007VK3242S_part2'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    catastro: 'Catastro INSPIRE BU (partes de edificios)',
    fotos: 'Fotografías de Rafa (31-12-2026), conservadas fuera del repositorio',
  },
  medidas: {
    zocalo: { valor: 1.15, condicion: 'estimada', fuente: 'fotos' },
    alero: { valor: 8.8, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 550,
} satisfies FichaModelo;
