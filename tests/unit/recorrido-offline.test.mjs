import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { alturaTerreno, cota, decodificarTerreno, leerJsonEscena } from '../../src/datos.ts';

const PRODUCTOR = fileURLToPath(new URL('./productor_escena.py', import.meta.url));
const HAY_PILLOW = spawnSync('python3', ['-c', 'import PIL.Image']).status === 0;
// Plano sintético de productor_escena.py, en ejes del visor (z crece hacia el sur).
const suelo = (x, z) => 0.1 * x - 0.2 * z;

function cerca(obtenido, esperado, tolerancia, mensaje) {
  assert.ok(Math.abs(obtenido - esperado) <= tolerancia, `${mensaje}: ${obtenido} en lugar de ${esperado}`);
}

/** Productor y validador en Python; devuelve la escena leída por el visor. */
function recorrer(t, ...opciones) {
  const dir = mkdtempSync(join(tmpdir(), 'pueblo-3d-recorrido-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const r = spawnSync('python3', [PRODUCTOR, dir, ...opciones], {
    encoding: 'utf8',
    timeout: 60_000,
    env: { ...process.env, PUEBLO: '' },
  });
  assert.equal(r.status, 0, `Falló el productor o el validador:\n${r.error ?? ''}${r.stdout}${r.stderr}`);
  assert.match(r.stdout, /Demo: datos verificados/, 'El validador no llegó a ejecutarse');
  for (const archivo of ['pueblo.json', 'terreno.bin']) {
    assert.ok(existsSync(join(dir, 'public/data', archivo)), `El productor no escribió ${archivo}`);
  }
  const json = leerJsonEscena(JSON.parse(readFileSync(join(dir, 'public/data/pueblo.json'), 'utf8')));
  const bin = new Uint8Array(readFileSync(join(dir, 'public/data/terreno.bin'))).buffer;
  return { ...json, ...decodificarTerreno(json.terreno, bin), bytes: bin.byteLength };
}

function comprobarEscena(d) {
  assert.equal(d.version, 1);
  assert.deepEqual(d.origen, { lat: 40, lon: -2, alt: 900, nombre: 'Demo' });
  const { casco, entorno } = d;
  assert.equal(d.bytes, casco.nx * casco.nz * 5 + entorno.nx * entorno.nz * 2);
  assert.equal(d.colorCasco.length, casco.nx * casco.nz * 3);

  // Nodos interiores (el suavizado altera el borde): decímetros, orden de filas y signo de Z.
  for (const [nombre, r] of [
    ['casco', casco],
    ['entorno', entorno],
  ]) {
    for (let j = 2; j < r.nz - 2; j++) {
      for (let i = 2; i < r.nx - 2; i++) {
        cerca(cota(r, i, j), suelo(r.x0 + i * r.paso, r.z0 + j * r.paso), 0.1, `${nombre}[${i},${j}]`);
      }
    }
  }
  // Dentro del casco y en el entorno exterior.
  for (const [x, z] of [
    [20, -30],
    [-30, 20],
    [0, 0],
    [100, -80],
    [-90, 110],
  ]) {
    cerca(alturaTerreno(d, x, z), suelo(x, z), 0.1, `altura en ${x},${z}`);
  }

  assert.equal(d.edificios.length, 1);
  const [e] = d.edificios;
  assert.equal(e.id, 'DEMO_part1');
  assert.equal(e.plantas, 2);
  assert.equal(e.uso, 'residencial');
  assert.equal(e.huecos?.length, 1, 'Falta el hueco del edificio');
  cerca(e.h0, suelo(10, -8), 0.1, 'h0');
  cerca(e.h1, suelo(26, -20), 0.1, 'h1');
  // Caja y orientación: exterior antihorario visto con el norte arriba, hueco al revés.
  const anillo = (p, caja, signo) => {
    assert.equal(p.length, 8);
    const xs = p.filter((_, k) => k % 2 === 0),
      zs = p.filter((_, k) => k % 2 === 1);
    [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)].forEach((v, k) =>
      cerca(v, caja[k], 0.1, 'caja del anillo'),
    );
    const area = xs.reduce((s, x, k) => s + xs.at(k - 1) * -zs[k] - x * -zs.at(k - 1), 0);
    assert.equal(Math.sign(area), signo, 'orientación del anillo');
  };
  anillo(e.p, [10, 26, -20, -8], 1);
  anillo(e.huecos[0], [15, 21, -17, -13], -1);

  assert.equal(d.calles.length, 1);
  const [calle] = d.calles;
  assert.equal(calle.nombre, 'Calle Demo');
  assert.equal(calle.p.length, 6);
  const borde = -0.0006 * 85394; // La calle empieza fuera y se recorta al casco.
  cerca(calle.p[0], borde, 0.2, 'recorte de la calle');
  cerca(calle.p[3], 30, 0.1, 'final de la calle');
  cerca(calle.p[5], 10, 0.1, 'z de la calle');
  cerca(calle.p[4], suelo(30, 10), 0.1, 'altura de la calle');

  assert.equal(d.pois.length, 1);
  const [poi] = d.pois;
  assert.equal(poi.nombre, 'Fuente Demo');
  cerca(poi.x, -20, 0.1, 'x del punto');
  cerca(poi.z, -15, 0.1, 'z del punto');
  cerca(poi.y, suelo(-20, -15), 0.1, 'y del punto');
  cerca(d.inicio.x, 5, 0.1, 'x de la aparición');
  cerca(d.inicio.z, 12, 0.1, 'z de la aparición');
  assert.equal(d.inicio.rumbo, 90);

  assert.deepEqual(
    d.attribution.fuentes.map((f) => f.licencia),
    ['Uso libre citando la fuente', 'CC BY 4.0', 'ODbL 1.0'],
  );
  for (const nombre of ['Catastro', 'Instituto Geográfico Nacional', 'OpenStreetMap']) {
    assert.ok(d.attribution.texto.includes(nombre), `Falta la atribución a ${nombre}`);
  }
}

test('recorrido offline: build.py produce, validate_data.py acepta y el visor lee', (t) => {
  const d = recorrer(t);
  comprobarEscena(d);
  // Valores del doble de color_suelo: confirman el offset del bloque de color.
  assert.deepEqual([...d.colorCasco.slice(0, 4)], [0, 1, 2, 3]);
});

// La CI instala Pillow: allí su ausencia es un fallo y no un salto.
test(
  'recorrido offline con ortofoto real, sin dobles',
  {
    skip: HAY_PILLOW || process.env.CI ? false : 'Pillow no está instalado',
  },
  (t) => {
    const d = recorrer(t, '--orto-real');
    comprobarEscena(d);
    const color = (rgb, esperado, mensaje) => esperado.forEach((v, k) => cerca(rgb[k], v, 8, mensaje));
    color(
      d.edificios[0].color.match(/[0-9a-f]{2}/g).map((h) => parseInt(h, 16)),
      [170, 60, 40],
      'color del tejado',
    );
    color(d.colorCasco, [150, 120, 90], 'color del suelo');
  },
);
