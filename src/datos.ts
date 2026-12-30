import type { RasgosEdificio } from './inventario';
import type { OrigenEscena } from './geografia';
import type { PiezasEvaluadas } from './modelos/geometria.ts';
import { conPlazoOpcional } from './recursos-opcionales.ts';
import { MAX_BYTES_LIDAR, nombreArchivoLidar, validarModeloLidar, type Fuente, type ParteLidar } from './lidar.ts';

export type Edificio = {
  id: string;
  p: number[];
  huecos?: number[][];
  plantas: number | null;
  sotanos?: number;
  h0: number;
  h1: number;
  color: string | null;
  uso?: string;
  estado?: string;
  ano?: number;
  fuente?: string;
  especial?: string;
  fachada?: Fachada;
  rasgos?: RasgosEdificio;
};
export type Fachada = {
  m: string;
  c: string;
  k: string;
  b?: number;
  arco?: number;
  z?: number;
  e?: string;
  frente?: number[];
  h?: string;
  zc?: string;
  pb?: number;
  pj?: number;
  rc?: string;
  q?: number;
  al?: string;
  bc?: number;
  mi?: number;
  ch?: number;
  rj?: number;
  po?: string;
  pu?: string;
  te?: number;
  mp?: number;
  gw?: number;
  gh?: number;
  otras?: { frente: number[]; h: string }[];
};
export type Calle = { id: number; tipo: string; nombre?: string; ancho: number; firme?: string; p: number[] };
export type Zona = { id?: number; tipo: string; nombre?: string; p: number[]; huecos?: number[][] };
export type Poi = { nombre: string; tipo: string | null; x: number; y: number; z: number };
type MetaRejilla = { x0: number; z0: number; paso: number; nx: number; nz: number; offset: number };
export type Rejilla = MetaRejilla & { v: Int16Array };
type Json = {
  version?: number;
  origen: OrigenEscena;
  inicio?: { x: number; z: number; rumbo: number };
  terreno: { casco: MetaRejilla; entorno: MetaRejilla; colorCasco?: number };
  edificios: Edificio[];
  calles: Calle[];
  cauces: Calle[];
  zonas: Zona[];
  pois: Poi[];
  arboles?: number[][];
  tapias?: number[][];
  tapiaTipos?: TipoTapia[];
  sinContencion?: number[][];
  marquesinas?: number[][];
  mobiliario?: { t: string; x: number; z: number; r?: number }[];
  attribution: { texto: string; fuentes: Fuente[] };
};
export type TipoTapia = {
  tipo?:
    'piedra' | 'encalada' | 'sillar' | 'tapial' | 'poyete' | 'verja' | 'barandilla' | 'jardin' | 'malla' | 'terraza';
  alto?: number;
  color?: string;
  teja?: boolean;
  opaca?: boolean;
  murete?: number;
  porton?: 'no' | 'madera' | 'verde' | 'gris' | 'arco';
  porton_en?: [number, number];
  porton_w?: number;
  porton_h?: number;
  reja_color?: string;
  reja_h?: number;
};
export type Datos = Json & {
  casco: Rejilla;
  entorno: Rejilla;
  colorCasco?: Uint8Array;
  partesLidar?: ReadonlyMap<string, ParteLidar>;
  piezas?: PiezasEvaluadas;
};

function validarRejillas(terreno: Json['terreno'] | undefined) {
  if (!terreno || typeof terreno !== 'object') throw new Error('Metadatos de terreno inválidos');
  let offset = 0;
  for (const [nombre, paso, minimo] of [
    ['casco', 5, 2],
    ['entorno', 25, SALTO_ENTORNO + 1],
  ] as const) {
    const r = terreno[nombre];
    if (
      !r ||
      r.offset !== offset ||
      r.paso !== paso ||
      !Number.isSafeInteger(r.nx) ||
      r.nx < minimo ||
      !Number.isSafeInteger(r.nz) ||
      r.nz < minimo ||
      !Number.isFinite(r.x0) ||
      !Number.isFinite(r.z0)
    ) {
      throw new Error(`Metadatos o dimensiones inválidos en rejilla ${nombre}`);
    }
    offset += r.nx * r.nz * 2;
  }
  if (terreno.colorCasco !== undefined) {
    if (terreno.colorCasco !== offset) throw new Error('Offset inválido de la rejilla de color');
    offset += terreno.casco.nx * terreno.casco.nz * 3;
  }
  if (!Number.isSafeInteger(offset)) throw new Error('Dimensiones de terreno fuera de rango');
  return offset;
}

