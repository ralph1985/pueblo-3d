import type { FichaModelo } from '../ficha';
import { REFERENCIA } from '../primitivas';

const m = (valor: number) => ({ valor, condicion: 'estimada' as const, fuente: 'fotos' });

export const ficha = {
  id: 'ermita',
  nombre: 'Ermita y su explanada',
  partes: ['16157A51705405_part1'],
  origen: REFERENCIA,
  estado: 'experimental',
  fuentes: {
    catastro: 'Catastro INSPIRE BU (partes de edificios)',
    orto: 'Ortofoto PNOA (explanada, anexo y arbolado)',
    fotos: 'Fotografías de Rafa (31-12-2026), conservadas fuera del repositorio',
  },
  // Metros sobre el solado.
  medidas: {
    alero: m(4.7),
    cumbrera: m(6),
    espadana: m(8),
    porcheAlero: m(3.2),
    porcheCubierta: m(4.1),
    grada: m(0.45),
    murete: m(0.6),
    verja: m(1.6),
    anexo: m(2.8),
  },
  maxTriangulos: 1500,
} satisfies FichaModelo;
