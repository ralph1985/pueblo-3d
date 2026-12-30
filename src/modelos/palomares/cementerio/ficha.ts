import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

export const ficha = {
  id: 'cementerio',
  nombre: 'Cementerio',
  partes: ['16157A51605191_part1', '16157A51605191_part2', '16157A51605191_part3'],
  origen: REFERENCIA,
  estado: 'validado',
  fuentes: {
    catastro: 'Catastro INSPIRE BU (partes de edificios)',
    mds: 'Modelo digital de superficies normalizado de vegetación del IGN (mdsn_v025)',
    ortofoto: 'Ortofotografía PNOA máxima actualidad del IGN',
    fotos: 'Fotografía lejana y a contraluz cedida por un vecino (lado norte)',
  },
  // Alturas en metros sobre el terreno.
  medidas: {
    tapia: { valor: 2.2, condicion: 'estimada', fuente: 'fotos' },
    aleroBajo: { valor: 2.6, condicion: 'estimada', fuente: 'fotos' },
    aleroAlto: { valor: 3.9, condicion: 'estimada', fuente: 'fotos' },
    chimenea: { valor: 4.4, condicion: 'estimada', fuente: 'fotos' },
    casetaAlero: { valor: 3.1, condicion: 'estimada', fuente: 'fotos' },
    casetaCumbrera: { valor: 3.9, condicion: 'estimada', fuente: 'fotos' },
    cipresMayor: { valor: 12, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 1100,
} satisfies FichaModelo;
