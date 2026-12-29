// Huella del montaje de edificios sobre escenas sintéticas, rama a rama. La referencia solo se
// regenera ante un cambio visual intencionado: `ACTUALIZAR_REFERENCIAS=1 node --test <este archivo>`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { decodificarTerreno } from '../../src/datos.ts';
import { mallaEdificios } from '../../src/mundo/edificios.ts';
import { huella, resumirColisiones, resumirMalla, unir } from '../caracterizacion/geometria.mjs';
import { comprobarReferencia } from '../caracterizacion/referencia.mjs';

const { escena, terrenoHex } = JSON.parse(readFileSync(new URL('../fixtures/escena-v1.json', import.meta.url), 'utf8'));
const plano = decodificarTerreno(escena.terreno, new ArrayBuffer(terrenoHex.length / 2));
// Ladera suave, para que zócalos, bases y suelos interiores dependan de la posición (cotas en dm).
const rejilla = (paso, lado) => ({
  x0: -20,
  z0: -20,
  paso,
  nx: lado,
  nz: lado,
  v: Int16Array.from({ length: lado * lado }, (_, n) =>
    Math.round((n % lado) * paso * 0.3 + Math.floor(n / lado) * paso * 0.2),
  ),
});
const base = { ...escena, ...plano, casco: rejilla(5, 41), entorno: rejilla(25, 9) };

const rect = (x, z, ancho = 10, fondo = 8) => [x, z, x + ancho, z, x + ancho, z + fondo, x, z + fondo];
const parte = (id, p, extra = {}) => ({ id, p, plantas: 2, h0: 0, h1: 2, color: null, uso: 'residential', ...extra });
const frente = (x, z, ancho = 10) => [x, z, x + ancho, z];
const fachada = (extra = {}, x = 0, z = 0) => ({ m: 'r', c: '#eeeeee', k: '#222222', frente: frente(x, z), ...extra });
/** Una fila de casas separadas, cada una con su variante. */
const fila = (prefijo, variantes) =>
  variantes.map(({ f, ...extra }, i) =>
    parte(`${prefijo}${i}`, rect(i * 16, 0), { ...extra, ...(f && { fachada: fachada(f, i * 16, 0) }) }),
  );

