/** ZIP sin compresión (los JPEG ya van comprimidos). Sin ZIP64: hasta 4 GiB y 65 535 archivos. */
export type Entrada = { nombre: string; datos: () => Promise<Uint8Array<ArrayBuffer>> };

const TABLA = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
export function crc32(datos: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < datos.length; i++) c = TABLA[(c ^ datos[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Campos en orden: [bytes que ocupa, valor]. */
function registro(campos: [2 | 4, number][]) {
  const v = new DataView(new ArrayBuffer(campos.reduce((n, [b]) => n + b, 0)));
  let i = 0;
  for (const [b, x] of campos) {
    if (b === 2) v.setUint16(i, x, true);
    else v.setUint32(i, x, true);
    i += b;
  }
  return new Uint8Array(v.buffer);
}

/** Fecha y hora locales en el formato de MS-DOS que usa el ZIP. */
function fechaDos(d: Date): [number, number] {
  return [
    (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    (Math.max(0, d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  ];
}

export async function crearZip(entradas: Entrada[], fecha = new Date()): Promise<Blob> {
  if (entradas.length > 0xffff) throw new Error('Demasiados archivos para un ZIP');
  const [hora, dia] = fechaDos(fecha);
  const partes: Blob[] = [],
    indice: Uint8Array<ArrayBuffer>[] = [];
  let posicion = 0;
  // De uno en uno: con todas las fotos a la vez en memoria, el móvil cierra la pestaña.
  for (const e of entradas) {
    const nombre = new TextEncoder().encode(e.nombre),
      datos = await e.datos(),
      crc = crc32(datos);
    // Comunes a la cabecera del archivo y a la del índice. 0x0800: nombres en UTF-8.
    const comunes: [2 | 4, number][] = [
      [2, 20],
      [2, 0x0800],
      [2, 0],
      [2, hora],
      [2, dia],
      [4, crc],
      [4, datos.length],
      [4, datos.length],
      [2, nombre.length],
      [2, 0],
    ];
    const cabecera = registro([[4, 0x04034b50], ...comunes]);
    indice.push(
      registro([[4, 0x02014b50], [2, 20], ...comunes, [2, 0], [2, 0], [2, 0], [4, 0], [4, posicion]]),
      nombre,
    );
    partes.push(new Blob([cabecera, nombre, datos]));
    posicion += cabecera.length + nombre.length + datos.length;
    if (posicion > 0xf0000000) throw new Error('El lote es demasiado grande para un ZIP');
  }
  const largo = indice.reduce((n, p) => n + p.length, 0);
  const fin = registro([
    [4, 0x06054b50],
    [2, 0],
    [2, 0],
    [2, entradas.length],
    [2, entradas.length],
    [4, largo],
    [4, posicion],
    [2, 0],
  ]);
  return new Blob([...partes, ...indice, fin], { type: 'application/zip' });
}
