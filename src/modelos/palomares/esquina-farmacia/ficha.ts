import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

export const ficha = {
  id: 'esquina-farmacia',
  nombre: 'Casa de la esquina de la farmacia',
  partes: ['4522607VK3242S_part3', '4522607VK3242S_part4'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    catastro: 'Catastro INSPIRE BU (partes de edificios)',
    fotos: 'Fotografías de Rafa (31-12-2026), conservadas fuera del repositorio',
  },
  medidas: {
    alero: { valor: 7, condicion: 'estimada', fuente: 'fotos' },
    balcon: { valor: 3.55, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 1150,
} satisfies FichaModelo;
