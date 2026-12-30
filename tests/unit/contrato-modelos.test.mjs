import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { decodificarTerreno } from '../../src/datos.ts';
import { transformarEscena } from '../../src/geografia.ts';
import { mallaEdificios } from '../../src/mundo/edificios.ts';
import { prepararEscena } from '../../src/preparar-escena.ts';

const { escena, terrenoHex } = JSON.parse(readFileSync(new URL('../fixtures/escena-v1.json', import.meta.url), 'utf8'));
const municipio = {
  id: 'sintetico',
  nombre: 'Sintético',
  estado: 'listo',
  inventarioEdificios: 'inventario.json',
  modeloEdificio: 'x',
};
const ID = 'A0000000000001';
const edificio = { id: ID, p: [0, 0, 4, 0, 4, 4, 0, 4], huecos: [], h0: 0, h1: 0, plantas: 2, color: null };
const base = {
  ...escena,
  ...decodificarTerreno(escena.terreno, new ArrayBuffer(terrenoHex.length / 2)),
  edificios: [edificio],
  tapias: [[0, 8, 6, 8]],
  tapiaTipos: [{}],
};
const zona = [-1, 7, -1, 9, 7, 9, 7, 7];

const triangulo = (m, color = '#123456') => m.tri([0, 0, 0], [1, 0, 0], [0, 1, 0], color);
const inventario = (protegidas = []) => ({
  version: 1,
  municipio: municipio.id,
  protegidas,
  origen: base.origen,
  lotes: {},
  fuentes: { fuente: { nombre: 'Fuente de prueba', tipo: 'otro' } },
  partes: {
    [ID]: {
      referencia: ID,
      huella: { p: edificio.p, huecos: [] },
      original: { h1: 0, plantas: 2, colorCubierta: null, colorFachada: null },
      atributos: {
        colorCubierta: {
          valor: '#abcdef',
          principal: 'fuente',
          estado: 'verificado',
          confianza: 'alta',
          detalle: 'observación de prueba',
          fecha: null,
          fuentes: ['fuente'],
        },
      },
      fotos: [],
      pendientes: [],
      validacion: 'validado',
      historial: [],
    },
  },
});

async function preparar(t, modelo, { datos = base, protegidas, lidar } = {}) {
  const avisos = [];
  t.mock.method(console, 'warn', (...a) => avisos.push(a));
  const preparada = await prepararEscena(municipio, new URLSearchParams(), {
    datos: async () => ({ ...datos, ...(lidar && { partesLidar: lidar }) }),
    modelo: async () => modelo,
    inventario: async () => inventario(protegidas),
  });
  return { ...preparada, avisos };
}

/** La misma escena regenerada con otro origen. */
function movida() {
  const origen = { ...base.origen, lat: base.origen.lat + 1e-4, lon: base.origen.lon + 1e-4 };
  const t = transformarEscena(base.origen, origen);
  const planos = (p) =>
    p.flatMap((v, i) => {
      if (i % 2) return [];
      const [x, , z] = t([v, 0, p[i + 1]]);
      return [x, z];
    });
  return { ...base, origen, tapias: base.tapias.map(planos), edificios: [{ ...edificio, p: planos(edificio.p) }] };
}

test('las zonas con origen declarado siguen a la escena regenerada', async (t) => {
  const modelo = { sinTapias: [{ poligono: zona, origen: base.origen }] };
  assert.deepEqual((await preparar(t, modelo)).datos.tapias, []);
  assert.deepEqual((await preparar(t, modelo, { datos: movida() })).datos.tapias, []);
});

test('la zona ligada a una pieza solo se aplica si la pieza se acepta', async (t) => {
  const zonaDe = (pieza) => [{ poligono: zona, origen: base.origen, pieza }];
  const casos = [
    [
      {
        edificios: {
          [ID]: (m) => {
            triangulo(m);
          },
        },
      },
      ID,
      0,
    ],
    [{ edificios: { [ID]: () => false } }, ID, 1],
    [
      {
        edificios: {
          [ID]: () => {
            throw new Error('rota');
          },
        },
      },
      ID,
      1,
    ],
    [
      {
        edificios: {
          ausente: (m) => {
            triangulo(m);
          },
        },
      },
      'ausente',
      1,
    ],
    [
      {
        elementos: {
          fuente: (m) => {
            triangulo(m);
          },
        },
      },
      'fuente',
      0,
    ],
    [{ elementos: { fuente: () => {} } }, 'fuente', 1],
    [{}, 'no-existe', 1],
  ];
  for (const [modelo, pieza, tapias] of casos) {
    const salida = await preparar(t, { ...modelo, sinTapias: zonaDe(pieza) });
    assert.equal(salida.datos.tapias.length, tapias, `${pieza} ${JSON.stringify(Object.keys(modelo))}`);
    t.mock.restoreAll();
  }
});

