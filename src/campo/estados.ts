/**
 * Avance del pueblo por referencia catastral. Solo es terminada la que está apuntada como tal: nunca se deduce
 * de los datos. No hay estado para quien pide no salir: esas casas simplemente no se apuntan.
 */
import type { OrigenEscena } from '../geografia.ts';
import { conPlazoOpcional } from '../recursos-opcionales.ts';

export const LISTAS = { terminada: 'terminadas', propuesta: 'propuestas', conFotos: 'conFotos' } as const;
export type EstadoCasa = keyof typeof LISTAS | 'sinDatos';

export type Avance = {
  version: 1;
  tipo: 'pueblo-3d/estado-campo';
  municipio: string;
  origen: OrigenEscena;
  actualizado: string;
  terminadas: string[];
  propuestas: string[];
  conFotos: string[];
};

export const MAX_BYTES_AVANCE = 256 * 1024;
export const nombreAvance = (v: unknown): v is string => typeof v === 'string' && /^[a-z0-9-]+\.json$/.test(v);

type Parte = { id: string; uso?: string; p: number[] };
export type Referencia<T extends Parte = Parte> = { casa: boolean; partes: T[] };

/** Una casa es una referencia con uso residencial en el Catastro; el resto son naves, almacenes y otros. */
export function referencias<T extends Parte>(edificios: T[]) {
  const r = new Map<string, Referencia<T>>();
  for (const e of edificios) {
    const id = e.id.split('_part')[0],
      x = r.get(id) ?? { casa: false, partes: [] };
    x.casa ||= e.uso === 'residencial';
    x.partes.push(e);
    r.set(id, x);
  }
  return r;
}

const CAMPOS = ['version', 'tipo', 'municipio', 'origen', 'actualizado', ...Object.values(LISTAS)];

export function validarAvance(
  v: unknown,
  escena: { origen: OrigenEscena; edificios: Parte[] },
  municipio: string,
): Avance {
  const fallar = (causa: string): never => {
    throw new Error(`Avance del pueblo: ${causa}`);
  };
  const a = v as Avance;
  if (!a || typeof a !== 'object' || a.version !== 1 || a.tipo !== 'pueblo-3d/estado-campo')
    fallar('formato no reconocido');
  // Un campo de más podría ser una lista que no debe publicarse.
  const sobran = Object.keys(a).filter((k) => !CAMPOS.includes(k));
  if (sobran.length) fallar(`campos no admitidos: ${sobran.join(', ')}`);
  if (a.municipio !== municipio) fallar('es de otro municipio');
  if ((['lat', 'lon', 'alt', 'nombre'] as const).some((k) => a.origen?.[k] !== escena.origen[k]))
    fallar('el origen de la escena ha cambiado');
  if (typeof a.actualizado !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(a.actualizado)) fallar('falta la fecha');
  const existentes = referencias(escena.edificios),
    vistas = new Set<string>();
  for (const lista of Object.values(LISTAS)) {
    const l = a[lista];
    if (!Array.isArray(l) || l.length > existentes.size) fallar(`lista inválida: ${lista}`);
    for (const id of l) {
      if (!existentes.has(id)) fallar(`referencia inexistente: ${id}`);
      if (vistas.has(id)) fallar(`referencia repetida: ${id}`);
      vistas.add(id);
    }
  }
  return a;
}

export function estadosDe(a: Avance) {
  const r = new Map<string, keyof typeof LISTAS>();
  for (const [estado, lista] of Object.entries(LISTAS) as [
    keyof typeof LISTAS,
    (typeof LISTAS)[keyof typeof LISTAS],
  ][]) {
    for (const id of a[lista]) r.set(id, estado);
  }
  return r;
}

/** Recuento de casas; lo demás va aparte y no se llama casa. */
export function recuento(a: Avance, refs: Map<string, Referencia>) {
  const estados = estadosDe(a);
  const casas = { total: 0, terminada: 0, propuesta: 0, conFotos: 0, sinDatos: 0 },
    otros = { ...casas };
  for (const [id, r] of refs) {
    const c = r.casa ? casas : otros;
    c.total++;
    c[estados.get(id) ?? 'sinDatos']++;
  }
  return { casas, otros, restantes: casas.total - casas.terminada };
}

/** Pasa las referencias a un estado; `sinDatos` las saca de todas las listas sin dejar rastro en el archivo. */
export function marcar(a: Avance, estado: EstadoCasa, ids: string[], fecha: string): Avance {
  const salida = { ...a, actualizado: fecha };
  for (const [clave, lista] of Object.entries(LISTAS)) {
    const resto = a[lista].filter((id) => !ids.includes(id));
    salida[lista] = (clave === estado ? [...resto, ...new Set(ids)] : resto).sort();
  }
  return salida;
}

export const avanceVacio = (municipio: string, { lat, lon, alt, nombre }: OrigenEscena, fecha: string): Avance => ({
  version: 1,
  tipo: 'pueblo-3d/estado-campo',
  municipio,
  origen: { nombre, lat, lon, alt },
  actualizado: fecha,
  terminadas: [],
  propuestas: [],
  conFotos: [],
});

/** El recurso es opcional: si falta o no vale, el modo campo lo dice y sigue. */
export async function cargarAvance(
  base: string,
  archivo: string,
  escena: Parameters<typeof validarAvance>[1],
  municipio: string,
) {
  if (!nombreAvance(archivo)) throw new Error('Nombre de archivo inválido');
  return conPlazoOpcional(async (signal) => {
    const r = await fetch(`${base}data/${archivo}`, { signal });
    if (!r.ok || Number(r.headers.get('Content-Length')) > MAX_BYTES_AVANCE) throw new Error('Avance no disponible');
    const b = await r.arrayBuffer();
    if (b.byteLength > MAX_BYTES_AVANCE) throw new Error('Avance demasiado grande');
    return validarAvance(JSON.parse(new TextDecoder().decode(b)), escena, municipio);
  });
}
