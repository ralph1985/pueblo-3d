import type { FichaModelo } from '../ficha';

export const ficha = {
  id: 'fuente-plaza-coso',
  nombre: 'Fuente de la Plaza del Coso',
  partes: [],
  origen: { lat: 39.946244, lon: -2.598720, alt: 884.5 },
  estado: 'experimental',
  fuentes: {
    ortofoto: 'Ortofotografía PNOA máxima actualidad del IGN',
    fotos: 'Fotografías aportadas, conservadas fuera del repositorio; proporciones interpretadas sin medición',
  },
  medidas: {
    radio: { valor: 1.8, condicion: 'estimada', fuente: 'fotos' },
    altoVaso: { valor: 0.35, condicion: 'estimada', fuente: 'fotos' },
    altoPilar: { valor: 1.05, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 420,
} satisfies FichaModelo;
