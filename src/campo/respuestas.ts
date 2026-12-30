/** Respuestas sobre muros y notas de otros sitios: se guardan en el móvil y viajan con las fotos. */
import type { OrigenEscena } from '../geografia.ts';
import { coordenadas } from './lote.ts';

export const FORMATO_RESPUESTAS = 1;

export const RESPUESTAS = {
  'no-existe': 'No existe',
  distinto: 'Es distinto',
  bien: 'Está bien',
  falta: 'Falta un muro',
} as const;
export const MATERIALES = {
  piedra: 'Muro de piedra',
  encalada: 'Muro pintado o enfoscado',
  malla: 'Valla metálica',
  verja: 'Verja o barandilla',
  otro: 'Otra cosa',
} as const;
export const CATEGORIAS = {
  parque: 'Parque o zona verde',
  arbol: 'Árbol',
  mobiliario: 'Banco, farola u otro mueble',
  calle: 'Calle o acera',
  otro: 'Otra cosa',
} as const;

export type Lugar = { x: number; z: number; lat: number; lon: number };
export type Respuesta = {
  id: string;
  municipio: string;
  fecha: string;
  nota: string;
  /** Dónde se tocó en la maqueta o, sin toque, desde dónde se miraba. */
  punto: Lugar;
  compartida?: string;
} & (
  | {
      tipo: 'muro';
      respuesta: keyof typeof RESPUESTAS;
      /** `tapia`: un muro dibujado. `contencion`: uno de contención junto a la calle, sin línea propia. */
      clase: 'tapia' | 'contencion' | null;
      linea: number[];
      geo: number[][];
      material?: keyof typeof MATERIALES;
    }
  | { tipo: 'punto'; categoria: keyof typeof CATEGORIAS }
);

export const lugar = (origen: OrigenEscena, x: number, z: number): Lugar => ({
  x: Math.round(x * 100) / 100,
  z: Math.round(z * 100) / 100,
  ...coordenadas(origen, x, z),
});

export const geoDe = (origen: OrigenEscena, linea: number[]) =>
  Array.from({ length: linea.length / 2 }, (_, i) => {
    const { lat, lon } = coordenadas(origen, linea[i * 2], linea[i * 2 + 1]);
    return [lat, lon];
  });

export const idNuevo = (fecha = new Date(), azar = Math.random()) =>
  `${fecha.toISOString().replace(/\D/g, '').slice(0, 17)}-${Math.floor(azar * 0x10000)
    .toString(16)
    .padStart(4, '0')}`;

/**
 * Las pendientes que caben en este correo: una con fotos pendientes solo va si van todas, para que la
 * respuesta no se dé por enviada sin su foto.
 */
export function respuestasDelEnvio<R extends { id: string; compartida?: string }>(
  respuestas: R[],
  fotos: { id: string; respuesta?: string; compartida?: string }[],
  elegidas: { id: string }[],
  todas = false,
): R[] {
  const van = new Set(elegidas.map((f) => f.id));
  return respuestas.filter(
    (r) => (todas || !r.compartida) && fotos.every((f) => f.respuesta !== r.id || !!f.compartida || van.has(f.id)),
  );
}
