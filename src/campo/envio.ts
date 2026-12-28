/** Envío de las fotos por correo: reparto en varios mensajes, asunto, cuerpo y enlace `mailto:`. */
import type { Ficha } from './lote.ts';

/** Muchos correos rechazan adjuntos de más de 20-25 MB, y al adjuntar crecen un tercio. */
export const MAXIMO = 18_000_000;
/** Chrome no comparte más de diez archivos a la vez: nueve fotos y sus datos. */
export const MAXIMO_SUELTAS = 9;
/** Lo que ocupa cada foto además de la imagen: sus datos y las cabeceras del ZIP. */
const EXTRA = 2_000;

/** Reparte en orden. Una foto mayor que el máximo va sola: no se descarta ninguna. */
export function repartir<T extends { bytes: number }>(fotos: T[], maximo = MAXIMO, cuantas = Infinity): T[][] {
  const grupos: T[][] = [];
  let ocupado = 0;
  for (const f of fotos) {
    const grupo = grupos.at(-1), pesa = f.bytes + EXTRA;
    if (grupo && ocupado + pesa <= maximo && grupo.length < cuantas) { grupo.push(f); ocupado += pesa; }
    else { grupos.push([f]); ocupado = pesa; }
  }
  return grupos;
}

export const porEnviar = (fichas: Ficha[], todas: boolean) => todas ? fichas : fichas.filter((f) => !f.compartida);

const contar = (n: number) => `${n} ${n === 1 ? 'foto' : 'fotos'}`;

export const asunto = (pueblo: string, fotos: number, parte: number, total: number) =>
  `Fotos de casas de ${pueblo}: ${contar(fotos)}${total > 1 ? ` (correo ${parte} de ${total})` : ''}`;

/** Recuerda adjuntar el archivo: un enlace `mailto:` no puede llevarlo. */
export function enlaceCorreo(direccion: string, titulo: string, archivo: string) {
  const cuerpo = `Hola:\n\nOs mando fotos para mejorar la maqueta.\n\nANTES DE ENVIAR, adjunta el archivo que se ha descargado (suele estar en Descargas):\n${archivo}\n`;
  return `mailto:${direccion}?subject=${encodeURIComponent(titulo)}&body=${encodeURIComponent(cuerpo.replace(/\n/g, '\r\n'))}`;
}