function secuencia(p: unknown, paso: number): p is number[] {
  return Array.isArray(p) && p.length >= 6 && p.length % paso === 0 && p.every(Number.isFinite);
}

export function leerJsonEscena(valor: unknown): Json {
  if (!valor || typeof valor !== 'object') throw new Error('Documento de escena inválido');
  const doc = valor as Partial<Json>;
  if (doc.version !== undefined && doc.version !== 1) throw new Error('Versión de escena no compatible');
  if (
    typeof doc.origen?.nombre !== 'string' ||
    !Number.isFinite(doc.origen.lat) ||
    !Number.isFinite(doc.origen.lon) ||
    !Number.isFinite(doc.origen.alt)
  ) {
    throw new Error('Origen de escena inválido');
  }
  validarRejillas(doc.terreno);
  const anillosValidos = (pieza: Edificio | Zona) =>
    pieza &&
    secuencia(pieza.p, 2) &&
    (pieza.huecos === undefined || (Array.isArray(pieza.huecos) && pieza.huecos.every((h) => secuencia(h, 2))));
  if (
    !Array.isArray(doc.edificios) ||
    !doc.edificios.every(
      (e) => anillosValidos(e) && typeof e.id === 'string' && Number.isFinite(e.h0) && Number.isFinite(e.h1),
    )
  ) {
    throw new Error('Geometría o alturas inválidas en edificios');
  }
  if (!Array.isArray(doc.zonas) || !doc.zonas.every(anillosValidos)) throw new Error('Geometría inválida en zonas');
  if (
    !Array.isArray(doc.calles) ||
    !doc.calles.every((c) => c && secuencia(c.p, 3)) ||
    !Array.isArray(doc.cauces) ||
    !doc.cauces.every((c) => c && secuencia(c.p, 3))
  ) {
    throw new Error('Geometría inválida en calles o cauces');
  }
  if (
    !Array.isArray(doc.pois) ||
    !doc.pois.every(
      (p) => p && typeof p.nombre === 'string' && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z),
    )
  ) {
    throw new Error('Puntos de interés inválidos');
  }
  if (
    typeof doc.attribution?.texto !== 'string' ||
    !Array.isArray(doc.attribution.fuentes) ||
    !doc.attribution.fuentes.every(
      (f) => f && typeof f.nombre === 'string' && typeof f.licencia === 'string' && typeof f.url === 'string',
    )
  ) {
    throw new Error('Atribuciones inválidas');
  }
  return doc as Json;
}

const LITTLE_ENDIAN = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;

export function decodificarTerreno(terreno: Json['terreno'], bin: ArrayBuffer) {
  if (bin.byteLength !== validarRejillas(terreno))
    throw new Error('La longitud del terreno no coincide con sus rejillas');
  const rejilla = (m: MetaRejilla): Rejilla => {
    const n = m.nx * m.nz;
    if (LITTLE_ENDIAN) return { ...m, v: new Int16Array(bin, m.offset, n) };
    const lectura = new DataView(bin, m.offset, n * 2);
    const v = new Int16Array(n);
    for (let i = 0; i < n; i++) v[i] = lectura.getInt16(i * 2, true);
    return { ...m, v };
  };
  const { casco, entorno, colorCasco } = terreno;
  return {
    casco: rejilla(casco),
    entorno: rejilla(entorno),
    colorCasco: colorCasco === undefined ? undefined : new Uint8Array(bin, colorCasco, casco.nx * casco.nz * 3),
  };
}

