import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

export const ficha = {
  id: 'iglesia',
  nombre: 'Iglesia de Nuestra Señora de la Asunción',
  partes: ['4323502VK3242S_part1', '4323502VK3242S_part2'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    catastro: 'Catastro INSPIRE BU (partes de edificios)',
    mdsn: 'Modelo digital de superficie normalizado de edificación del IGN (mdsn_e025, 2,5 m) sumado al MDT de la escena',
    fotos: 'Fotografías aportadas, conservadas fuera del repositorio; proporciones interpretadas sin medición',
    codigo: 'No consta la fuente: valor estimado en el código',
  },
  medidas: {
    cima: { valor: 23.842, condicion: 'estimada', fuente: 'mdsn' },
    alero: { valor: 10.55, condicion: 'estimada', fuente: 'codigo' },
    radioArcoPortada: { valor: 3.02, condicion: 'estimada', fuente: 'fotos' },
    vueloPortada: { valor: 1.2, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 6000,
} satisfies FichaModelo;
