import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('../../', import.meta.url));
const COPIAS = [
  'scripts/validate-models.mjs',
  'scripts/require-release.mjs',
  'scripts/pueblo.ts',
  'src/lidar.ts',
  'src/inventario.ts',
  'src/recursos-opcionales.ts',
  'src/campo/estados.ts',
  'src/tema.ts',
  'src/colaboradores.ts',
];

const origen = { nombre: 'x', lat: 40, lon: -2, alt: 850 };
const p = [0, 0, 2, 0, 0, 2];
const escena = { origen, edificios: [{ id: 'parte', p, h0: 0, h1: 0 }] };
const triangulo = [
  [0, 4, 0],
  [2, 4, 0],
  [0, 4, 2],
];
const lidar = {
  version: 1,
  origen,
  fuente: { nombre: 'IGN', licencia: 'CC BY 4.0', url: 'https://www.ign.es/' },
  procedencia: { 'recorte.tif': { bytes: 42, sha256: '0'.repeat(64) } },
  partes: { parte: { huella: { p }, cubierta: triangulo, muros: triangulo } },
};
const inventario = { version: 1, municipio: 'x', origen, partes: {}, fuentes: {}, lotes: {}, protegidas: [] };

// Ejecuta el script real sobre una copia temporal; las cadenas se escriben tal cual y null crea un directorio.
function ejecutar(t, config, archivos = {}, script = 'validate-models.mjs', pueblo = '') {
  const root = mkdtempSync(join(tmpdir(), 'pueblo-models-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const ruta of COPIAS) {
    mkdirSync(dirname(join(root, ruta)), { recursive: true });
    copyFileSync(join(raiz, ruta), join(root, ruta));
  }
  const todos = { 'package.json': { type: 'module' }, 'config.json': config, ...archivos };
  for (const [ruta, contenido] of Object.entries(todos)) {
    const destino = join(root, ruta);
    mkdirSync(contenido === null ? destino : dirname(destino), { recursive: true });
    if (contenido !== null)
      writeFileSync(destino, typeof contenido === 'string' ? contenido : JSON.stringify(contenido));
  }
  return spawnSync(process.execPath, [join(root, 'scripts', script)], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, PUEBLO: pueblo },
  });
}

function rechaza(resultado, ...esperados) {
  assert.equal(resultado.status, 1, resultado.stderr);
  for (const esperado of esperados) assert(resultado.stderr.includes(esperado), resultado.stderr);
}

function sinTraza(resultado) {
  assert.doesNotMatch(resultado.stderr, /\n\s+at |ENOENT|Node\.js v/);
}

const OPCIONALES = [
  ['modeloLidar', 'malla.json', 'scripts/modelo_lidar.py'],
  ['inventarioEdificios', 'fichas.json', 'scripts/generar_inventario.py'],
];

test('acepta una configuración sin opcionales y otra con todos presentes', (t) => {
  assert.equal(ejecutar(t, { id: 'x' }).status, 0);
  const completo = ejecutar(
    t,
    { id: 'x', modeloEdificio: 'iglesia', modeloLidar: 'malla.json', inventarioEdificios: 'fichas.json' },
    {
      'src/modelos/iglesia/index.ts': '',
      'public/data/pueblo.json': escena,
      'public/data/malla.json': lidar,
      'public/data/fichas.json': inventario,
    },
  );
  assert.equal(completo.status, 0, completo.stderr);
});

test('un módulo municipal ausente indica clave, archivo y remedio', (t) => {
  const r = ejecutar(t, { id: 'x', modeloEdificio: 'iglesia' });
  rechaza(r, '"modeloEdificio": "iglesia"', 'src/modelos/iglesia/index.ts no existe', 'retira la clave');
  sinTraza(r);
});

