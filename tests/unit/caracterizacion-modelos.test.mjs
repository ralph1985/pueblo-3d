import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { abrirMotor, caracterizarModelo } from '../caracterizacion/modelos.mjs';
import { comprobarReferencia, diferencias, ORDEN } from '../caracterizacion/referencia.mjs';

const { escena, terrenoHex } = JSON.parse(readFileSync(new URL('../fixtures/escena-v1.json', import.meta.url), 'utf8'));

test('la caracterización detecta cambios en un modelo sintético', async (t) => {
  const { motor, cerrar } = await abrirMotor(new URL('../..', import.meta.url));
  t.after(cerrar);
  const parte = (id, x) => ({ id, p: [x, 0, x, 4, x + 4, 4, x + 4, 0], plantas: 1, h0: 0, h1: 3, color: null });
  const datos = {
    ...escena,
    ...motor.decodificarTerreno(escena.terreno, new ArrayBuffer(terrenoHex.length / 2)),
    edificios: [parte('a', 0), parte('b', 10)],
    tapias: [
      [0, 8, 6, 8],
      [20, 8, 26, 8],
    ],
    tapiaTipos: [{}, {}],
  };
  const municipio = { id: 'sintetico', nombre: datos.origen.nombre, estado: 'listo' };

  // La pieza se ancla en su huella y se niega si no mide 4 m desde x = 0, con cualquier origen.
  const crear = ({ vertice = 0, color = '#aa3322', sobra = false, pared = 0, origen = datos.origen } = {}) => ({
    sinTapias: [[-1, 7, -1, 9, 7, 9, 7, 7]],
    edificios: {
      a: (m, d, e) => {
        const x = motor.transformarEscena(d.origen, origen)([e.p[0], 0, e.p[1]])[0];
        if (Math.abs(x) > 0.5) return false;
        m.tri([e.p[0], 0, e.p[1]], [e.p[2], 0, e.p[3]], [e.p[4], 3 + vertice, e.p[5]], color);
        if (!sobra) m.tri([e.p[0], 0, e.p[1]], [e.p[4], 0, e.p[5]], [e.p[6], 3, e.p[7]], '#eeeeee');
        return { segmentos: [[e.p[0], e.p[1], e.p[2] + pared, e.p[3]]] };
      },
      b: () => {
        throw new Error('rota');
      },
      fantasma: () => {},
    },
    elementos: (m) => {
      m.tri([0, 0, 0], [1, 0, 0], [0, NaN, 1], '#ffffff');
    },
  });
  const caracterizar = (cambios, base = datos) =>
    caracterizarModelo(motor, { municipio, datos: base, modelo: crear(cambios) });
  const inicial = await caracterizar();

  await t.test('describe cada pieza, sus fallbacks y los escenarios', () => {
    const { a, b, fantasma } = inicial.edificios;
    assert.deepEqual(
      [a.pieza.estado, b.pieza.estado, b.pieza.motivo, fantasma.pieza.estado, inicial.elementos.estado],
      ['aceptada', 'lanza', 'rota', 'ausente', 'invalida'],
    );
    assert.deepEqual(
      [a.pieza.triangulos, a.pieza.caja.max, a.pieza.materiales.colores],
      [2, [4, 3, 4], { '#aa3322': 1, '#eeeeee': 1 }],
    );
    assert.deepEqual(
      Object.values(a.fallback).map((f) => f.fuente),
      ['procedural', 'procedural', 'personalizado'],
    );
    assert.equal(b.fallback.personalizado.fuente, 'procedural');
    assert.equal(a.referenciaAusente.dibujado, null);
    assert.deepEqual([a.huellaCambiada.estado, a.huellaCambiada.dibujado.fuente], ['rechaza', 'procedural']);
    assert.deepEqual(
      inicial.sinTapias.afectadas.map((x) => x.tapia),
      [0],
    );
    assert.equal(inicial.origenDesplazado.edificios.a.desviacionCajaM, 0);
    // Los polígonos sueltos, sin origen declarado, siguen en coordenadas de escena.
    assert.deepEqual(inicial.origenDesplazado.tapiasAfectadas, []);
  });

  await t.test('separa los elementos con nombre y mueve las zonas con origen', async () => {
    const triangulo = (m) => {
      m.tri([0, 0, 0], [1, 0, 0], [0, 1, 0], '#ffffff');
    };
    const salida = await caracterizarModelo(motor, {
      municipio,
      datos,
      modelo: {
        elementos: {
          fuente: triangulo,
          rota: () => {
            throw new Error('rota');
          },
        },
        sinTapias: [
          { poligono: [-1, 7, -1, 9, 7, 9, 7, 7], origen: datos.origen, pieza: 'fuente' },
          { poligono: [19, 7, 19, 9, 27, 9, 27, 7], origen: datos.origen, pieza: 'rota' },
        ],
      },
    });
    assert.deepEqual([salida.elementos.fuente.estado, salida.elementos.rota.estado], ['aceptada', 'lanza']);
    assert.deepEqual(
      salida.sinTapias.afectadas.map((x) => x.tapia),
      [0],
    );
    assert.deepEqual(salida.origenDesplazado.tapiasAfectadas, [0]);
  });

  await t.test('es determinista y tolera el ruido en coma flotante', async () => {
    assert.deepEqual(diferencias(inicial, await caracterizar()), []);
    const ruido = await caracterizar({ vertice: 1e-10 });
    assert.deepEqual(ruido.edificios.a.pieza, inicial.edificios.a.pieza);
  });

  await t.test('señala la pieza y el campo que cambian', async () => {
    const casos = [
      [{ vertice: 0.001 }, 'huellas.posiciones'],
      [{ color: '#aa3323' }, 'huellas.colores'],
      [{ sobra: true }, 'triangulos'],
      [{ pared: 0.01 }, 'colisiones.segmentos.0.2'],
    ];
    for (const [cambio, campo] of casos) {
      const cambios = diferencias(inicial, await caracterizar(cambio));
      assert.ok(
        cambios.some((c) => c.startsWith(`edificios.a.pieza.${campo}:`)),
        `${campo}\n${cambios.join('\n')}`,
      );
      assert.ok(
        cambios.every((c) => !c.startsWith('edificios.b.')),
        cambios.join('\n'),
      );
    }
    const origen = await caracterizar({}, { ...datos, origen: { ...datos.origen, lon: datos.origen.lon + 1e-4 } });
    assert.ok(diferencias(inicial, origen).some((c) => c.startsWith('escena.origen.lon:')));
    assert.ok(diferencias(inicial, origen).some((c) => c.startsWith('edificios.a.pieza.estado:')));
  });

  await t.test('la referencia solo se escribe por orden explícita y fuera de CI', async (t) => {
    const carpeta = await mkdtemp(join(tmpdir(), 'referencia-'));
    t.after(() => rm(carpeta, { recursive: true, force: true }));
    const ruta = join(carpeta, 'modelo.json');
    await assert.rejects(comprobarReferencia(ruta, inicial, {}), /Falta la referencia/);
    await assert.rejects(comprobarReferencia(ruta, inicial, { [ORDEN]: '1', CI: 'true' }), /CI/);
    await comprobarReferencia(ruta, inicial, { [ORDEN]: '1' });
    await comprobarReferencia(ruta, inicial, { CI: 'true' });
    const escrita = await readFile(ruta, 'utf8');
    await assert.rejects(
      comprobarReferencia(ruta, await caracterizar({ color: '#000000' }), {}),
      /edificios\.a\.pieza\.huellas\.colores/,
    );
    assert.equal(await readFile(ruta, 'utf8'), escrita);
  });
});
