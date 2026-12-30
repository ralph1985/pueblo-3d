// Referencia versionada en JSON. Solo se escribe por orden explícita y nunca en CI.
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ORDEN = 'ACTUALIZAR_REFERENCIAS';

/** Lista `ruta.del.campo: antes -> ahora` de todo lo que no coincide. */
export function diferencias(antes, ahora, ruta = '', salida = []) {
  if (antes === ahora) return salida;
  if (antes && ahora && typeof antes === 'object' && typeof ahora === 'object') {
    for (const k of new Set([...Object.keys(antes), ...Object.keys(ahora)])) {
      diferencias(antes[k], ahora[k], ruta ? `${ruta}.${k}` : k, salida);
    }
  } else {
    const texto = (v) => (v === undefined ? '(no existe)' : JSON.stringify(v).slice(0, 120));
    salida.push(`${ruta}: ${texto(antes)} -> ${texto(ahora)}`);
  }
  return salida;
}

// JSON indentado, con las listas de valores simples en una línea.
const formatear = (valor) =>
  JSON.stringify(valor, null, 2).replace(/\[[^[\]{}]*\]/g, (lista) =>
    lista.replace(/\n\s*/g, ' ').replace(/^\[ /, '[').replace(/ \]$/, ']'),
  );

function revision(cwd) {
  try {
    const git = (...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    // Las rutas vigiladas son relativas a la raíz, no a la carpeta de la referencia.
    const raiz = git('rev-parse', '--show-toplevel');
    const cambios = git('-C', raiz, 'status', '--porcelain', '--', 'src', 'config.json', 'public/data', 'municipios');
    return { sha: git('rev-parse', 'HEAD'), conCambios: cambios !== '' };
  } catch {
    return null;
  }
}

export async function comprobarReferencia(archivo, actual, entorno = process.env) {
  const ruta = archivo instanceof URL ? fileURLToPath(archivo) : archivo;
  const ahora = JSON.parse(JSON.stringify(actual));
  if (entorno[ORDEN] === '1') {
    if (entorno.CI) throw new Error('Las referencias no se actualizan en CI');
    await mkdir(dirname(ruta), { recursive: true });
    await writeFile(ruta, `${formatear({ registro: revision(dirname(ruta)), ...ahora })}\n`);
    return;
  }
  let guardado;
  try {
    guardado = JSON.parse(await readFile(ruta, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    throw new Error(`Falta la referencia ${ruta}. Créala con ${ORDEN}=1 y revísala.`, { cause: error });
  }
  // `registro` es informativo: de qué revisión salió la referencia.
  delete guardado.registro;
  const cambios = diferencias(guardado, ahora);
  if (cambios.length) {
    throw new Error(`El modelo difiere de ${ruta} en ${cambios.length} campos:\n${cambios.slice(0, 60).join('\n')}`);
  }
}
