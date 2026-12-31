import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

export const ficha = {
  id: 'ayuntamiento',
  nombre: 'Ayuntamiento',
  partes: ['4321010VK3242S_part3'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    catastro: 'Catastro INSPIRE BU (partes de edificios)',
    fotos: 'Fotografías de Rafa (31-12-2026), conservadas fuera del repositorio',
  },
  // Metros sobre el umbral de la puerta, y distancias desde la esquina oeste de la fachada a la plaza.
  medidas: {
    zocalo: { valor: 0.95, condicion: 'estimada', fuente: 'fotos' },
    alero: { valor: 6.9, condicion: 'estimada', fuente: 'fotos' },
    aleroTorre: { valor: 10, condicion: 'estimada', fuente: 'fotos' },
    mastil: { valor: 13.8, condicion: 'estimada', fuente: 'fotos' },
    centroInicio: { valor: 12.5, condicion: 'estimada', fuente: 'fotos' },
    centroFin: { valor: 17.6, condicion: 'estimada', fuente: 'fotos' },
    torreInicio: { valor: 24, condicion: 'estimada', fuente: 'fotos' },
    torreFondo: { valor: 4, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 1650,
} satisfies FichaModelo;