test('las zonas sin pieza y los polígonos sueltos se aplican aunque falle todo lo demás', async (t) => {
  for (const sinTapias of [[zona], [{ poligono: zona, origen: base.origen }]]) {
    const salida = await preparar(t, { sinTapias, edificios: { [ID]: () => false } });
    assert.deepEqual(salida.datos.tapias, []);
    t.mock.restoreAll();
  }
});

test('una zona mal formada se omite sin impedir la escena', async (t) => {
  const salida = await preparar(t, { sinTapias: [{ poligono: zona }] });
  assert.equal(salida.datos.tapias.length, 1);
  assert.equal(salida.avisos.length, 1);
});

test('un elemento que falla no arrastra a los demás y se diagnostica con su nombre', async (t) => {
  const planta = [0, 0, 1, 0, 1, 1];
  const solo = mallaEdificios(
    { ...base, edificios: [] },
    {
      elementos: {
        fuente: (m) => {
          triangulo(m);
        },
      },
    },
  );
  const avisos = [];
  t.mock.method(console, 'warn', (...a) => avisos.push(a));
  const montado = mallaEdificios(
    { ...base, edificios: [] },
    {
      elementos: {
        rota: (m) => {
          triangulo(m);
          throw new Error('rota');
        },
        fuente: (m) => {
          triangulo(m);
          return { plantas: [planta] };
        },
        invalida: (m) => {
          triangulo(m);
          return { plantas: [[1, 2]] };
        },
      },
    },
  );
  assert.deepEqual(montado.malla.pos, solo.malla.pos);
  assert.deepEqual(montado.plantasExtra, [planta]);
  assert.deepEqual(
    avisos.map((a) => a[0].match(/elementos\.(\w+)/)?.[1]),
    ['rota', 'invalida'],
  );
});

for (const [caso, pieza] of [
  ['rechazada', () => false],
  ['vacía', () => {}],
  [
    'rota',
    () => {
      throw new Error('rota');
    },
  ],
  [
    'inválida',
    (m) => {
      m.tri([0, 0, 0], [1, 0, 0], [0, NaN, 0], '#ffffff');
    },
  ],
]) {
  test(`una pieza ${caso} libera la parte para el inventario sin ejecutarse dos veces`, async (t) => {
    let veces = 0;
    const modelo = {
      edificios: {
        [ID]: (...a) => {
          veces++;
          return pieza(...a);
        },
      },
    };
    const salida = await preparar(t, modelo);
    assert.deepEqual([...salida.aplicados.keys()], [ID]);
    assert.equal(salida.datos.edificios[0].rasgos.cubierta, '#abcdef');
    mallaEdificios(salida.datos, salida.modelo);
    assert.equal(veces, 1);
  });
}

test('una pieza aceptada reserva la parte y el montaje reutiliza su única ejecución', async (t) => {
  let veces = 0;
  const salida = await preparar(t, {
    edificios: {
      [ID]: (m) => {
        veces++;
        triangulo(m);
      },
    },
  });
  assert.deepEqual([...salida.aplicados.keys()], []);
  const uno = mallaEdificios(salida.datos, salida.modelo),
    dos = mallaEdificios(salida.datos, salida.modelo);
  assert.equal(uno.malla.triangulos, 1);
  assert.deepEqual(uno.malla.pos, dos.malla.pos);
  assert.equal(veces, 1);
});

test('LiDAR y las partes protegidas siguen por delante del inventario si la pieza se rechaza', async (t) => {
  const modelo = { edificios: { [ID]: () => false } };
  const lidar = new Map([
    [
      ID,
      {
        cubierta: [
          [0, 1, 0],
          [1, 1, 0],
          [0, 1, 1],
        ],
        muros: [],
      },
    ],
  ]);
  const conLidar = await preparar(t, modelo, { lidar });
  assert.deepEqual([...conLidar.aplicados.keys()], []);
  assert.equal(mallaEdificios(conLidar.datos, conLidar.modelo).malla.triangulos, 1);
  t.mock.restoreAll();
  assert.deepEqual([...(await preparar(t, modelo, { protegidas: [ID] })).aplicados.keys()], []);
});
