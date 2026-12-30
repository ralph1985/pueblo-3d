import assert from 'node:assert/strict';
import test from 'node:test';
import { conHuellaCambiada, sinEdificio } from '../caracterizacion/escenarios.mjs';
import { resumirColisiones, resumirMalla } from '../caracterizacion/geometria.mjs';
import { abrirMotor, caracterizarMunicipio, cargarMunicipio } from '../caracterizacion/modelos.mjs';
import { comprobarReferencia } from '../caracterizacion/referencia.mjs';

const raiz = new URL('../..', import.meta.url);
const CUERPO = '4323502VK3242S_part1';
const AUXILIAR = '4718001VK3241N_part1';
const RUEDO = '4718001VK3241N_part2';
const NAVE = '4818602VK3241N_part1';
const AYUNTAMIENTO = '4321010VK3242S_part3';
const NAVE_CEMENTERIO = '0001037VK3400S_part1';
const CEMENTERIO = ['16157A51605191_part1', '16157A51605191_part2', '16157A51605191_part3'];
const RADIO = 0.35; // Radio del jugador (mundo/Jugador.tsx).

async function abrir(t) {
  const { motor, cargar, cerrar } = await abrirMotor(raiz);
  t.after(cerrar);
  const { datos } = await cargarMunicipio(motor, raiz, 'palomares');
  const { default: modelo, inmuebles } = await cargar('/src/modelos/palomares/index.ts');
  const { Paredes } = await cargar('/src/mundo/colision.ts');
  return { motor, datos, modelo, inmuebles, Paredes };
}

function ejecutar(motor, dibujar) {
  const malla = new motor.Malla();
  const colisiones = motor.integrarModelo(malla, 'pieza', dibujar);
  return { malla, colisiones };
}
const resumir = ({ malla, colisiones }) =>
  colisiones
    ? { estado: 'aceptada', ...resumirMalla(malla), colisiones: resumirColisiones(colisiones) }
    : { estado: 'vacia o rechazada' };

// Un triángulo como texto, para restar mallas y repartirlas por zonas.
const triangulos = ({ pos, col, asp }) =>
  Array.from({ length: pos.length / 9 }, (_, t) =>
    JSON.stringify([pos.slice(t * 9, t * 9 + 9), col.slice(t * 9, t * 9 + 9), asp.slice(t * 12, t * 12 + 12)]),
  );
const aMalla = (lista) => {
  const partes = lista.map(JSON.parse);
  return Object.fromEntries(['pos', 'col', 'asp'].map((k, i) => [k, partes.flatMap((p) => p[i])]));
};
function restar(todos, otros) {
  const quedan = new Map();
  for (const t of otros) quedan.set(t, (quedan.get(t) ?? 0) + 1);
  const solo = todos.filter((t) => {
    const n = quedan.get(t);
    if (n) quedan.set(t, n - 1);
    return !n;
  });
  assert.ok(
    [...quedan.values()].every((n) => !n),
    'La variante no es un subconjunto de la escena completa',
  );
  return solo;
}

const puntos = (p) => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
const media = (lista) => [0, 1].map((k) => lista.reduce((s, p) => s + p[k], 0) / lista.length);

/**
 * `entornoPlaza` monta varias instalaciones en un bloque. El pabellón, el andén principal y el vaso
 * se aíslan con las propias condiciones que los omiten; el resto, por zonas en metros de escena.
 */
function desglosarEntorno(motor, datos, entornoPlaza) {
  const completo = ejecutar(motor, (m) => entornoPlaza(m, datos));
  const todos = triangulos(completo.malla);
  const { segmentos, plantas } = completo.colisiones;
  const cuadrado = ([x, z]) => [x - 1, z - 1, x + 1, z - 1, x + 1, z + 1, x - 1, z + 1];
  const vaso = media(segmentos.slice(1, 5).map((s) => s.slice(0, 2)));
  const variantes = {
    pabellon: { ...datos, edificios: [...datos.edificios, { id: 'solape', p: cuadrado(media(puntos(plantas[0]))) }] },
    andenPrincipal: { ...datos, zonas: datos.zonas.filter((z) => z.nombre !== 'Piscina municipal') },
    vaso: { ...datos, zonas: [...datos.zonas, { tipo: 'piscina', p: cuadrado(vaso) }] },
  };
  const piezas = {},
    condiciones = {};
  let resto = todos;
  for (const [nombre, variante] of Object.entries(variantes)) {
    const sin = ejecutar(motor, (m) => entornoPlaza(m, variante));
    const propios = restar(todos, triangulos(sin.malla));
    resto = restar(resto, propios);
    piezas[nombre] = resumirMalla(aMalla(propios));
    condiciones[`sin ${nombre}`] = {
      triangulos: sin.malla.triangulos,
      segmentos: sin.colisiones.segmentos.length,
      plantas: sin.colisiones.plantas.length,
    };
  }
  const zonas = { padel: [366, 248.5, 378.5, 270.5], fronton: [379, 239, 395, 276], aceras: [315, 202, 380, 248.2] };
  for (const [nombre, [x0, z0, x1, z1]] of Object.entries(zonas)) {
    const propios = resto.filter((t) => {
      const [p] = JSON.parse(t);
      const x = (p[0] + p[3] + p[6]) / 3,
        z = (p[2] + p[5] + p[8]) / 3;
      return x >= x0 && x <= x1 && z >= z0 && z <= z1;
    });
    resto = restar(resto, propios);
    piezas[nombre] = resumirMalla(aMalla(propios));
  }
  assert.equal(resto.length, 0, 'Triángulos de entornoPlaza sin instalación asignada');
  return { piezas, condiciones };
}

