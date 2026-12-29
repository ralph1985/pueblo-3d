// Convierte la lista de vistas de un municipio en cámaras concretas, con el motor real.
import { abrirMotor, cargarMunicipio, ejecutarPiezas } from '../caracterizacion/modelos.mjs';
import { caja } from '../caracterizacion/geometria.mjs';
import { cajaDeParte, dentroDe, encuadrar, obstaculosDe, unirCajas } from './encuadre.mjs';

/**
 * Sin lista de vistas, una por cada pieza y elemento del modelo municipal.
 * Las que ya traen `pos` se respetan tal cual, para repetir exactamente una tanda anterior.
 */
export async function resolverVistas(raiz, lista, { aspecto = 1.5 } = {}) {
  if (lista?.every((v) => v.pos)) return lista.map((v) => ({ ...v, nombre: v.nombre ?? v.id }));
  const { motor, cargar, cerrar } = await abrirMotor(raiz);
  try {
    const { municipio, datos } = await cargarMunicipio(motor, raiz);
    const id = municipio.modeloEdificio;
    const modelo = id ? (await cargar(`/src/modelos/${id}/index.ts`)).default : {};
    return vistasDeEscena(datos, lista, piezasDe(motor, modelo, datos), { aspecto, suelo: (x, z) => motor.alturaSuelo(datos, x, z) });
  } finally {
    await cerrar();
  }
}

/** Caja de cada pieza y elemento que el modelo dibuja, por su nombre. */
function piezasDe(motor, modelo, datos) {
  const { edificios, elementos } = ejecutarPiezas(motor, modelo, datos);
  const sueltos = typeof modelo.elementos === 'function' ? { elementos } : elementos;
  return new Map(Object.entries({ ...sueltos, ...edificios }).map(([nombre, pieza]) => [nombre, caja(pieza.pos)]));
}

export function vistasDeEscena(datos, lista, piezas, { suelo, aspecto = 1.5 }) {
  const vistas = lista?.length ? lista : [...piezas].filter(([, c]) => c).map(([id]) => ({ id }));
  if (!vistas.length) throw new Error('No hay vistas: indica IDS o VISTAS');
  return vistas.map((v) => {
    const nombre = v.nombre ?? v.id;
    if (v.pos) return { ...v, nombre };
    const parte = datos.edificios.find((e) => e.id === v.id);
    const objetivo = v.caja ?? unirCajas(parte && cajaDeParte(parte), piezas.get(v.id));
    if (!objetivo) throw new Error(`Vista ${nombre}: no hay parte, pieza ni elemento «${v.id}»`);
    const centro = [0, 2].map((i) => (objetivo.min[i] + objetivo.max[i]) / 2);
    // No estorban el propio inmueble ni las partes que caen dentro de él.
    const propias = new Set(datos.edificios.filter((e) => e.id === v.id
      || (!parte && dentroDe(e.p[0], e.p[1], rectangulo(objetivo))) || dentroDe(...centro, e.p)).map((e) => e.id));
    return { id: v.id, nombre, ...encuadrar(objetivo, {
      suelo, aspecto, obstaculos: obstaculosDe(datos, propias), rumbo: v.rumbo, elevacion: v.elevacion,
    }) };
  });
}

const rectangulo = ({ min, max }) => [min[0], min[2], min[0], max[2], max[0], max[2], max[0], min[2]];