test('sigue rechazando nombres inválidos y un índice que no es un archivo', (t) => {
  rechaza(ejecutar(t, { id: 'x', modeloEdificio: '../x' }), 'El módulo municipal configurado no es válido');
  rechaza(
    ejecutar(t, { id: 'x', modeloEdificio: 'iglesia' }, { 'src/modelos/iglesia/index.ts': null }),
    'no es un archivo',
  );
  rechaza(ejecutar(t, { id: 'x', modeloLidar: '../x.json' }), 'Nombre de archivo LiDAR inválido');
  rechaza(ejecutar(t, { id: 'x', inventarioEdificios: '../x.json' }), 'Nombre del inventario inválido');
});

for (const [clave, archivo, herramienta] of OPCIONALES) {
  const config = { id: 'x', [clave]: archivo };
  const ruta = `public/data/${archivo}`;
  const identificacion = `config.json "${clave}": "${archivo}": ${ruta}`;

  test(`${clave}: archivo ausente, corrupto o ilegible`, (t) => {
    for (const [archivos, causa] of [
      [{}, 'no existe'],
      [{ [ruta]: '{roto' }, 'no contiene JSON válido'],
      [{ [ruta]: null }, 'no se puede leer (EISDIR)'],
    ]) {
      const r = ejecutar(t, config, { 'public/data/pueblo.json': escena, ...archivos });
      rechaza(r, `${identificacion} ${causa}`, herramienta);
      sinTraza(r);
    }
  });

  test(`${clave}: escena ausente o corrupta`, (t) => {
    for (const [archivos, causa] of [
      [{}, 'no existe'],
      [{ 'public/data/pueblo.json': '{roto' }, 'no contiene JSON válido'],
    ]) {
      const r = ejecutar(t, config, { [ruta]: {}, ...archivos });
      rechaza(r, `"${clave}" necesita la escena`, `public/data/pueblo.json ${causa}`, 'npm run datos');
      sinTraza(r);
    }
  });
}

test('los colaboradores se validan como el resto de la configuración', (t) => {
  assert.equal(ejecutar(t, { id: 'x', colaboradores: [] }).status, 0);
  assert.equal(ejecutar(t, { id: 'x', colaboradores: ['Vecina Inventada'] }).status, 0);
  const r = ejecutar(t, { id: 'x', colaboradores: ['<script>'] });
  rechaza(r, 'config.json "colaboradores"');
  sinTraza(r);
});

test('un config.json corrupto se identifica', (t) => {
  const r = ejecutar(t, '{roto');
  rechaza(r, 'config.json no contiene JSON válido');
  sinTraza(r);
});

test('el guard de release explica una escena ausente o corrupta', (t) => {
  const base = {
    'municipios/x/config.json': { id: 'x', nombre: 'x', estado: 'listo' },
    'municipios/x/public/data/terreno.bin': '1',
  };
  for (const archivos of [{}, { 'municipios/x/public/data/pueblo.json': '{roto' }]) {
    rechaza(
      ejecutar(t, { id: 'common' }, { ...base, ...archivos }, 'require-release.mjs', 'x'),
      'public/data/pueblo.json falta o no se puede leer',
      'npm run datos',
    );
  }
});

test('con PUEBLO se valida la carpeta de ese pueblo, no la raíz', (t) => {
  const config = { id: 'x', nombre: 'x', modeloLidar: 'malla.json' };
  const enX = (extra) => ({ 'municipios/x/config.json': config, ...extra });
  const validar = (archivos, pueblo = 'x') => ejecutar(t, { id: 'common' }, archivos, 'validate-models.mjs', pueblo);
  const completo = {
    'municipios/x/public/data/pueblo.json': escena,
    'municipios/x/public/data/malla.json': lidar,
  };
  const bien = validar(enX(completo));
  assert.equal(bien.status, 0, bien.stderr);
  assert.match(bien.stdout, /Modelo LiDAR válido/);
  rechaza(validar(enX({ 'public/data/malla.json': lidar })), 'municipios/x/public/data/malla.json no existe');
  rechaza(validar(enX(completo), 'y'), 'falta municipios/y/config.json');
  rechaza(validar(enX(completo), '../x'), 'no es un identificador válido');
  rechaza(validar({ 'municipios/y/config.json': config }, 'y'), 'lleva el id "x"');
});
