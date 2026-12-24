import type { RasgosEdificio } from './inventario';
import type { OrigenEscena } from './geografia';
import { conPlazoOpcional } from './recursos-opcionales.ts';
import { MAX_BYTES_LIDAR, nombreArchivoLidar, validarModeloLidar, type Fuente, type ParteLidar } from './lidar.ts';

export type Edificio = {
  id: string; p: number[]; huecos?: number[][]; plantas: number | null; sotanos?: number;
  h0: number; h1: number; color: string | null; uso?: string; estado?: string; ano?: number;
  fuente?: string; especial?: string; fachada?: Fachada; rasgos?: RasgosEdificio;
};
export type Fachada = {
  m: string; c: string; k: string; b?: number; arco?: number; z?: number; e?: string; frente?: number[]; h?: string;
  zc?: string; pb?: number; pj?: number; rc?: string; q?: number; al?: string; bc?: number; mi?: number; ch?: number;
  rj?: number; po?: string; pu?: string; te?: number; mp?: number;
 gw?: number; gh?: number;
 otras?: { frente: number[]; h: string }[];
};
export type Calle = { id: number; tipo: string; nombre?: string; ancho: number; firme?: string; p: number[] };
export type Zona = { id?: number; tipo: string; nombre?: string; p: number[]; huecos?: number[][] };
export type Poi = { nombre: string; tipo: string | null; x: number; y: number; z: number };
type MetaRejilla = { x0: number; z0: number; paso: number; nx: number; nz: number; offset: number };
export type Rejilla = MetaRejilla & { v: Int16Array };
type Json = {
  origen: OrigenEscena;
  inicio?: { x: number; z: number; rumbo: number };
  terreno: { casco: MetaRejilla; entorno: MetaRejilla; colorCasco?: number };
  edificios: Edificio[]; calles: Calle[]; cauces: Calle[]; zonas: Zona[]; pois: Poi[];
  arboles?: number[][];
  tapias?: number[][];
  tapiaTipos?: TipoTapia[];
  sinContencion?: number[][];
  marquesinas?: number[][];
  mobiliario?: { t: string; x: number; z: number; r?: number }[];
  attribution: { texto: string; fuentes: Fuente[] };
};
export type TipoTapia = {
  tipo?: 'piedra' | 'encalada' | 'sillar' | 'tapial' | 'poyete' | 'verja' | 'barandilla' | 'jardin' | 'malla' | 'terraza';
  alto?: number; color?: string; teja?: boolean; opaca?: boolean; murete?: number;
  porton?: 'no' | 'madera' | 'verde' | 'gris' | 'arco'; porton_en?: [number, number]; porton_w?: number; porton_h?: number;
 reja_color?: string; reja_h?: number;
};
export type Datos = Json & { casco: Rejilla; entorno: Rejilla; colorCasco?: Uint8Array; partesLidar?: ReadonlyMap<string, ParteLidar> };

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
      const cargarLidar = conPlazoOpcional(async signal => {
        const respuesta = await recurso(archivo, signal);
        if (Number(respuesta.headers.get('Content-Length')) > MAX_BYTES_LIDAR) throw new Error('Archivo LiDAR demasiado grande');
        const binario = await respuesta.arrayBuffer();
        if (binario.byteLength > MAX_BYTES_LIDAR) throw new Error('Archivo LiDAR demasiado grande');
        return JSON.parse(new TextDecoder().decode(binario)) as unknown;
      });
      const [modelo, json] = await Promise.all([cargarLidar, escena]);
      const resultado = validarModeloLidar(modelo, json,
        (id, error) => console.warn(`Parte LiDAR ${id} omitida de ${archivo}`, error));
      if (resultado.partes.size) return resultado;
    } catch (error) {
      console.warn(`Modelo LiDAR ${archivo} omitido`, error);
    }
  };
  const escenario = recurso('pueblo.json').then(r => r.json() as Promise<Json>);
  const [json, bin, modelo] = await Promise.all([
    escenario,
    recurso('terreno.bin').then((r) => r.arrayBuffer()),
    leerLidar(archivoLidar, escenario),
  ]);
  if (json.origen.nombre !== nombre) throw new Error('Los datos corresponden a otra configuración municipal');
  const rejilla = (m: MetaRejilla): Rejilla => ({ ...m, v: new Int16Array(bin, m.offset, m.nx * m.nz) });
  const c = json.terreno.casco, oc = json.terreno.colorCasco;
  return {
    ...json, partesLidar: modelo?.partes,
    attribution: modelo ? { ...json.attribution, fuentes: [...json.attribution.fuentes, modelo.fuente] } : json.attribution,
    casco: rejilla(c), entorno: rejilla(json.terreno.entorno),
    colorCasco: oc !== undefined ? new Uint8Array(bin, oc, c.nx * c.nz * 3) : undefined,
  };
}

export const cota = (r: Rejilla, i: number, j: number) => r.v[j * r.nx + i] / 10;

export function alturaRejilla(r: Rejilla, x: number, z: number, salto = 1): number | null {
  const paso = r.paso * salto;
  const u = (x - r.x0) / paso, w = (z - r.z0) / paso;
  const ni = Math.floor((r.nx - 1) / salto), nj = Math.floor((r.nz - 1) / salto);
  if (u < 0 || w < 0 || u > ni || w > nj) return null;
  const i = Math.min(Math.floor(u), ni - 1), j = Math.min(Math.floor(w), nj - 1);
  const fx = u - i, fz = w - j;
  const a = cota(r, i * salto, j * salto), b = cota(r, (i + 1) * salto, j * salto);
  const c = cota(r, i * salto, (j + 1) * salto), d = cota(r, (i + 1) * salto, (j + 1) * salto);
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

export const SALTO_ENTORNO = 2;

export function alturaTerreno(d: Datos, x: number, z: number): number {
  return alturaRejilla(d.casco, x, z) ?? alturaRejilla(d.entorno, x, z, SALTO_ENTORNO) ?? 0;
}

export type SueloExtra = { x0: number; z0: number; x1: number; z1: number; dentro: (x: number, z: number) => boolean; y: (x: number, z: number) => number };
const EXTRA = new WeakMap<Datos, SueloExtra[]>();
export function registrarSuelo(d: Datos, s: SueloExtra, primero = false) {
  const l = EXTRA.get(d) ?? [];
  if (primero) l.unshift(s); else l.push(s);
  EXTRA.set(d, l);
}

export function alturaSuelo(d: Datos, x: number, z: number): number {
  for (const s of EXTRA.get(d) ?? []) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.dentro(x, z)) return s.y(x, z);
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
    const xa = p[a], za = p[a + 1], xb = p[b], zb = p[b + 1];
    if ((za > z) !== (zb > z) && x < ((xb - xa) * (z - za)) / (zb - za) + xa) s = !s;
  }
  return s;
}

export function caja(p: number[]) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let k = 0; k < p.length; k += 2) {
    x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); z0 = Math.min(z0, p[k + 1]); z1 = Math.max(z1, p[k + 1]);
  }
  return { x0, x1, z0, z1 };
}

export function azar(semilla: string | number): number {
  let h = 2166136261;
  const s = String(semilla);
  for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
