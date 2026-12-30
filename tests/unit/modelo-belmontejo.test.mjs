// Red de seguridad del modelo de Belmontejo para reorganizar o corregir un inmueble sin tocar los demás.
// La referencia describe lo que hace hoy; no certifica que sea fiel al edificio.
// Ojo: dos paños (6083004WK5068S_part2 y 6183811WK5068S_part1) cambian de triángulos con
// diferencias de 1e-11 en sus vértices, así que reordenar operaciones puede hacerla saltar.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { abrirMotor, caracterizarMunicipio, cargarMunicipio } from '../caracterizacion/modelos.mjs';
import { comprobarReferencia } from '../caracterizacion/referencia.mjs';

const RAIZ = new URL('../..', import.meta.url);
const REFERENCIA = new URL('../fixtures/modelo-belmontejo.json', import.meta.url);

const fichas = await (async () => {
  const { cargar, cerrar } = await abrirMotor(RAIZ);
  try {
    return (await cargar('/src/modelos/belmontejo/index.ts')).fichas;
  } finally {
    await cerrar();
  }
})();

test('el modelo municipal no cambia', async () => {
  const actual = await caracterizarMunicipio(RAIZ, 'belmontejo');
  assert.deepEqual(
    Object.keys(actual.edificios),
    fichas.flatMap((f) => f.partes).sort(),
    'las piezas del modelo ya no coinciden con las partes de las fichas',
  );
  try {
    await comprobarReferencia(REFERENCIA, actual);
  } catch (error) {
    const afectados = fichas.filter((f) => f.partes.some((id) => error.message.includes(id))).map((f) => f.nombre);
    if (afectados.length) error.message = `Inmuebles afectados: ${afectados.join(', ')}.\n${error.message}`;
    throw error;
  }
  for (const { nombre, partes, maxTriangulos } of fichas) {
    const triangulos = partes.reduce((n, id) => n + actual.edificios[id].pieza.triangulos, 0);
    assert.ok(triangulos <= maxTriangulos, `${nombre}: ${triangulos} triángulos, el presupuesto es ${maxTriangulos}`);
  }
});

test('cada ficha declara identidad y procedencia', () => {
  assert.equal(new Set(fichas.map((f) => f.id)).size, fichas.length, 'hay identificadores repetidos');
  for (const { id, nombre, fuentes, medidas } of fichas) {
    assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    for (const [clave, { valor, condicion, fuente }] of Object.entries(medidas)) {
      assert.ok(Number.isFinite(valor), `${nombre}, ${clave}: valor no numérico`);
      assert.ok(['verificada', 'estimada'].includes(condicion), `${nombre}, ${clave}: condición desconocida`);
      assert.ok(Object.hasOwn(fuentes, fuente), `${nombre}, ${clave}: la fuente «${fuente}» no está declarada`);
    }
  }
});

test('la iglesia se reconoce aunque el Catastro intercambie los números de sus partes', async (t) => {
  const { motor, cargar, cerrar } = await abrirMotor(RAIZ);
  t.after(cerrar);
  const { datos } = await cargarMunicipio(motor, RAIZ, 'belmontejo');
  const {
    default: { edificios },
  } = await cargar('/src/modelos/belmontejo/index.ts');
  const partes = ['6185602WK5068N_part1', '6185602WK5068N_part2'];
  const dibujar = (id, como) => {
    const malla = new motor.Malla();
    assert.ok(
      motor.integrarModelo(malla, id, (m) =>
        edificios[como](m, datos, { ...datos.edificios.find((e) => e.id === id), id: como }),
      ),
    );
    return malla.pos;
  };
  partes.forEach((id, i) => assert.deepEqual(dibujar(id, partes[1 - i]), dibujar(id, id)));
});

// --- Colisiones con el pueblo montado como en el visor. ---
const RADIO = 0.35,
  PASO = 0.2; // los de src/mundo/Jugador.tsx

const vertices = (p) => p.flatMap((v, i) => (i % 2 ? [] : [[v, p[i + 1]]]));
const entre = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function distancia([x, z], [ax, az], [bx, bz]) {
  const ux = bx - ax,
    uz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
  return Math.hypot(x - ax - ux * t, z - az - uz * t);
}

/** Camina de frente hacia el punto `t` del paño `a`-`b` desde `lejos` metros por fuera de `planta`. */
function caminar(motor, paredes, planta, a, b, t, lejos) {
  const destino = entre(a, b, t),
    largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let n = [(b[1] - a[1]) / largo, (a[0] - b[0]) / largo];
  if (motor.dentro(destino[0] + n[0] * 0.05, destino[1] + n[1] * 0.05, planta)) n = [-n[0], -n[1]];
  let p = [destino[0] + n[0] * lejos, destino[1] + n[1] * lejos];
  const pasos = Math.ceil(lejos / PASO);
  for (let i = 0; i < pasos; i++)
    p = paredes.mover(p[0], p[1], (-n[0] * lejos) / pasos, (-n[1] * lejos) / pasos, RADIO);
  return distancia(p, a, b);
}

