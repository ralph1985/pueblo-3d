import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../referencia';

export const ficha = {
  id: 'vivienda-porche',
  nombre: 'Vivienda encalada con porche',
  partes: ['6083004WK5068S_part1', '6083004WK5068S_part2', '6083004WK5068S_part3'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    fotos:
      'Estimación a ojo o sobre fotografías propias rectificadas del 25 de diciembre de 2026, fuera del repositorio.',
    sinConstancia: 'No consta su procedencia: valor fijado en el código, sin medida documentada.',
  },
  medidas: {
    cotaSuelo: { valor: -11.7, condicion: 'estimada', fuente: 'sinConstancia' },
    alturaAlero: { valor: 4, condicion: 'estimada', fuente: 'fotos' },
    pendienteCubierta: { valor: 0.28, condicion: 'estimada', fuente: 'fotos' },
    alturaPorche: { valor: 0.75, condicion: 'estimada', fuente: 'fotos' },
    alturaZocalo: { valor: 1.55, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 4500,
} satisfies FichaModelo;
