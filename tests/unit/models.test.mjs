import assert from 'node:assert/strict';
import test from 'node:test';
import { transformarEscena } from '../../src/geografia.ts';
import { validarModeloLidar } from '../../src/lidar.ts';
import { compararGeometria, modoGeometria } from '../../src/modelos/modo.ts';
import { integrarModelo, segmentosDePlanta } from '../../src/modelos/geometria.ts';
import { Malla } from '../../src/mundo/malla.ts';
import { conPlazoOpcional } from '../../src/recursos-opcionales.ts';

const origen = { lat: 40, lon: -2, alt: 850 };
const p = [0, 0, 2, 0, 0, 2];
const escena = { origen, edificios: [{ id: 'parte', p, h0: 0, h1: 0 }] };
const triangulo = [
  [0, 4, 0],
  [2, 4, 0],
  [0, 4, 2],
];
const base = {
  version: 1,
  origen,
  fuente: { nombre: 'IGN', licencia: 'CC BY 4.0', url: 'https://www.ign.es/' },
  procedencia: { 'recorte.tif': { bytes: 42, sha256: '0'.repeat(64) } },
  partes: { parte: { huella: { p }, cubierta: triangulo, muros: triangulo } },
};

test('una malla LiDAR depende de su origen, su huella y triángulos finitos', () => {
  assert.equal(validarModeloLidar(base, escena).partes.size, 1);
  assert.throws(() => validarModeloLidar(base, { ...escena, origen: { ...origen, alt: 851 } }), /origen/);
  assert.throws(
    () => validarModeloLidar(base, { ...escena, edificios: [{ ...escena.edificios[0], p: [0, 0, 3, 0, 0, 2] }] }),
    /huella/,
  );
  const invalida = structuredClone(base);
  invalida.partes.parte.cubierta[0][1] = Infinity;
  assert.throws(() => validarModeloLidar(invalida, escena), /Triángulos/);
});

test('la referencia de un modelo conserva posición y altitud al cambiar de origen', () => {
  const otro = { lat: 40.01, lon: -2.01, alt: 858 };
  const punto = [4, 20, -8];
  const movido = transformarEscena(origen, otro)(punto);
  assert.equal(movido[1], 12);
  transformarEscena(otro, origen)(movido).forEach((valor, i) => assert(Math.abs(valor - punto[i]) < 1e-8));
});

test('el modo de comparación conserva el enlace original', () => {
  const resolver = (query) => modoGeometria(new URLSearchParams(query));
  assert.equal(resolver('modelo=original'), 'original');
  assert.equal(resolver('lidar=0&modelo=lidar'), 'original');
  assert.equal(resolver('modelo=lidar'), 'lidar');
  assert.equal(resolver(''), 'personalizado');
});

test('un modelo inválido no deja malla ni colisiones parciales', () => {
  const m = new Malla();
  const pintar = (pieza) => pieza.tri(...triangulo, '#bbbbbb');
  assert.equal(
    integrarModelo(m, 'declinado', (pieza) => {
      pintar(pieza);
      return false;
    }),
    undefined,
  );
  assert.equal(m.triangulos, 0);
  const resultado = integrarModelo(m, 'válido', (pieza) => {
    pintar(pieza);
    return { plantas: [p], segmentos: segmentosDePlanta(p) };
  });
  assert.equal(m.triangulos, 1);
  assert.deepEqual(resultado, {
    plantas: [p],
    segmentos: [
      [0, 0, 2, 0],
      [2, 0, 0, 2],
      [0, 2, 0, 0],
    ],
  });
});

test('el visor conserva las partes LiDAR válidas aunque otra parte falle', () => {
  const modelo = structuredClone(base);
  modelo.partes.invalida = { ...modelo.partes.parte, cubierta: [[2, Infinity, 4]] };
  // La parte defectuosa se encuentra antes de la válida y no consume su presupuesto.
  modelo.partes = { invalida: modelo.partes.invalida, ...modelo.partes };
  const escenario = { ...escena, edificios: [...escena.edificios, { ...escena.edificios[0], id: 'invalida' }] };
  const omitidas = [];
  assert.throws(() => validarModeloLidar(modelo, escenario), /Triángulos LiDAR inválidos en invalida/);
  const { partes } = validarModeloLidar(modelo, escenario, (id) => omitidas.push(id));
  assert.deepEqual(omitidas, ['invalida']);
  assert.deepEqual([...partes.keys()], ['parte']);
  assert.throws(() => validarModeloLidar({ ...modelo, version: 2 }, escenario, () => {}), /Versión/);
});

test('la espera opcional vence y aborta aunque el recurso no responda', async () => {
  let señal;
  await assert.rejects(
    conPlazoOpcional((signal) => {
      señal = signal;
      return new Promise(() => {});
    }, 10),
    /Tiempo de espera agotado/,
  );
  assert(señal.aborted);
  assert.equal(await conPlazoOpcional(async () => 'disponible', 100), 'disponible');
});

test('los enlaces del inspector limpian los parámetros incompatibles sin alterar la vista de origen', () => {
  const entrada = new URL('https://example.test/?lidar=0&modelo=original&enriquecimiento=0&inspector=1#edificios');
  const despues = new URL(compararGeometria(entrada, 'personalizado', true), entrada);
  const lidar = new URL(compararGeometria(despues, 'lidar'), entrada);
  assert.equal(entrada.searchParams.get('lidar'), '0');
  assert.equal(modoGeometria(despues.searchParams), 'personalizado');
  assert.equal(despues.searchParams.get('enriquecimiento'), '1');
  assert.equal(modoGeometria(lidar.searchParams), 'lidar');
  assert.equal(lidar.searchParams.has('enriquecimiento'), false);
  assert.equal(lidar.searchParams.get('inspector'), '1');
  assert.equal(lidar.hash, '#edificios');
});
