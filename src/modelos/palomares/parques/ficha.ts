import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

export const ficha = {
  id: 'parques',
  nombre: 'Parques y jardines',
  partes: [],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    fotos: 'Fotografías de Rafa (31-12-2026), conservadas fuera del repositorio; alturas interpretadas a ojo',
    ortofoto: 'Ortofotografía PNOA máxima actualidad del IGN: contornos, setos y copas',
  },
  // Alturas en metros sobre el terreno.
  medidas: {
    murete: { valor: 0.7, condicion: 'estimada', fuente: 'fotos' },
    seto: { valor: 1.15, condicion: 'estimada', fuente: 'fotos' },
    caseta: { valor: 2.4, condicion: 'estimada', fuente: 'fotos' },
    marquesina: { valor: 2.5, condicion: 'estimada', fuente: 'fotos' },
    torreElectrica: { valor: 10, condicion: 'estimada', fuente: 'fotos' },
    cipresPlaza: { valor: 14, condicion: 'estimada', fuente: 'fotos' },
    chopo: { valor: 15, condicion: 'estimada', fuente: 'fotos' },
    arbolGrande: { valor: 12, condicion: 'estimada', fuente: 'fotos' },
  },
  maxTriangulos: 16000,
} satisfies FichaModelo;
