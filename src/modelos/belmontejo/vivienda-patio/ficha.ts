import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../referencia';

export const ficha = {
  id: 'vivienda-patio',
  nombre: 'Vivienda de ladrillo con patio',
  partes: ['6083010WK5068N_part1', '6083010WK5068N_part2', '6083010WK5068N_part3'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    fotos:
      'Estimación a ojo o sobre fotografías propias rectificadas del 25 de diciembre de 2026, fuera del repositorio.',
    sinConstancia: 'No consta su procedencia: valor fijado en el código, sin medida documentada.',
  },
  medidas: {
    cotaSuelo: { valor: -11.2, condicion: 'estimada', fuente: 'sinConstancia' },
    alturaAlero: { valor: 3.2, condicion: 'estimada', fuente: 'fotos' },
    pendienteCubierta: { valor: 0.3, condicion: 'estimada', fuente: 'fotos' },
    pendienteAla: { valor: 0.16, condicion: 'estimada', fuente: 'fotos' },
    alturaZocalo: { valor: 0.65, condicion: 'estimada', fuente: 'fotos' },
    alturaVerja: { valor: 1.05, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 4900,
} satisfies FichaModelo;
