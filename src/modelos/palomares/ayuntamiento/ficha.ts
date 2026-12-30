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
    fotos: 'Fotografías aportadas, conservadas fuera del repositorio; proporciones interpretadas sin medición',
  },
  medidas: {
    alturaFachada: { valor: 6.1, condicion: 'estimada', fuente: 'fotos' },
    alturaTorre: { valor: 9.7, condicion: 'estimada', fuente: 'fotos' },
    alturaCumbreTorre: { valor: 10.15, condicion: 'estimada', fuente: 'fotos' },
    alturaMastil: { valor: 11.6, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 140,
} satisfies FichaModelo;
