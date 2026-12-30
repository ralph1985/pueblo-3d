// Caracterización de un ModeloMunicipal: ejecuta cada pieza por separado con el motor real.
// No juzga el resultado; lo describe para compararlo con una referencia versionada.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { carpetaPueblo } from '../../scripts/pueblo.ts';
import { conHuellaCambiada, conOrigenDesplazado, sinEdificio } from './escenarios.mjs';
import { caja, huella, redondear, resumirColisiones, resumirMalla, unir } from './geometria.mjs';

/** Carga el motor de `raiz` con Vite, que resuelve las importaciones sin extensión y los JSON de los modelos. */
export async function abrirMotor(raiz) {
  const server = await createServer({
    root: raiz instanceof URL ? fileURLToPath(raiz) : raiz,
    configFile: false,
    server: { middlewareMode: true, ws: false },
    appType: 'custom',
    logLevel: 'silent',
    optimizeDeps: { noDiscovery: true },
  });
  const cargar = (ruta) => server.ssrLoadModule(ruta);
  try {
    const motor = {};
    for (const ruta of [
      'datos',
      'geografia',
      'lidar',
      'preparar-escena',
      'mundo/edificios',
      'mundo/malla',
      'modelos/geometria',
      'modelos/tapias',
    ])
      Object.assign(motor, await cargar(`/src/${ruta}.ts`));
    return { motor, cargar, cerrar: () => server.close() };
  } catch (error) {
    await server.close();
    throw error;
  }
}

/** Lee `config.json` y `public/data/` del pueblo como el visor, sin red. Sin `pueblo`, los de la raíz. */
export async function cargarMunicipio(motor, raiz, pueblo = process.env.PUEBLO) {
  const repo = raiz instanceof URL ? fileURLToPath(raiz) : raiz;
  const base = join(repo, carpetaPueblo(repo, pueblo));
  const leer = async (ruta) => JSON.parse(await readFile(join(base, ruta), 'utf8'));
  const municipio = await leer('config.json');
  const json = motor.leerJsonEscena(await leer('public/data/pueblo.json'));
  const bin = await readFile(join(base, 'public/data/terreno.bin'));
  const datos = { ...json, ...motor.decodificarTerreno(json.terreno, new Uint8Array(bin).buffer) };
  if (municipio.modeloLidar) {
    datos.partesLidar = motor.validarModeloLidar(await leer(`public/data/${municipio.modeloLidar}`), json).partes;
  }
  const inventario = municipio.inventarioEdificios && (await leer(`public/data/${municipio.inventarioEdificios}`));
  return { municipio, datos, inventario };
}

/** Ejecuta una pieza aislada y la clasifica con las mismas reglas que el visor (`integrarModelo`). */
function ejecutar(motor, id, dibujar) {
  let devuelto, fallo, emitida;
  const destino = new motor.Malla();
  const avisos = [];
  const aviso = console.warn;
  console.warn = (...a) => avisos.push(a);
  let colisiones;
  try {
    colisiones = motor.integrarModelo(destino, id, (malla) => {
      emitida = malla;
      try {
        return (devuelto = dibujar(malla));
      } catch (error) {
        fallo = error;
        throw error;
      }
    });
  } finally {
    console.warn = aviso;
  }
  if (colisiones)
    return {
      resumen: { estado: 'aceptada', ...resumirMalla(destino), colisiones: resumirColisiones(colisiones) },
      pos: destino.pos,
    };
  const estado = fallo ? 'lanza' : devuelto === false ? 'rechaza' : emitida.triangulos ? 'invalida' : 'vacia';
  const motivo = fallo?.message ?? avisos[0]?.[1]?.message;
  return { resumen: { estado, ...(motivo && { motivo }) }, pos: [] };
}

export function ejecutarPiezas(motor, modelo, datos) {
  const edificios = {};
  for (const id of Object.keys(modelo.edificios ?? {}).sort()) {
    const edificio = datos.edificios.find((e) => e.id === id);
    edificios[id] = edificio
      ? ejecutar(motor, id, (m) => modelo.edificios[id](m, { ...datos }, edificio))
      : { resumen: { estado: 'ausente' }, pos: [] };
  }
  const correr = (nombre, dibujar) => ejecutar(motor, nombre, (m) => dibujar(m, { ...datos }));
  // Una función es un único resultado, como siempre; con nombres, uno por elemento.
  const elementos =
    typeof modelo.elementos === 'function'
      ? correr('elementos', modelo.elementos)
      : modelo.elementos && Object.fromEntries(Object.entries(modelo.elementos).map(([n, d]) => [n, correr(n, d)]));
  return { edificios, elementos };
}

