import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

export const ficha = {
  id: 'complejo-deportivo',
  nombre: 'Complejo deportivo y piscina',
  partes: [],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    ortofoto: 'Ortofotografía PNOA máxima actualidad del IGN',
    mds: 'Modelos digitales de superficies del IGN (mds05 y mdsn_e025)',
    fotos: 'Fotografías aportadas, conservadas fuera del repositorio; proporciones interpretadas sin medición',
    codigo: 'No consta la fuente: valor estimado en el código',
  },
  medidas: {
    aleroPabellon: { valor: 899.9, condicion: 'estimada', fuente: 'mds' },
    cumbreraPabellon: { valor: 902.6, condicion: 'estimada', fuente: 'mds' },
    alturaRedPadel: { valor: 0.9, condicion: 'estimada', fuente: 'codigo' },
    alturaMuroLargoFronton: { valor: 7.2, condicion: 'estimada', fuente: 'fotos' },
    alturaMuroCortoFronton: { valor: 5.8, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 780,
} satisfies FichaModelo;
