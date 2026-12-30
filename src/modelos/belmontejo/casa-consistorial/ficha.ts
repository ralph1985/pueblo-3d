import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../referencia';

export const ficha = {
  id: 'casa-consistorial',
  nombre: 'Casa Consistorial y consultorio',
  partes: ['6183022WK5068S_part1'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    mdsn: 'Alero del MDSn PNOA-LiDAR (IGN/CNIG), recogido también en el inventario.',
    fotos:
      'Medida estimada sobre tres fotografías propias rectificadas del 25 de diciembre de 2026, fuera del repositorio.',
    aleros: 'Cubierta a cuatro aguas y cumbrera interpretadas a partir de los aleros.',
    sinConstancia: 'No consta su procedencia: valor fijado en el código, sin medida documentada.',
  },
  medidas: {
    cotaAlero: { valor: 855.6, condicion: 'verificada', fuente: 'mdsn' },
    cotaAcera: { valor: 848.9, condicion: 'estimada', fuente: 'sinConstancia' },
    alzaCumbrera: { valor: 1.95, condicion: 'estimada', fuente: 'aleros' },
    retiroCumbrera: { valor: 5.2, condicion: 'estimada', fuente: 'aleros' },
    vueloAlero: { valor: 0.5, condicion: 'estimada', fuente: 'sinConstancia' },
    anchoPuerta: { valor: 1.5, condicion: 'estimada', fuente: 'fotos' },
    alturaCimaPuerta: { valor: 2.42, condicion: 'estimada', fuente: 'fotos' },
    alturaPisoBalcon: { valor: 3.9, condicion: 'estimada', fuente: 'fotos' },
    alturaCimaBalcon: { valor: 6.3, condicion: 'estimada', fuente: 'fotos' },
    vueloBalconPortada: { valor: 0.5, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 4400,
} satisfies FichaModelo;