/** Qué se dibuja para una parte, según el propio montaje de edificios del visor. */
function dibujado(motor, escena, id, pieza) {
  const edificio = escena.datos.edificios.find((e) => e.id === id);
  if (!edificio) return null;
  const dibujar = escena.modelo?.edificios?.[id];
  const aviso = console.warn;
  console.warn = () => {};
  let montado;
  try {
    // Solo esta parte, pero la pieza sigue recibiendo la escena completa.
    montado = motor.mallaEdificios(
      { ...escena.datos, edificios: [edificio] },
      dibujar && { edificios: { [id]: (m, _, e) => dibujar(m, { ...escena.datos }, e) } },
    );
  } finally {
    console.warn = aviso;
  }
  const malla = unir([montado.malla, ...montado.detalles.map((d) => d.malla)]);
  const propia =
    pieza?.resumen.estado === 'aceptada' && huella(malla.pos.map(redondear)) === pieza.resumen.huellas.posiciones;
  const fuente = propia ? 'personalizado' : escena.datos.partesLidar?.has(id) ? 'lidar' : 'procedural';
  const { triangulos, caja } = resumirMalla(malla);
  return { fuente, triangulos, caja, inventarioAplicado: escena.aplicados.has(id) };
}

/** `sinTapias` en coordenadas de `datos`, con las piezas que se aceptan en esa escena. */
function zonasDe(motor, modelo, datos, piezas) {
  const aceptada = (nombre) => {
    const pieza =
      piezas.edificios[nombre] ?? (typeof modelo.elementos === 'object' ? piezas.elementos?.[nombre] : undefined);
    return pieza?.resumen.estado === 'aceptada';
  };
  return motor.resolverZonas(modelo.sinTapias ?? [], datos.origen, aceptada);
}

function tapias(motor, datos, zonas = []) {
  const afectadas = [];
  (datos.tapias ?? []).forEach((t, n) => {
    const quedan = motor.despejarTapias({ tapias: [t] }, zonas).tapias;
    if (quedan.length === 1 && quedan[0] === t) return;
    afectadas.push({ tapia: n, original: t.map(redondear), quedan: quedan.map((q) => q.map(redondear)) });
  });
  return { total: datos.tapias?.length ?? 0, afectadas };
}

// Cuánto se separa en metros la caja envolvente al deshacer el cambio de origen. No se comparan
// vértices uno a uno: en una longitud exacta, el ruido puede cambiar el número de subdivisiones.
function desviacion(motor, antes, despues, origenAntes, origenDespues) {
  if (!antes.length || !despues.length) return null;
  const volver = motor.transformarEscena(origenDespues, origenAntes);
  const devueltos = [];
  for (let i = 0; i < despues.length; i += 3) devueltos.push(...volver([despues[i], despues[i + 1], despues[i + 2]]));
  const a = caja(antes),
    b = caja(devueltos);
  const maxima = Math.max(...['min', 'max'].flatMap((k) => a[k].map((v, i) => Math.abs(v - b[k][i]))));
  return Math.round(maxima * 1000) / 1000;
}

const breve = ({ resumen }) => ({
  estado: resumen.estado,
  ...(resumen.motivo && { motivo: resumen.motivo }),
  ...(resumen.huellas && { triangulos: resumen.triangulos, huella: resumen.huellas.posiciones }),
});

