import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

export const ficha = {
  id: 'edificio-arcos',
  nombre: 'Edificio verde de los arcos',
  partes: ['4421002VK3242S_part4', '4421002VK3242S_part5'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    catastro: 'Catastro INSPIRE BU (partes de edificios)',
    fotos: 'Fotografías de Rafa (31-12-2026), conservadas fuera del repositorio',
  },
  medidas: {
    soportal: { valor: 3.2, condicion: 'estimada', fuente: 'fotos' },
    plantaMedia: { valor: 6.2, condicion: 'estimada', fuente: 'fotos' },
    alero: { valor: 9.3, condicion: 'estimada', fuente: 'fotos' },
    fondoSoportal: { valor: 1.6, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 900,
} satisfies FichaModelo;