/** Lo que la referencia genérica no distingue: cada función que compone `elementos`. */
async function piezasPropias(t) {
  const { motor, datos, modelo } = await abrir(t);
  const { complejo: entornoPlaza, plazaCoso, ayuntamiento } = modelo.elementos;
  assert.deepEqual(Object.keys(modelo.elementos), ['complejo', 'plazaCoso', 'ayuntamiento']);
  const funciones = { entornoPlaza, plazaCoso, fachadaAyuntamiento: ayuntamiento };
  const ejecutadas = Object.entries(funciones).map(([nombre, f]) => [nombre, ejecutar(motor, (m) => f(m, datos))]);
  const fachada = (d) => resumir(ejecutar(motor, (m) => ayuntamiento(m, d)));
  return {
    elementos: Object.fromEntries(ejecutadas.map(([nombre, r]) => [nombre, resumir(r)])),
    entornoPlaza: desglosarEntorno(motor, datos, entornoPlaza),
    fachadaAyuntamiento: {
      sinParte: fachada(sinEdificio(datos, AYUNTAMIENTO)),
      // Comportamiento actual: se sitúa con coordenadas fijas y no comprueba la huella.
      huellaDesplazada: fachada(conHuellaCambiada(datos, AYUNTAMIENTO)).huellas?.posiciones,
    },
  };
}

test('el modelo municipal no cambia', async (t) =>
  comprobarReferencia(new URL('../fixtures/modelo-palomares.json', import.meta.url), {
    ...(await caracterizarMunicipio(raiz, 'palomares')),
    propias: await piezasPropias(t),
  }));

