import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (ruta) => readFileSync(new URL(`../../${ruta}`, import.meta.url), 'utf8');
const SECCIONES = ['Añadido', 'Cambiado', 'Corregido', 'Eliminado', 'Interno'];
const VERSION = /^## \[(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)\] - (\d{4}-\d{2}-\d{2})$/;

const fechaReal = (f) => {
  const d = new Date(`${f}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(f);
};
const posterior = (a, b) => {
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
};

/** En SemVer sube una sola parte, de uno en uno, y las de su derecha vuelven a cero. */
const saltoSemver = ([a, b, c], [x, y, z]) =>
  (a === x + 1 && !b && !c) || (a === x && b === y + 1 && !c) || (a === x && b === y && c === z + 1);

/** Devuelve los incumplimientos del formato y las versiones publicadas, de arriba abajo. */
function revisar(texto) {
  const errores = [],
    versiones = [];
  const lineas = texto.split(/\r?\n/);
  let bloque = null,
    seccion = null,
    pendientes = 0;
  if (lineas[0] !== '# Novedades') errores.push('título');
  const cerrarSeccion = () => {
    if (seccion && !seccion.elementos) errores.push(`sección vacía: ${seccion.nombre}`);
    seccion = null;
  };
  const cerrarBloque = () => {
    cerrarSeccion();
    if (bloque?.publicada && !bloque.secciones.size) errores.push('versión sin elementos');
  };
  for (const [i, linea] of lineas.entries()) {
    if (i === 0 || !linea.trim()) continue;
    const donde = `línea ${i + 1}`;
    if (linea.startsWith('## ')) {
      cerrarBloque();
      const m = VERSION.exec(linea);
      if (linea === '## [Sin publicar]') {
        if (pendientes++ || versiones.length) errores.push(`${donde}: Sin publicar va una vez y primero`);
      } else if (m) {
        const v = { numero: m.slice(1, 4).map(Number), version: m.slice(1, 4).join('.'), fecha: m[4] };
        const anterior = versiones.at(-1);
        if (!fechaReal(v.fecha)) errores.push(`${donde}: fecha imposible`);
        if (anterior && !posterior(anterior.numero, v.numero)) errores.push(`${donde}: versiones desordenadas`);
        else if (anterior && !saltoSemver(anterior.numero, v.numero))
          errores.push(`${donde}: salto no válido en SemVer`);
        if (anterior && anterior.fecha < v.fecha) errores.push(`${donde}: fechas desordenadas`);
        versiones.push(v);
      } else errores.push(`${donde}: encabezado no válido`);
      bloque = { publicada: !!m, secciones: new Set() };
    } else if (!bloque) {
      if (/^(#|- )/.test(linea)) errores.push(`${donde}: la introducción es solo texto`);
    } else if (linea.startsWith('### ')) {
      cerrarSeccion();
      const nombre = linea.slice(4);
      if (!SECCIONES.includes(nombre)) errores.push(`${donde}: sección no permitida`);
      if (bloque.secciones.has(nombre)) errores.push(`${donde}: sección repetida`);
      bloque.secciones.add(nombre);
      seccion = { nombre, elementos: 0 };
    } else if (!seccion || !/^- \S/.test(linea)) {
      errores.push(`${donde}: solo elementos de una línea dentro de una sección`);
    } else {
      seccion.elementos++;
      const llano = linea.slice(2).replace(/`[^`]+`/g, '');
      if (/`|\*|__|\]\(|\]\[|<[a-z/]|https?:\/\/|^[-#>] /i.test(llano)) errores.push(`${donde}: marcado no permitido`);
      if (llano.includes('—')) errores.push(`${donde}: raya larga`);
      if (seccion.nombre !== 'Interno' && /#\d|\bPR\b/.test(llano)) errores.push(`${donde}: referencia a una PR`);
    }
  }
  cerrarBloque();
  if (!pendientes) errores.push('falta Sin publicar');
  if (!versiones.length) errores.push('no hay versiones publicadas');
  return { errores, versiones };
}

test('CHANGELOG.md cumple el formato que lee la web', () => {
  assert.deepEqual(revisar(leer('CHANGELOG.md')).errores, []);
});

test('la última versión publicada es la de package.json y su lock', () => {
  const [{ version }] = revisar(leer('CHANGELOG.md')).versiones;
  const lock = JSON.parse(leer('package-lock.json'));
  assert.equal(JSON.parse(leer('package.json')).version, version);
  assert.equal(lock.version, version);
  assert.equal(lock.packages[''].version, version);
});

test('cada regla rechaza su incumplimiento', () => {
  const bueno = `# Novedades
Introducción con [enlace](https://example.org).
## [Sin publicar]
## [1.1.0] - 2026-02-02
### Añadido
- Algo con \`?codigo=1\`.
## [1.0.0] - 2026-01-01
### Interno
- Base, de la PR #1.
`;
  assert.deepEqual(revisar(bueno).errores, []);
  const casos = {
    título: ['# Novedades', '# Cambios'],
    'introducción es solo texto': ['Introducción con', '- Introducción con'],
    'falta Sin publicar': ['## [Sin publicar]\n', ''],
    'una vez y primero': ['## [Sin publicar]', '## [Sin publicar]\n## [Sin publicar]'],
    'encabezado no válido': ['[1.1.0] - 2026-02-02', '1.1.0 (2026-02-02)'],
    'fecha imposible': ['2026-02-02', '2026-02-30'],
    'versiones desordenadas': ['[1.1.0]', '[0.9.0]'],
    'salto no válido en SemVer': ['[1.1.0]', '[1.2.0]'],
    'fechas desordenadas': ['2026-01-01', '2026-03-03'],
    'sección no permitida': ['### Añadido', '### Mejorado'],
    'sección repetida': ['- Algo', '- Uno.\n### Añadido\n- Algo'],
    'sección vacía': ['### Añadido', '### Cambiado\n### Añadido'],
    'versión sin elementos': ['### Interno\n- Base, de la PR #1.\n', ''],
    'una línea dentro de una sección': ['- Algo con', '- Algo\n  que sigue con'],
    'marcado no permitido': ['- Algo', '- **Algo**'],
    'raya larga': ['- Algo', '- Algo — más'],
    'referencia a una PR': ['- Algo', '- Algo (#12)'],
  };
  for (const [error, [antes, despues]] of Object.entries(casos)) {
    assert.ok(bueno.includes(antes), error);
    const { errores } = revisar(bueno.replace(antes, despues));
    assert.ok(
      errores.some((e) => e.includes(error)),
      `${error}: ${errores.join(' | ')}`,
    );
  }
  assert.ok(revisar('# Novedades\n## [Sin publicar]\n').errores.includes('no hay versiones publicadas'));
});