const piramide = (m, color) => m.tri([0, 0, 0], [1, 0, 0], [0, 1, 0], color);
const casos = {
  dosAguas: {
    edificios: [
      parte('a', rect(0, 0), { color: '#b5553a' }),
      parte('b', rect(20, 0, 6, 14), { color: '#8899aa', plantas: 3 }),
      // Oblicua y recorrida al revés.
      parte(
        'c',
        [40, 0, 43, 9, 52, 6, 49, -3].reverse().flatMap((_, i, p) => (i % 2 ? [] : [p[i + 1], p[i]])),
        { plantas: 0 },
      ),
      parte('d', rect(60, 0), { plantas: null, color: '#3355ff' }),
    ],
  },
  cuatroAguas: {
    edificios: [
      parte('e', rect(0, 0), { rasgos: { cuatroAguas: true, cubierta: '#995544' } }),
      parte('f', rect(20, 0, 6, 14), { rasgos: { cuatroAguas: true, alero: 9 } }),
      parte('g', [40, 0, 52, 0, 52, 6, 46, 6, 46, 12, 40, 12], {
        rasgos: { cuatroAguas: true },
        huecos: [rect(42, 2, 2, 2)],
      }),
    ],
  },
  rasgos: {
    edificios: [
      parte('h', rect(0, 0), { rasgos: { mamposteria: true }, fachada: fachada({ h: 'O' }) }),
      parte('i', rect(20, 0), { rasgos: { fachada: '#a0c0e0', cubierta: '#223344', alero: 6 } }),
      parte('j', rect(40, 0), { rasgos: {}, uso: 'industrial', color: '#777777' }),
    ],
  },
  naves: {
    edificios: [
      parte('k', rect(0, 0, 18, 12), { uso: 'industrial', color: '#888888' }),
      parte('l', rect(30, 0, 18, 12), { uso: 'agricola', color: '#aa5533', plantas: 1 }),
      parte('m', rect(60, 0, 12, 8), { uso: 'industrial', plantas: 1, fachada: fachada({ m: 'b', po: 'metal' }, 60) }),
      parte('n', rect(80, 0), { fachada: fachada({ m: 'b', po: 'no' }, 80) }),
    ],
  },
  muros: {
    edificios: fila('muro', [
      { f: { m: 's', z: 1, zc: 'piedra' } },
      { f: { m: 'm', ch: 1 } },
      { f: { m: 'l', al: 'ladrillo' } },
      { f: { m: 'b', al: 'madera', z: 1 } },
      { f: { m: 'x', pb: 2, pj: 1, q: 1 } },
      { f: { m: 'x', q: 1, z: 1, zc: '#336699' } },
      { f: { m: 'x', pb: 2 } },
      { f: { m: 'z', al: 'otro' } },
      { f: { e: 'mal', rc: 'piedra' } },
      { f: { e: 'ruina' } },
      { estado: 'ruina', f: { m: 'm' } },
      { f: { al: '', rc: '#88aa66', h: 'P V R / B B M', bc: 1 } },
      { plantas: 3, f: { pu: 'ciega', ch: 1 } },
      { f: { frente: [0, 99, 1, 99], po: 'madera', b: 2, mi: 1 } },
    ]),
  },
  // Sin ficha propia se copia la de la vecina más cercana del mismo tipo, o la genérica.
  vecindad: {
    edificios: [
      parte('o', rect(0, 0), { fachada: fachada({ m: 's', h: 'P V', q: 1 }) }),
      parte('p', rect(10, 0)),
      parte('q', rect(20, 0), { plantas: 1 }),
      parte('r', rect(0, 8), { uso: 'agricola' }),
      parte('s', rect(12, 8), { uso: 'industrial', fachada: { m: 'b', c: '#ccddee', k: '#111111' } }),
      parte('t', rect(24, 8), { uso: 'industrial' }),
    ],
  },
  sinVecinas: { edificios: [parte('u', rect(0, 0)), parte('v', rect(20, 0), { uso: 'industrial' })] },
  abiertas: {
    edificios: [
      parte('w', rect(0, 0), { fachada: fachada({ h: 'O' }) }),
      parte('x', rect(16, 0), { fachada: fachada({ h: 'H V' }, 16), huecos: [rect(19, 3, 3, 3)] }),
      parte('y', rect(32, 0), { fachada: fachada({ h: 'D / v v' }, 32) }),
      parte('z', rect(48, 0), { fachada: fachada({ h: 'O' }, 48), estado: 'ruina' }),
    ],
  },
  degenerados: {
    edificios: [
      parte('dos', [0, 0, 4, 0]),
      parte('repetido', [10, 0, 20, 0, 20, 0, 20, 8, 10, 8], { huecos: [[12, 2, 14, 2], rect(15, 3, 2, 2)] }),
    ],
  },
  lidar: {
    edificios: [
      parte('L1', rect(0, 0), { huecos: [rect(3, 3, 2, 2)], color: '#aa4422' }),
      parte('L2', rect(20, 0)),
      parte('L3', rect(40, 0)),
    ],
    partesLidar: new Map([
      [
        'L1',
        {
          cubierta: [
            [0, 5, 0],
            [10, 5, 0],
            [5, 7, 8],
          ],
          muros: [
            [0, 0, 0],
            [10, 0, 0],
            [10, 5, 0],
          ],
        },
      ],
      [
        'L3',
        {
          cubierta: [
            [40, 5, 0],
            [50, 5, 0],
            [45, 7, 8],
          ],
          muros: [],
        },
      ],
    ]),
  },
  municipal: {
    edificios: ['si', 'no', 'vacia', 'rota', 'conLidar', 'sinPieza'].map((id, i) =>
      parte(id, rect(i * 16, 0), { huecos: i ? [] : [rect(2, 2, 2, 2)] }),
    ),
    partesLidar: new Map([
      [
        'conLidar',
        {
          cubierta: [
            [64, 5, 0],
            [74, 5, 0],
            [69, 7, 8],
          ],
          muros: [],
        },
      ],
    ]),
    modelo: {
      edificios: {
        si: (m, datos, e) => {
          piramide(m, '#123456');
          return { segmentos: [[e.p[0], e.p[1], e.p[2], e.p[3]]], plantas: [e.p] };
        },
        no: () => false,
        vacia: () => {},
        rota: (m) => {
          piramide(m, '#ff0000');
          throw new Error('rota');
        },
        conLidar: () => false,
      },
      elementos: {
        fuente: (m) => {
          piramide(m, '#654321');
          return { segmentos: [[0, 0, 1, 1]], plantas: [[0, 0, 1, 0, 1, 1]] };
        },
        rota: () => {
          throw new Error('rota');
        },
      },
    },
  },
};

function caracterizar({ modelo, ...cambios }) {
  const montado = mallaEdificios({ ...base, ...cambios }, modelo);
  const malla = (m) => {
    const { triangulos, huellas } = resumirMalla(m);
    return { triangulos, ...huellas };
  };
  const colisiones = resumirColisiones({ segmentos: montado.segmentos, plantas: montado.plantasExtra });
  const puntos = [...montado.salas.map((s) => [s.p[0] + 0.5, s.p[1] + 0.5]), [5, 4], [21, 1]];
  return {
    malla: malla(montado.malla),
    detalles: {
      trozos: montado.detalles.map(({ x, z }) => [x, z]),
      ...malla(unir(montado.detalles.map((d) => d.malla))),
    },
    segmentos: { total: colisiones.segmentos.length, huella: huella(colisiones.segmentos) },
    plantas: colisiones.plantas,
    salas: { total: montado.salas.length, huella: huella(montado.salas) },
    suelo: huella(puntos.map(([x, z]) => montado.suelo(x, z).toFixed(4))),
  };
}

test('el montaje de edificios no cambia en ninguna de sus ramas', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const actual = Object.fromEntries(Object.entries(casos).map(([nombre, caso]) => [nombre, caracterizar(caso)]));
  // La escena sintética ejercita de verdad lo que dice.
  assert.equal(actual.abiertas.salas.total, 3);
  assert.equal(actual.municipal.plantas.length, 2);
  await comprobarReferencia(new URL('../fixtures/edificios.json', import.meta.url), actual);
});
