import assert from 'node:assert/strict';
import test from 'node:test';
import { prepararEscena } from '../../src/preparar-escena.ts';
import { conPlazoOpcional } from '../../src/recursos-opcionales.ts';

const municipio = {
  id: 'test',
  nombre: 'Escena de prueba',
  estado: 'listo',
  modeloLidar: 'modelo.json',
  modeloEdificio: 'edificio',
  inventarioEdificios: 'inventario.json',
};
const base = {
  origen: { nombre: municipio.nombre, lat: 40, lon: -2, alt: 0 },
  edificios: [],
  tapias: [[0, 0, 10, 0]],
  tapiaTipos: [{ tipo: 'verja' }],
  attribution: { texto: 'Fixture local', fuentes: [] },
};
const inventario = {
  version: 1,
  municipio: municipio.id,
  origen: base.origen,
  partes: {},
  fuentes: {},
  lotes: {},
  protegidas: [],
};

function cargadores(overrides = {}) {
  const llamadas = { datos: [], modelo: [], inventario: [] };
  return {
    llamadas,
    deps: {
      datos: async (...args) => {
        llamadas.datos.push(args);
        return base;
      },
      modelo: async (...args) => {
        llamadas.modelo.push(args);
        return undefined;
      },
      inventario: async (...args) => {
        llamadas.inventario.push(args);
        return undefined;
      },
      ...overrides,
    },
  };
}

test('prepararEscena conserva la selección de recursos de cada modo y del inspector', async () => {
  const casos = [
    ['modelo=original', [undefined, undefined]],
    ['modelo=lidar', ['modelo.json', undefined]],
    ['modelo=personalizado&enriquecimiento=0', ['modelo.json', undefined]],
    ['modelo=original&inspector=1', [undefined, 'inventario.json']],
    ['modelo=lidar&inspector=1', ['modelo.json', 'inventario.json']],
    ['modelo=personalizado&enriquecimiento=0&inspector=1', ['modelo.json', 'inventario.json']],
    ['modelo=personalizado', ['modelo.json', 'inventario.json']],
  ];
  for (const [query, [lidar, archivo]] of casos) {
    const { deps, llamadas } = cargadores();
    await prepararEscena(municipio, new URLSearchParams(query), deps);
    assert.deepEqual(llamadas.datos, [[municipio.nombre, lidar]], query);
    assert.deepEqual(llamadas.modelo, [[query.includes('modelo=personalizado') ? 'edificio' : undefined]], query);
    assert.deepEqual(llamadas.inventario, [[archivo]], query);
  }
});

test('prepararEscena inicia los tres cargadores en paralelo y conserva sus resultados opcionales', async () => {
  const iniciadas = [];
  let resolverDatos;
  const resultado = prepararEscena(municipio, new URLSearchParams('modelo=personalizado'), {
    datos: () => {
      iniciadas.push('datos');
      return new Promise((resolve) => {
        resolverDatos = resolve;
      });
    },
    modelo: async () => {
      iniciadas.push('modelo');
      return undefined;
    },
    inventario: async () => {
      iniciadas.push('inventario');
      return inventario;
    },
  });
  assert.deepEqual(iniciadas, ['datos', 'modelo', 'inventario']);
  resolverDatos(base);
  const escena = await resultado;
  assert.equal(escena.inventario.municipio, municipio.id);
  assert.deepEqual(escena.fichas, new Map());
  assert.deepEqual(escena.aplicados, new Map());
});

test('un inventario incompatible se degrada a la escena base y aplica las zonas de tapias del modelo', async () => {
  const modelo = { sinTapias: [[4, -1, 6, -1, 6, 1, 4, 1]] };
  const { deps } = cargadores({ modelo: async () => modelo, inventario: async () => ({ version: 2 }) });
  const avisos = [];
  const anterior = console.warn;
  console.warn = (...args) => avisos.push(args);
  try {
    const escena = await prepararEscena(municipio, new URLSearchParams('modelo=personalizado'), deps);
    assert.equal(escena.modelo, modelo);
    assert.equal(escena.datos.tapias.length, 2);
    assert.equal(escena.inventario, undefined);
    assert.equal(avisos.length, 1);
  } finally {
    console.warn = anterior;
  }
});

test('un inventario opcional ausente no impide preparar la escena', async () => {
  const { deps } = cargadores();
  const escena = await prepararEscena(municipio, new URLSearchParams('modelo=personalizado'), deps);
  assert.equal(escena.datos.origen.nombre, municipio.nombre);
  assert.equal(escena.inventario, undefined);
});

test('reserva las piezas municipales y LiDAR frente a inventario, y omite solo la ficha inválida', async () => {
  const ids = ['A0000000000001', 'A0000000000002', 'A0000000000003', 'A0000000000004'];
  const edificios = ids.map((id) => ({ id, p: [0, 0, 4, 0, 4, 4], huecos: [], h0: 0, h1: 0, plantas: 2, color: null }));
  const escenaBase = { ...base, edificios, partesLidar: new Map([[ids[1], { cubierta: [], muros: [] }]]) };
  const ficha = (e) => ({
    referencia: e.id,
    huella: { p: e.p, huecos: [] },
    original: { h1: e.h1, plantas: e.plantas, colorCubierta: e.color, colorFachada: null },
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
  });
  const recurso = {
    ...inventario,
    protegidas: [ids[3]],
    fuentes: { fuente: { nombre: 'Fuente de prueba', tipo: 'otro' } },
    partes: {
      [ids[0]]: ficha(edificios[0]),
      [ids[1]]: ficha(edificios[1]),
      [ids[2]]: ficha(edificios[2]),
      [ids[3]]: ficha(edificios[3]),
      [ids[4] ?? 'A0000000000005']: null,
    },
  };
  const modelo = {
    edificios: {
      [ids[0]]: (m) => {
        m.tri([0, 0, 0], [1, 0, 0], [0, 1, 0], '#ffffff');
      },
    },
  };
  const { deps } = cargadores({
    datos: async () => escenaBase,
    modelo: async () => modelo,
    inventario: async () => recurso,
  });
  const avisos = [];
  const anterior = console.warn;
  console.warn = (...args) => avisos.push(args);
  try {
    const preparada = await prepararEscena(municipio, new URLSearchParams('modelo=personalizado'), deps);
    assert.deepEqual([...preparada.aplicados.keys()], [ids[2]]);
    assert.equal(preparada.datos.edificios[0].rasgos, undefined);
    assert.equal(preparada.datos.edificios[1].rasgos, undefined);
    assert.equal(preparada.datos.edificios[2].rasgos.cubierta, '#abcdef');
    assert.equal(preparada.datos.edificios[3].rasgos, undefined);
    assert.equal(preparada.fichas.size, 4);
    assert.equal(avisos.length, 1);
  } finally {
    console.warn = anterior;
  }
});

test('un timeout opcional se degrada sin bloquear el resultado base', async () => {
  const conTimeout =
    (cargar) =>
    async (...args) => {
      try {
        return await conPlazoOpcional(() => cargar(...args), 5);
      } catch {
        return undefined;
      }
    };
  const { deps } = cargadores({
    modelo: conTimeout(() => new Promise(() => {})),
    inventario: conTimeout(() => new Promise(() => {})),
  });
  const preparada = await prepararEscena(municipio, new URLSearchParams('modelo=personalizado'), deps);
  assert.equal(preparada.datos, base);
  assert.equal(preparada.modelo, undefined);
  assert.equal(preparada.inventario, undefined);
});
