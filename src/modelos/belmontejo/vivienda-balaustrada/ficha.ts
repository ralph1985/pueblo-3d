import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../referencia';

export const ficha = {
  id: 'vivienda-balaustrada',
  nombre: 'Vivienda con balaustrada',
  partes: ['6183811WK5068S_part1'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    fotos:
      'Estimación a ojo o sobre fotografías propias rectificadas del 25 de diciembre de 2026, fuera del repositorio.',
    sinConstancia: 'No consta su procedencia: valor fijado en el código, sin medida documentada.',
  },
  medidas: {
    cotaSuelo: { valor: -2.7, condicion: 'estimada', fuente: 'sinConstancia' },
    cotaAlero: { valor: 3.95, condicion: 'estimada', fuente: 'sinConstancia' },
    pendienteCubierta: { valor: 0.32, condicion: 'estimada', fuente: 'fotos' },
    anchoPorton: { valor: 4.4, condicion: 'estimada', fuente: 'fotos' },
    altoPorton: { valor: 3.15, condicion: 'estimada', fuente: 'fotos' },
    vueloBalcon: { valor: 0.9, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 4300,
} satisfies FichaModelo;
