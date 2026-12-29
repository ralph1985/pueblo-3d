import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  MAXIMO,
  MAXIMO_FOTOS,
  MAXIMO_SUELTAS,
  asunto,
  enlaceCorreo,
  llenarCorreo,
  medidas,
  porEnviar,
} from '../../src/campo/envio.ts';
import { aceptarEnvio, borrarPreferencias, envioAceptado } from '../../src/preferencias.ts';
import { TOPE, VELOCIDAD, crearCorrector, limite, paso, recortar, rumbo } from '../../src/campo/desvio.ts';
import { archivoDe, coordenadas, crearFicha, documentoLote } from '../../src/campo/lote.ts';
import { crc32, crearZip } from '../../src/campo/zip.ts';
import { posicionEnEscena } from '../../src/geografia.ts';

const libre = (x, z) => [x, z];
const mover = (x, z, dx, dz) => [x + dx, z + dz];
const mando = (m = {}) => ({ tocando: true, ejeX: 0, ejeY: -1, yaw: 0, dt: 1, precision: 8, ...m });
const cerca = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${a} ≠ ${b}`));

test('el límite es la precisión declarada, con tope', () => {
  assert.equal(limite(6), 6);
  assert.equal(limite(80), TOPE);
  assert.equal(limite(-1), 0);
  cerca(recortar([30, 40], 5), [3, 4]);
});

test('la palanca avanza relativa a la vista', () => {
  cerca(paso(0, -1, 0, 1), [0, -VELOCIDAD]);
  cerca(paso(1, 0, 0, 1), [VELOCIDAD, 0]);
  // Mirando al oeste (yaw 90°), arriba es el oeste.
  cerca(paso(0, -1, Math.PI / 2, 1), [-VELOCIDAD, 0]);
});

test('el desplazamiento se conserva al andar y no pasa del límite', () => {
  const c = crearCorrector({ mover, libre });
  for (let i = 0; i < 20; i++) c.corregir([0, 0], mando());
  cerca(c.desvio(), [0, -8]);
  cerca(c.corregir([10, 5], mando({ tocando: false })), [10, -3]);
  // Si mejora la precisión no se recoge de golpe.
  c.corregir([10, 5], mando({ precision: 3 }));
  cerca(c.desvio(), [0, -8]);
  c.centrar();
  cerca(c.corregir([10, 5], mando({ tocando: false })), [10, 5]);
});

test('mientras se toca, la lectura queda congelada', () => {
  const c = crearCorrector({ mover, libre });
  c.corregir([0, 0], mando({ ejeY: 0 }));
  cerca(c.corregir([4, 4], mando({ ejeY: 0 })), [0, 0]);
  cerca(c.corregir([4, 4], mando({ tocando: false })), [4, 4]);
});

test('no atraviesa paredes', () => {
  // Una pared en z = -2.
  const c = crearCorrector({ mover: (x, z, dx, dz) => [x + dx, Math.max(-2, z + dz)], libre });
  for (let i = 0; i < 10; i++) c.corregir([0, 0], mando());
  cerca(c.desvio(), [0, -2]);
});

test('el rumbo va en sentido horario desde el norte', () => {
  assert.equal(rumbo(0), 0);
  assert.equal(rumbo(Math.PI / 2), 270);
  assert.equal(rumbo(-Math.PI / 2), 90);
  assert.equal(rumbo(Math.PI * 4), 0);
});

const origen = { lat: 40, lon: -2, alt: 900, nombre: 'Prueba' };
const toma = {
  municipio: 'fixture',
  origen,
  ancho: 1920,
  alto: 1440,
  nota: '  puerta verde ',
  parte: 'AB123_part2',
  tocada: false,
  gps: { lat: 40.0001, lon: -2, precision: 9 },
  posicion: [3, -11],
  yaw: -Math.PI / 2,
  ajuste: Math.PI / 18,
  inclinacion: Math.PI / 12,
  altura: 1.65,
};

test('la ficha guarda lo original y lo corregido', () => {
  const f = crearFicha(toma, new Date('2026-05-01T10:20:30.400Z'), 0.5);
  assert.equal(f.id, '20260501102030400-8000');
  assert.deepEqual(
    [f.referencia, f.parte, f.seleccion, f.nota],
    ['AB123', 'AB123_part2', 'automatica', 'puerta verde'],
  );
  assert.deepEqual(f.rumbo, { original: 100, corregido: 90 });
  assert.equal(f.vista.inclinacion, 15);
  assert.ok(Math.abs(f.gps.z + 11.1) < 0.1);
  cerca(posicionEnEscena(origen, f.posicion.lat, f.posicion.lon).map(Math.round), [3, -11]);
  assert.equal(archivoDe(f), 'fotos/20260501102030400-8000-AB123_part2.jpg');
  const sin = crearFicha({ ...toma, parte: undefined, gps: null, ajuste: null });
  assert.deepEqual([sin.seleccion, sin.referencia, sin.gps, sin.rumbo.original], [null, null, null, null]);
  assert.deepEqual(coordenadas(origen, 0, 0), { lat: 40, lon: -2 });
  const lote = documentoLote('fixture', origen, [f]);
  assert.equal(lote.version, 1);
  assert.equal(lote.fotos[0].archivo, archivoDe(f));
});

test('el ZIP se abre con una herramienta ajena y conserva los bytes', async () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const binario = new Uint8Array(70_000).map((_, i) => i * 7);
  const zip = await crearZip([
    { nombre: 'lote.json', datos: async () => new TextEncoder().encode('{"a":"ñ"}') },
    { nombre: 'fotos/año.jpg', datos: async () => binario },
  ]);
  const carpeta = mkdtempSync(join(tmpdir(), 'campo-zip-'));
  try {
    const ruta = join(carpeta, 'l.zip');
    writeFileSync(ruta, new Uint8Array(await zip.arrayBuffer()));
    const leido = execFileSync('python3', [
      '-I',
      '-c',
      [
        'import json,sys,zipfile,hashlib',
        'z=zipfile.ZipFile(sys.argv[1])',
        'assert z.testzip() is None',
        'print(json.dumps([[i.filename,i.compress_type,hashlib.sha256(z.read(i)).hexdigest()] for i in z.infolist()]))',
      ].join('\n'),
      ruta,
    ]).toString();
    const [a, b] = JSON.parse(leido);
    assert.deepEqual([a[0], a[1], b[0], b[1]], ['lote.json', 0, 'fotos/año.jpg', 0]);
    const { createHash } = await import('node:crypto');
    assert.equal(b[2], createHash('sha256').update(binario).digest('hex'));
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
});

test('la copia para el correo nunca amplía', () => {
  assert.deepEqual(medidas(4032, 3024), [2500, 1875]);
  assert.deepEqual(medidas(3024, 4032), [1875, 2500]);
  assert.deepEqual(medidas(1920, 1440), [1920, 1440]);
});

test('un envío es un correo: tope de fotos y de peso, preparando de una en una', async () => {
  const preparadas = [];
  let a_la_vez = 0;
  const llenar = async (mb, ...tope) => {
    preparadas.length = 0;
    const caben = await llenarCorreo(
      mb.map((n, i) => ({ i, n })),
      async ({ i, n }) => {
        assert.equal(++a_la_vez, 1);
        await null;
        a_la_vez--;
        preparadas.push(i);
        return { i, bytes: n * 1e6 };
      },
      ...tope,
    );
    assert.ok(caben.length === 1 || caben.reduce((t, f) => t + f.bytes, 0) <= MAXIMO);
    return caben.map((f) => f.i);
  };
  assert.deepEqual(await llenar([]), []);
  assert.equal((await llenar(Array(40).fill(0.5))).length, MAXIMO_FOTOS);
  assert.equal(preparadas.length, MAXIMO_FOTOS);
  assert.deepEqual(await llenar([8, 8, 8, 1]), [0, 1]);
  assert.equal(preparadas.length, 3);
  assert.deepEqual(await llenar([30, 1]), [0]);
  assert.equal((await llenar(Array(11).fill(0.1), MAXIMO_SUELTAS)).length, MAXIMO_SUELTAS);
});

test('el asunto y el mailto dicen qué es y recuerdan adjuntar', () => {
  assert.equal(asunto('Villa de Prueba', 1), 'Fotos de casas de Villa de Prueba: 1 foto');
  assert.equal(asunto('Peña', 2, 1), 'Fotos de casas de Peña: 2 fotos y 1 respuesta');
  assert.equal(asunto('Peña', 0, 3), 'Respuestas sobre Peña: 3 respuestas');
  const url = enlaceCorreo('a@b.dev', asunto('Peña & Río', 2), 'fotos-x.zip');
  assert.ok(url.startsWith('mailto:a@b.dev?subject='));
  assert.ok(!url.includes('+') && !url.includes(' '));
  const q = new URL(url).searchParams;
  assert.equal(q.get('subject'), 'Fotos de casas de Peña & Río: 2 fotos');
  assert.match(q.get('body'), /adjunta el archivo[\s\S]*fotos-x\.zip/);
});

test('las fotos anteriores, sin marca, están por enviar; la marca no sale en el lote', () => {
  const vieja = crearFicha(toma, new Date('2026-05-01T10:00:00Z'), 0.1);
  const nueva = { ...crearFicha(toma, new Date('2026-05-02T10:00:00Z'), 0.2), compartida: '2026-05-03T00:00:00.000Z' };
  assert.deepEqual(porEnviar([vieja, nueva], false), [vieja]);
  // Las ya compartidas van detrás: no quitan el sitio a las nuevas.
  assert.deepEqual(porEnviar([nueva, vieja], true), [vieja, nueva]);
  const lote = documentoLote('fixture', origen, [{ ...nueva, original: { ancho: 4032, alto: 3024, bytes: 5 } }]);
  assert.deepEqual(lote.fotos[0].original, { ancho: 4032, alto: 3024, bytes: 5 });
  assert.equal(lote.version, 1);
  assert.equal('compartida' in lote.fotos[0], false);
  assert.equal(documentoLote('fixture', origen, [vieja], new Date(), true).fotos[0].archivo, archivoDe(vieja).slice(6));
});

test('la aceptación se recuerda y se borra con lo demás', () => {
  const datos = new Map();
  const almacen = {
    getItem: (k) => datos.get(k) ?? null,
    setItem: (k, v) => datos.set(k, v),
    removeItem: (k) => datos.delete(k),
  };
  assert.equal(envioAceptado(almacen), false);
  // Lo aceptado con las condiciones anteriores (sin el límite de 18 años) no vale.
  datos.set('pueblo-campo-envio', '1');
  assert.equal(envioAceptado(almacen), false);
  aceptarEnvio(almacen);
  assert.equal(envioAceptado(almacen), true);
  borrarPreferencias(almacen);
  assert.equal(envioAceptado(almacen), false);
});

test('el nombre para los créditos viaja en el lote solo si lo hay', () => {
  const fecha = new Date('2026-05-01T10:00:00.000Z');
  assert.equal('colaborador' in documentoLote('fixture', origen, [], fecha), false);
  assert.equal('colaborador' in documentoLote('fixture', origen, [], fecha, false, [], ''), false);
  const lote = documentoLote('fixture', origen, [], fecha, true, [], 'Vecina Inventada');
  assert.deepEqual(lote.colaborador, { nombre: 'Vecina Inventada', permiso: true, fecha: fecha.toISOString() });
  assert.equal(lote.version, 1);
});
