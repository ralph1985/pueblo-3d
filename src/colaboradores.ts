/**
 * Los vecinos que piden salir en los créditos. El nombre viaja en el lote; la lista aprobada va en `colaboradores`
 * de config.json. Lo usan el visor, el build (vite.config.ts) y `validate:models`.
 */

/** Cabe un nombre con dos apellidos. */
export const LARGO_NOMBRE = 40;
/** Más que de sobra para un pueblo: solo para que un error no meta un archivo entero. */
const MAXIMO = 300;
/** Saltos de línea, tabuladores y demás controles, y las marcas invisibles que cambian el sentido del texto. */
const INVISIBLES = /[\p{Cc}\p{Zl}\p{Zp}\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/gu;

/** Lo que se escribe en el móvil, listo para mandar: una sola línea, sin `<` ni `>`, recortada. Puede quedar vacío. */
export function limpiarNombre(texto: string): string {
  const limpio = texto.replace(INVISIBLES, ' ').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim();
  // Sin partir por la mitad un carácter de dos unidades, como un emoji.
  return limpio
    .slice(0, LARGO_NOMBRE)
    .replace(/[\ud800-\udbff]$/, '')
    .trim();
}

const fallar = (mensaje: string): never => {
  throw new Error(`config.json "colaboradores": ${mensaje}`);
};

export function validarColaboradores(v: unknown): string[] {
  if (!Array.isArray(v) || v.length > MAXIMO) fallar(`debe ser una lista de ${MAXIMO} nombres como mucho`);
  const vistos = new Set<string>();
  for (const nombre of v as unknown[]) {
    if (typeof nombre !== 'string' || !nombre || nombre !== limpiarNombre(nombre)) {
      fallar(
        `cada nombre es un texto de 1 a ${LARGO_NOMBRE} caracteres, en una línea, sin «<» ni «>» ni espacios de más: ${JSON.stringify(nombre)}`,
      );
    }
    const clave = (nombre as string).normalize('NFC').toLocaleLowerCase('es');
    if (vistos.has(clave)) fallar(`nombre repetido: ${nombre}`);
    vistos.add(clave);
  }
  return v as string[];
}

/** En orden alfabético español, sin tocar la lista original. */
export const ordenarColaboradores = (nombres: readonly string[] = []) =>
  [...nombres].sort(new Intl.Collator('es', { sensitivity: 'base' }).compare);
