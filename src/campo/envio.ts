/** Envío por correo: copia ligera, cuánto cabe en un mensaje, asunto, cuerpo y enlace `mailto:`. */
import type { Ficha } from './lote.ts';

/** Muchos correos rechazan adjuntos de más de 20-25 MB, y al adjuntar crecen un tercio. */
export const MAXIMO = 18_000_000;
/** Un envío es un correo: con más fotos cuesta revisarlo. */
export const MAXIMO_FOTOS = 15;
/** Chrome no comparte más de diez archivos a la vez: nueve fotos y sus datos. */
export const MAXIMO_SUELTAS = 9;
/** Lado mayor y calidad de la copia que viaja por correo. La original no se toca. */
export const LADO = 2500,
  CALIDAD = 0.82;
/** Lo que ocupa cada foto además de la imagen: sus datos y las cabeceras del ZIP. */
const EXTRA = 2_000;

/** El tamaño de la copia: nunca se amplía. */
export function medidas(ancho: number, alto: number, lado = LADO): [number, number] {
  const k = Math.min(1, lado / Math.max(ancho, alto));
  return [Math.round(ancho * k), Math.round(alto * k)];
}

/**
 * Prepara de una en una, en orden, hasta llenar un correo. Las que no caben ni se leen. Siempre entra al menos
 * una: no se queda ninguna sin poder enviarse.
 */
export async function llenarCorreo<T, R extends { bytes: number }>(
  fotos: T[],
  preparar: (foto: T) => Promise<R>,
  cuantas = MAXIMO_FOTOS,
  maximo = MAXIMO,
): Promise<R[]> {
  const caben: R[] = [];
  let ocupado = 0;
  for (const f of fotos) {
    if (caben.length >= cuantas) break;
    const lista = await preparar(f);
    ocupado += lista.bytes + EXTRA;
    if (caben.length && ocupado > maximo) break;
    caben.push(lista);
  }
  return caben;
}

/** Las pendientes; con `todas`, detrás van las ya compartidas para que no quiten el sitio a las nuevas. */
export const porEnviar = <T extends { compartida?: string }>(fichas: T[], todas: boolean): T[] => [
  ...fichas.filter((f) => !f.compartida),
  ...(todas ? fichas.filter((f) => f.compartida) : []),
];

export const contar = (n: number, una = 'foto', varias = `${una}s`) => `${n} ${n === 1 ? una : varias}`;

export function asunto(pueblo: string, fotos: number, respuestas = 0) {
  if (!respuestas) return `Fotos de casas de ${pueblo}: ${contar(fotos)}`;
  const r = contar(respuestas, 'respuesta');
  return fotos ? `Fotos de casas de ${pueblo}: ${contar(fotos)} y ${r}` : `Respuestas sobre ${pueblo}: ${r}`;
}

/** Recuerda adjuntar el archivo: un enlace `mailto:` no puede llevarlo. */
export function enlaceCorreo(direccion: string, titulo: string, archivo: string) {
  const cuerpo = `Hola:\n\nOs mando fotos para mejorar la maqueta.\n\nANTES DE ENVIAR, adjunta el archivo que se ha descargado (suele estar en Descargas):\n${archivo}\n`;
  return `mailto:${direccion}?subject=${encodeURIComponent(titulo)}&body=${encodeURIComponent(cuerpo.replace(/\n/g, '\r\n'))}`;
}

export type Enviada = { ficha: Ficha; datos: Uint8Array<ArrayBuffer>; bytes: number };