export async function cargarDatos(nombre: string, archivoLidar?: string): Promise<Datos> {
  const base = import.meta.env.BASE_URL;
  const recurso = async (archivo: string, signal?: AbortSignal) => {
    const r = await fetch(`${base}data/${archivo}`, { signal });
    if (!r.ok) throw new Error(`${archivo}: HTTP ${r.status}`);
    return r;
  };
  const leerLidar = async (archivo: string | undefined, escena: Promise<Json>) => {
    if (!archivo) return;
    try {
      if (!nombreArchivoLidar(archivo)) throw new Error('Nombre de archivo LiDAR inválido');
      const cargarLidar = conPlazoOpcional(async (signal) => {
        const respuesta = await recurso(archivo, signal);
        if (Number(respuesta.headers.get('Content-Length')) > MAX_BYTES_LIDAR)
          throw new Error('Archivo LiDAR demasiado grande');
        const binario = await respuesta.arrayBuffer();
        if (binario.byteLength > MAX_BYTES_LIDAR) throw new Error('Archivo LiDAR demasiado grande');
        return JSON.parse(new TextDecoder().decode(binario)) as unknown;
      });
      const [modelo, json] = await Promise.all([cargarLidar, escena]);
      const resultado = validarModeloLidar(modelo, json, (id, error) =>
        console.warn(`Parte LiDAR ${id} omitida de ${archivo}`, error),
      );
      if (resultado.partes.size) return resultado;
    } catch (error) {
      console.warn(`Modelo LiDAR ${archivo} omitido`, error);
    }
  };
  const escenario = recurso('pueblo.json').then(async (r) => {
    const json = leerJsonEscena(await r.json());
    if (json.origen.nombre !== nombre) throw new Error('Los datos corresponden a otra configuración municipal');
    return json;
  });
  const baseEscena = Promise.all([escenario, recurso('terreno.bin').then((r) => r.arrayBuffer())]).then(
    ([json, bin]) => ({ json, terreno: decodificarTerreno(json.terreno, bin) }),
  );
  const [{ json, terreno }, modelo] = await Promise.all([baseEscena, leerLidar(archivoLidar, escenario)]);
  return {
    ...json,
    ...terreno,
    partesLidar: modelo?.partes,
    attribution: modelo
      ? { ...json.attribution, fuentes: [...json.attribution.fuentes, modelo.fuente] }
      : json.attribution,
  };
}

export const cota = (r: Rejilla, i: number, j: number) => r.v[j * r.nx + i] / 10;

export function alturaRejilla(r: Rejilla, x: number, z: number, salto = 1): number | null {
  const paso = r.paso * salto;
  const u = (x - r.x0) / paso,
    w = (z - r.z0) / paso;
  const ni = Math.floor((r.nx - 1) / salto),
    nj = Math.floor((r.nz - 1) / salto);
  if (ni < 1 || nj < 1 || u < 0 || w < 0 || u > ni || w > nj) return null;
  const i = Math.min(Math.floor(u), ni - 1),
    j = Math.min(Math.floor(w), nj - 1);
  const fx = u - i,
    fz = w - j;
  const a = cota(r, i * salto, j * salto),
    b = cota(r, (i + 1) * salto, j * salto);
  const c = cota(r, i * salto, (j + 1) * salto),
    d = cota(r, (i + 1) * salto, (j + 1) * salto);
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

export const SALTO_ENTORNO = 2;

export function alturaTerreno(d: Datos, x: number, z: number): number {
  return alturaRejilla(d.casco, x, z) ?? alturaRejilla(d.entorno, x, z, SALTO_ENTORNO) ?? 0;
}

export type SueloExtra = {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  dentro: (x: number, z: number) => boolean;
  y: (x: number, z: number) => number;
};
const EXTRA = new WeakMap<Datos, SueloExtra[]>();
export function registrarSuelo(d: Datos, s: SueloExtra, primero = false) {
  const l = EXTRA.get(d) ?? [];
  if (primero) l.unshift(s);
  else l.push(s);
  EXTRA.set(d, l);
}

export function alturaSuelo(d: Datos, x: number, z: number): number {
  for (const s of EXTRA.get(d) ?? [])
    if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.dentro(x, z)) return s.y(x, z);
  return alturaTerreno(d, x, z);
}

export function pares(p: number[]): [number, number][] {
  const r: [number, number][] = [];
  for (let k = 0; k < p.length; k += 2) r.push([p[k], p[k + 1]]);
  return r;
}

export function dentro(x: number, z: number, p: number[]): boolean {
  let s = false;
  for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) {
    const xa = p[a],
      za = p[a + 1],
      xb = p[b],
      zb = p[b + 1];
    if (za > z !== zb > z && x < ((xb - xa) * (z - za)) / (zb - za) + xa) s = !s;
  }
  return s;
}

export function caja(p: number[]) {
  let x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity;
  for (let k = 0; k < p.length; k += 2) {
    x0 = Math.min(x0, p[k]);
    x1 = Math.max(x1, p[k]);
    z0 = Math.min(z0, p[k + 1]);
    z1 = Math.max(z1, p[k + 1]);
  }
  return { x0, x1, z0, z1 };
}

export function azar(semilla: string | number): number {
  let h = 2166136261;
  const s = String(semilla);
  for (let k = 0; k < s.length; k++) {
    h ^= s.charCodeAt(k);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