test('cada pieza tiene una ficha coherente y cabe en su presupuesto', async (t) => {
  const { motor, datos, modelo, inmuebles } = await abrir(t);
  const registradas = inmuebles.flatMap((i) => i.piezas);
  assert.deepEqual(
    registradas.toSorted(),
    [...Object.keys(modelo.edificios), ...Object.keys(modelo.elementos)].toSorted(),
  );
  assert.equal(new Set(inmuebles.map((i) => i.ficha.id)).size, inmuebles.length, 'ID repetido');

  for (const { ficha, piezas } of inmuebles) {
    assert.match(ficha.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    // Las sustituciones cubren sus partes; un elemento puede apoyarse en una parte que no sustituye.
    const sustituidas = piezas.filter((p) => Object.hasOwn(modelo.edificios, p));
    if (sustituidas.length) assert.deepEqual(ficha.partes, sustituidas, ficha.id);
    for (const parte of ficha.partes) {
      assert.ok(
        datos.edificios.some((e) => e.id === parte),
        `${ficha.id}: ${parte} no está en la escena`,
      );
    }
    for (const [nombre, medida] of Object.entries(ficha.medidas)) {
      assert.ok(Number.isFinite(medida.valor), `${ficha.id}.${nombre}`);
      assert.ok(['verificada', 'estimada'].includes(medida.condicion), `${ficha.id}.${nombre}`);
      assert.ok(Object.hasOwn(ficha.fuentes, medida.fuente), `${ficha.id}.${nombre}: fuente sin declarar`);
    }
    const triangulos = piezas.reduce((suma, pieza) => {
      const edificio = datos.edificios.find((e) => e.id === pieza);
      const { malla } = ejecutar(motor, (m) =>
        Object.hasOwn(modelo.edificios, pieza)
          ? modelo.edificios[pieza](m, datos, edificio)
          : modelo.elementos[pieza](m, datos),
      );
      assert.ok(malla.triangulos, `${pieza} no dibuja nada`);
      return suma + malla.triangulos;
    }, 0);
    assert.ok(triangulos <= ficha.maxTriangulos, `${ficha.id}: ${triangulos} de ${ficha.maxTriangulos} triángulos`);
  }
});

test('la pieza auxiliar de la piscina admite hoy una huella desplazada 2 m', async (t) => {
  const { motor, datos, modelo } = await abrir(t);
  const movidos = conHuellaCambiada(datos, AUXILIAR);
  const parte = movidos.edificios.find((e) => e.id === AUXILIAR);
  const { colisiones } = ejecutar(motor, (m) => modelo.edificios[AUXILIAR](m, movidos, parte));
  // Comportamiento actual, no correcto: su anclaje tolera hasta 2 m y las demás piezas la rechazan.
  assert.ok(colisiones);
});

test('las colisiones del modelo bloquean muros y dejan pasar por los huecos', async (t) => {
  const { motor, datos, modelo, Paredes } = await abrir(t);
  const motorSolo = new Paredes(motor.mallaEdificios(datos).segmentos);
  const conModelo = new Paredes(motor.mallaEdificios(datos, modelo).segmentos);
  const andar = (paredes, desde, hasta) => paredes.mover(...desde, hasta[0] - desde[0], hasta[1] - desde[1], RADIO);
  const mas = (p, n, d) => [p[0] + n[0] * d, p[1] + n[1] * d];
  const distancia = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const huellaDe = (id) => datos.edificios.find((e) => e.id === id).p;

  // Cara de un polígono elegida por `criterio`, con su normal hacia fuera.
  function cara(poligono, criterio) {
    const p = puntos(poligono);
    const caras = p.map((a, i) => {
      const b = p[(i + 1) % p.length],
        m = media([a, b]),
        largo = distancia(a, b);
      let n = [(b[1] - a[1]) / largo, (a[0] - b[0]) / largo];
      if (motor.dentro(...mas(m, n, 0.01), poligono)) n = [-n[0], -n[1]];
      return { m, n, largo };
    });
    return caras.reduce((mejor, c) => (criterio(c) > criterio(mejor) ? c : mejor));
  }
  // Camina de frente contra la cara y comprueba que se queda a un radio de ella.
  function choca(nombre, { m, n }, paredes = conModelo, desde = 1.5) {
    const [x, z] = andar(paredes, mas(m, n, desde), mas(m, n, -0.6));
    const resto = (x - m[0]) * n[0] + (z - m[1]) * n[1];
    assert.ok(Math.abs(resto - RADIO) < 0.02, `${nombre}: queda a ${resto.toFixed(2)} m de la cara`);
  }
  function pasa(nombre, desde, hasta, paredes = conModelo) {
    const fin = andar(paredes, desde, hasta);
    assert.ok(distancia(fin, hasta) < 1e-6, `${nombre}: desviado ${distancia(fin, hasta).toFixed(2)} m`);
  }

  await t.test('iglesia: pilastras de la portada y paso entre ellas', () => {
    const cuerpo = datos.edificios.find((e) => e.id === CUERPO);
    const { plantas } = ejecutar(motor, (m) => modelo.edificios[CUERPO](m, datos, cuerpo)).colisiones;
    // La cara frontal es la más separada de las paredes de la huella.
    const alMuro = ([x, z], [ax, az], [bx, bz]) => {
      const t = Math.max(
        0,
        Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)),
      );
      return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
    };
    const muros = puntos(cuerpo.p);
    const lejosDeLaIglesia = (c) => Math.min(...muros.map((a, i) => alMuro(c.m, a, muros[(i + 1) % muros.length])));
    const frentes = plantas.slice(0, 2).map((p) => cara(p, lejosDeLaIglesia));
    for (const [i, f] of frentes.entries()) {
      choca(`pilastra ${i}`, f);
      pasa(`pilastra ${i} sin modelo`, mas(f.m, f.n, 1.5), mas(f.m, f.n, -0.6), motorSolo);
    }
    const centro = media(frentes.map((f) => f.m)),
      { n } = frentes[0];
    pasa('arco de la portada', mas(centro, n, 1.5), mas(centro, n, -0.9));
  });

  await t.test('plaza de toros, auxiliar y nave: perímetro sin huecos', () => {
    for (const id of [RUEDO, AUXILIAR, NAVE]) {
      const lado = cara(huellaDe(id), (c) => c.largo);
      choca(id, lado);
    }
    const centro = media(puntos(huellaDe(RUEDO)));
    const [x, z] = andar(conModelo, centro, [centro[0] + 25, centro[1]]);
    assert.ok(motor.dentro(x, z, huellaDe(RUEDO)), 'Se sale del ruedo atravesando el muro');
  });

  const { segmentos, plantas } = ejecutar(motor, (m) => modelo.elementos.complejo(m, datos)).colisiones;
  const [red, ...vaso] = segmentos.slice(0, 5);
  const [pabellon, muroLargo, muroCorto] = plantas;

  await t.test('pabellón y vaso pequeño bloquean', () => {
    const lado = cara(pabellon, (c) => c.largo);
    choca('pabellón', lado);
    pasa('pabellón sin modelo', mas(lado.m, lado.n, 1.5), mas(lado.m, lado.n, -0.6), motorSolo);
    const borde = cara(
      vaso.flatMap((s) => s.slice(0, 2)),
      (c) => c.largo,
    );
    choca('vaso', borde);
    pasa('vaso sin modelo', mas(borde.m, borde.n, 1.5), mas(borde.m, borde.n, -0.6), motorSolo);
  });

  await t.test('frontón: muros en L y lado abierto', () => {
    const [p2, p3] = puntos(muroLargo),
      [p1] = puntos(muroCorto);
    const p0 = [p1[0] + p3[0] - p2[0], p1[1] + p3[1] - p2[1]];
    const centro = media([p0, p1, p2, p3]);
    const haciaLaPista = (c) => -distancia(c.m, centro);
    for (const [nombre, muro] of [
      ['muro largo', muroLargo],
      ['muro corto', muroCorto],
    ]) {
      const f = cara(muro, haciaLaPista);
      choca(nombre, f);
      pasa(`${nombre} sin modelo`, mas(f.m, f.n, 1.5), mas(f.m, f.n, -0.6), motorSolo);
    }
    const abierto = cara([p0, p1, p2, p3].flat(), (c) => (distancia(c.m, media([p3, p0])) < 0.01 ? 1 : 0));
    pasa('entrada por el lado abierto', mas(abierto.m, abierto.n, 2), centro);
  });

  await t.test('pádel: la red corta la pista y se rodea por su extremo', () => {
    const a = red.slice(0, 2),
      b = red.slice(2),
      largo = distancia(a, b);
    const u = [(b[0] - a[0]) / largo, (b[1] - a[1]) / largo],
      n = [-u[1], u[0]],
      m = media([a, b]);
    choca('red', { m, n });
    pasa('red sin modelo', mas(m, n, 1.5), mas(m, n, -0.6), motorSolo);
    const fuera = mas(b, u, 1);
    pasa('extremo de la red', mas(fuera, n, 1.5), mas(fuera, n, -1.5));
  });
});