const junto = (d, texto) =>
  assert.ok(Math.abs(d - RADIO) < 0.02, `${texto}: queda a ${d.toFixed(2)} m y debía quedar a ${RADIO} m`);

test('las colisiones del modelo municipal siguen en su sitio', async (t) => {
  const { motor, cargar, cerrar } = await abrirMotor(RAIZ);
  t.after(cerrar);
  const { municipio, datos, inventario } = await cargarMunicipio(motor, RAIZ, 'belmontejo');
  const { default: modelo } = await cargar('/src/modelos/belmontejo/index.ts');
  const { prepararEscena } = await cargar('/src/preparar-escena.ts');
  const { montarMundo } = await cargar('/src/mundo/ensamblar.ts');
  const montar = async (modo) => {
    const escena = await prepararEscena(municipio, new URLSearchParams({ modelo: modo }), {
      datos: async (_, lidar) => (lidar ? datos : { ...datos, partesLidar: undefined }),
      modelo: async (id) => (id ? modelo : undefined),
      inventario: async (archivo) => archivo && structuredClone(inventario),
    });
    return montarMundo(escena.datos, escena.modelo, false).paredes;
  };
  const propio = await montar('personalizado'),
    original = await montar('original');
  const planta = (id) => datos.edificios.find((e) => e.id === id).p;
  // Paño que va del vértice `i` al siguiente del anillo de la parte.
  const pano = (id, i) => {
    const v = vertices(planta(id));
    return [v[i], v[(i + 1) % v.length]];
  };
  const contra = (paredes, id, i, s, lejos) => {
    const [a, b] = pano(id, i);
    return caminar(motor, paredes, planta(id), a, b, s / Math.hypot(b[0] - a[0], b[1] - a[1]), lejos);
  };

  // En las viviendas, el trayecto cruza una tapia generada que el modelo quita (`sinTapias`):
  // con el modelo se llega a la fachada y sin él no. `s` son metros desde el primer vértice.
  const calles = [
    ['Vivienda encalada con porche, fachada a la calle', '6083004WK5068S_part2', 7, 2.67, 3.5],
    ['Vivienda de ladrillo, portillo del patio', '6083010WK5068N_part1', 0, 4.9, 6],
    ['Vivienda con balaustrada, lateral noroeste', '6183811WK5068S_part1', 0, 16, 3.5],
  ];
  for (const [nombre, id, i, s, lejos] of calles) {
    await t.test(nombre, () => {
      junto(contra(propio, id, i, s, lejos), 'con el modelo');
      assert.ok(contra(original, id, i, s, lejos) > 1, 'sin el modelo, la tapia debía cerrar el paso');
    });
  }

  await t.test('Casa Consistorial: portada y puerta del consultorio cerradas', () => {
    junto(contra(propio, '6183022WK5068S_part1', 1, 4.37, 2), 'portada');
    junto(contra(propio, '6183022WK5068S_part1', 2, 18.2, 2), 'segunda puerta lateral');
  });

  await t.test('Iglesia: se pasa entre contrafuertes y la portada no se atraviesa', () => {
    // Paño sur: contrafuertes al 22 % y 46 % de su largo, portada al 70 %.
    const [a, b] = pano('6185602WK5068N_part1', 9),
      largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
    junto(contra(propio, '6185602WK5068N_part1', 9, largo * 0.34, 1.5), 'entre contrafuertes');
    junto(contra(propio, '6185602WK5068N_part1', 9, largo * 0.7, 1.5), 'portada');
  });

  // Colisiones propias del modelo, leídas de la referencia: si la pieza deja de darlas,
  // se avanza más allá de su cara exterior.
  const { edificios } = JSON.parse(await readFile(REFERENCIA, 'utf8'));
  for (const [nombre, id, cuantas] of [
    ['Casa Consistorial: escalera y rampa', '6183022WK5068S_part1', 1],
    ['Iglesia: cinco contrafuertes', '6185602WK5068N_part1', 5],
  ]) {
    await t.test(nombre, () => {
      const { plantas } = edificios[id].pieza.colisiones;
      assert.equal(plantas.length, cuantas);
      plantas.forEach((p, n) => {
        const [, , c, d] = vertices(p);
        junto(caminar(motor, propio, p, c, d, 0.5, 0.8), `planta ${n}`);
      });
    });
  }
});
