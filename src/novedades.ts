/** Lo que la web enseña de CHANGELOG.md (formato Keep a Changelog en español). */
export type Entrada = { version: string; fecha: string; secciones: { nombre: string; elementos: string[] }[] };

const VISIBLES = ['Añadido', 'Cambiado', 'Corregido', 'Eliminado'];

export function leerNovedades(texto: string): Entrada[] {
  const entradas: Entrada[] = [];
  let entrada: Entrada | undefined, seccion: Entrada['secciones'][number] | undefined;
  for (const linea of texto.split(/\r?\n/)) {
    if (linea.startsWith('## ')) {
      // «Sin publicar» no lleva fecha: se queda fuera, con todo lo que cuelgue de ella.
      const v = /^## \[([^\]]+)\] - (\d{4}-\d{2}-\d{2})\s*$/.exec(linea);
      entrada = v ? { version: v[1], fecha: v[2], secciones: [] } : undefined;
      seccion = undefined;
      if (entrada) entradas.push(entrada);
    } else if (linea.startsWith('### ')) {
      const nombre = linea.slice(4).trim();
      seccion = entrada && VISIBLES.includes(nombre) ? { nombre, elementos: [] } : undefined;
      if (seccion) entrada!.secciones.push(seccion);
    } else if (linea.startsWith('- ')) {
      seccion?.elementos.push(linea.slice(2).trim());
    }
  }
  for (const e of entradas) e.secciones = e.secciones.filter((s) => s.elementos.length);
  return entradas.filter((e) => e.secciones.length);
}