export async function caracterizarModelo(motor, { municipio, datos, modelo, inventario }) {
  const conModelo = { ...municipio, modeloEdificio: municipio.modeloEdificio ?? municipio.id };
  const preparar = async (base, modo = 'personalizado', conInventario = true) => {
    const aviso = console.warn;
    console.warn = () => {};
    try {
      return await motor.prepararEscena(conModelo, new URLSearchParams({ modelo: modo }), {
        datos: async (_, lidar) => (lidar ? base : { ...base, partesLidar: undefined }),
        modelo: async (id) => (id ? modelo : undefined),
        inventario: async (archivo) => (archivo && conInventario ? structuredClone(inventario) : undefined),
      });
    } finally {
      console.warn = aviso;
    }
  };

  const escena = await preparar(datos);
  const piezas = ejecutarPiezas(motor, modelo, escena.datos);
  const ids = Object.keys(piezas.edificios);
  const otrosModos = { original: await preparar(datos, 'original'), lidar: await preparar(datos, 'lidar') };

  const edificios = {};
  for (const id of ids) {
    const parte = datos.edificios.find((e) => e.id === id);
    const ausente = await preparar(sinEdificio(datos, id));
    const cambiada = await preparar(conHuellaCambiada(datos, id));
    const trasCambio = ejecutarPiezas(motor, { edificios: { [id]: modelo.edificios[id] } }, cambiada.datos).edificios[
      id
    ];
    edificios[id] = {
      parte: parte
        ? {
            huella: huella([parte.p, parte.huecos ?? []]),
            vertices: parte.p.length / 2,
            huecos: parte.huecos?.length ?? 0,
            h0: parte.h0,
            h1: parte.h1,
          }
        : null,
      pieza: piezas.edificios[id].resumen,
      fallback: {
        original: dibujado(motor, otrosModos.original, id),
        lidar: dibujado(motor, otrosModos.lidar, id),
        personalizado: dibujado(motor, escena, id, piezas.edificios[id]),
      },
      referenciaAusente: {
        dibujado: dibujado(motor, ausente, id),
        tapiasAfectadas: tapias(
          motor,
          sinEdificio(datos, id),
          zonasDe(motor, modelo, datos, {
            ...piezas,
            edificios: { ...piezas.edificios, [id]: { resumen: { estado: 'ausente' } } },
          }),
        ).afectadas.length,
      },
      huellaCambiada: parte ? { ...breve(trasCambio), dibujado: dibujado(motor, cambiada, id, trasCambio) } : null,
    };
  }

  const movidos = conOrigenDesplazado(datos, motor.transformarEscena);
  // Sin inventario: está ligado al origen y no interviene en las piezas propias.
  const movida = await preparar(movidos, 'personalizado', false);
  const trasMover = ejecutarPiezas(motor, modelo, movida.datos);
  const comparar = (antes, { resumen, pos }) => ({
    estado: resumen.estado,
    ...(resumen.motivo && { motivo: resumen.motivo }),
    ...(pos.length && { triangulos: resumen.triangulos }),
    desviacionCajaM: desviacion(motor, antes.pos, pos, datos.origen, movida.datos.origen),
  });
  const zonas = zonasDe(motor, modelo, datos, piezas);
  const sinTapias = tapias(motor, datos, zonas);
  const tapiasMovidas = tapias(motor, movidos, zonasDe(motor, modelo, movida.datos, trasMover)).afectadas.map(
    (a) => a.tapia,
  );
  const porElemento = (f) =>
    !piezas.elementos
      ? null
      : typeof modelo.elementos === 'function'
        ? f(piezas.elementos, trasMover.elementos)
        : Object.fromEntries(
            Object.keys(modelo.elementos).map((n) => [n, f(piezas.elementos[n], trasMover.elementos[n])]),
          );
  const { casco, entorno } = datos;

  return {
    escena: {
      origen: datos.origen,
      terreno: huella([casco, entorno].map((r) => [r.x0, r.z0, r.paso, r.nx, r.nz, [...r.v]])),
    },
    edificios,
    elementos: porElemento((pieza) => pieza.resumen),
    sinTapias: { poligonos: zonas.map((z) => z.map(redondear)), ...sinTapias },
    origenDesplazado: {
      edificios: Object.fromEntries(ids.map((id) => [id, comparar(piezas.edificios[id], trasMover.edificios[id])])),
      elementos: porElemento(comparar),
      tapiasAfectadas: tapiasMovidas,
    },
  };
}

/** Caracteriza el modelo de un pueblo. Sin `pueblo`, el configurado en `raiz`. */
export async function caracterizarMunicipio(raiz, pueblo = process.env.PUEBLO) {
  const { motor, cargar, cerrar } = await abrirMotor(raiz);
  try {
    const entrada = await cargarMunicipio(motor, raiz, pueblo);
    const id = entrada.municipio.modeloEdificio;
    if (!id) throw new Error('La configuración no declara modeloEdificio');
    const { default: modelo } = await cargar(`/src/modelos/${id}/index.ts`);
    return await caracterizarModelo(motor, { ...entrada, modelo });
  } finally {
    await cerrar();
  }
}