for (const [nombre, ids] of [
  ['la nave junto al cementerio', [NAVE_CEMENTERIO]],
  ['el cementerio', CEMENTERIO],
]) {
  test(`${nombre}: rechaza otra huella y conserva las paredes de su perímetro`, async (t) => {
    const { motor, datos, modelo, Paredes } = await abrir(t);
    const conModelo = new Paredes(motor.mallaEdificios(datos, modelo).segmentos);
    for (const id of ids) {
      const movidos = conHuellaCambiada(datos, id);
      const parte = movidos.edificios.find((e) => e.id === id);
      assert.equal(ejecutar(motor, (m) => modelo.edificios[id](m, movidos, parte)).colisiones, undefined, id);

      // Lado más largo: se camina de frente contra él desde los dos lados.
      const p = puntos(datos.edificios.find((e) => e.id === id).p);
      const [a, b] = p
        .map((q, i) => [q, p[(i + 1) % p.length]])
        .reduce((x, y) =>
          Math.hypot(y[1][0] - y[0][0], y[1][1] - y[0][1]) > Math.hypot(x[1][0] - x[0][0], x[1][1] - x[0][1]) ? y : x,
        );
      const largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = [(b[1] - a[1]) / largo, (a[0] - b[0]) / largo];
      const centro = media([a, b]);
      for (const s of [1, -1]) {
        const [x, z] = conModelo.mover(
          centro[0] + n[0] * s,
          centro[1] + n[1] * s,
          -n[0] * 1.6 * s,
          -n[1] * 1.6 * s,
          RADIO,
        );
        const resto = ((x - centro[0]) * n[0] + (z - centro[1]) * n[1]) * s;
        assert.ok(Math.abs(resto - RADIO) < 0.02, `${id}: queda a ${resto.toFixed(2)} m`);
      }
    }
  });
}

test('la tapia del acceso a la nave solo se retira si la nave se dibuja', async (t) => {
  const { motor, datos, modelo } = await abrir(t);
  const zona = modelo.sinTapias.find((z) => z.pieza === NAVE_CEMENTERIO);
  assert.ok(zona);
  const despejar = (aceptada) =>
    motor.despejarTapias(
      datos,
      motor.resolverZonas([zona], datos.origen, () => aceptada),
    ).tapias;
  assert.equal(despejar(false), datos.tapias);
  assert.equal(despejar(true).filter((q, i) => q !== datos.tapias[i]).length > 0, true);
});
