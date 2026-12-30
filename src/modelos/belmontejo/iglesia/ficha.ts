import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../referencia';

export const ficha = {
  id: 'iglesia-asuncion',
  nombre: 'Iglesia de la Asunción',
  partes: ['6185602WK5068N_part1', '6185602WK5068N_part2'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    mdsn: 'Interpretación de muestras PNOA-LiDAR (MDSn de 2,5 m y MDS de 5 m, IGN/CNIG, CC BY 4.0); incertidumbre del orden del metro o mayor.',
    fotos: 'Estimación visual sobre fotografías consultadas como referencia, fuera del repositorio.',
    sinConstancia: 'No consta su procedencia: valor fijado en el código, sin medida documentada.',
  },
  medidas: {
    cotaCumbreraNave: { valor: 886.6, condicion: 'estimada', fuente: 'mdsn' },
    cotaCrestaSaliente: { valor: 886.1, condicion: 'estimada', fuente: 'mdsn' },
    cotaAleroSaliente: { valor: 883.2, condicion: 'estimada', fuente: 'sinConstancia' },
    cotaAleroTorre: { valor: 887.9, condicion: 'estimada', fuente: 'mdsn' },
    cotaCumbreraTorre: { valor: 889.6, condicion: 'estimada', fuente: 'mdsn' },
    pendienteFaldonNorte: { valor: 0.29, condicion: 'estimada', fuente: 'fotos' },
    pendienteFaldonSur: { valor: 0.31, condicion: 'estimada', fuente: 'fotos' },
    pendienteFaldonCabecera: { valor: 0.35, condicion: 'estimada', fuente: 'fotos' },
    anchoPortada: { valor: 1.65, condicion: 'estimada', fuente: 'fotos' },
    altoCimaPortada: { valor: 2.64, condicion: 'estimada', fuente: 'fotos' },
    anchoContrafuerte: { valor: 0.93, condicion: 'estimada', fuente: 'fotos' },
    salidaContrafuerte: { valor: 1.23, condicion: 'estimada', fuente: 'fotos' },
    anchoContrafuerteEsquina: { valor: 1.35, condicion: 'estimada', fuente: 'fotos' },
    salidaContrafuerteEsquina: { valor: 1.65, condicion: 'estimada', fuente: 'fotos' },
    bajoAleroContrafuerte: { valor: 0.66, condicion: 'estimada', fuente: 'fotos' },
    anchoArcoCampanas: { valor: 1.2, condicion: 'estimada', fuente: 'fotos' },
    altoVarilla: { valor: 0.62, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 950,
} satisfies FichaModelo;
