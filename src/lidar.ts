import type { OrigenEscena } from './geografia';

type Vertice = [number, number, number];
type Huella = { p: number[]; huecos?: number[][] };
export type ParteLidar = { cubierta: Vertice[]; muros: Vertice[] };
export type Fuente = { nombre: string; licencia: string; url: string };
type Escena = { origen: OrigenEscena; edificios: (Huella & { id: string; h0: number; h1: number })[] };

export const MAX_BYTES_LIDAR = 4 * 1024 * 1024;
const MAX_VERTICES = 120_000;
const objeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor);

export function nombreArchivoLidar(archivo: unknown): archivo is string {
  return typeof archivo === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.-]*\.json$/.test(archivo);
}

export function validarModeloLidar(valor: unknown, escena: Escena, omitirParte?: (id: string, error: unknown) => void) {
  if (!objeto(valor) || valor.version !== 1) throw new Error('Versión del modelo LiDAR no compatible');
  const { origen, fuente, partes, procedencia } = valor;
  if (!objeto(origen) || (['nombre', 'lat', 'lon', 'alt'] as const).some((k) => origen[k] !== escena.origen[k])) {
    throw new Error('El origen del modelo LiDAR ha cambiado. Regenera la geometría.');
  }
  if (
    !objeto(fuente) ||
    typeof fuente.nombre !== 'string' ||
    !fuente.nombre.trim() ||
    typeof fuente.licencia !== 'string' ||
    !fuente.licencia.trim() ||
    typeof fuente.url !== 'string' ||
    new URL(fuente.url).protocol !== 'https:'
  ) {
    throw new Error('Falta la atribución verificable del modelo LiDAR');
  }
  if (
    !objeto(procedencia) ||
    !Object.keys(procedencia).length ||
    Object.values(procedencia).some(
      (f) =>
        !objeto(f) ||
        typeof f.bytes !== 'number' ||
        !Number.isSafeInteger(f.bytes) ||
        f.bytes <= 0 ||
        typeof f.sha256 !== 'string' ||
        !/^[a-f0-9]{64}$/.test(f.sha256),
    )
  ) {
    throw new Error('Faltan tamaños o huellas de las fuentes LiDAR');
  }
  if (!objeto(partes) || !Object.keys(partes).length) throw new Error('El modelo LiDAR no contiene partes');
  const edificios = new Map(escena.edificios.map((e) => [e.id, e]));
  const resultado = new Map<string, ParteLidar>();
  let total = 0;
  for (const [id, parte] of Object.entries(partes)) {
    try {
      const e = edificios.get(id);
      if (
        !e ||
        !objeto(parte) ||
        !objeto(parte.huella) ||
        JSON.stringify(parte.huella.p) !== JSON.stringify(e.p) ||
        JSON.stringify(parte.huella.huecos ?? []) !== JSON.stringify(e.huecos ?? [])
      ) {
        throw new Error(`La parte LiDAR ${id} no coincide con la huella de la escena`);
      }
      const xs = e.p.filter((_, i) => i % 2 === 0),
        zs = e.p.filter((_, i) => i % 2 === 1);
      const x0 = Math.min(...xs) - 1,
        x1 = Math.max(...xs) + 1,
        z0 = Math.min(...zs) - 1,
        z1 = Math.max(...zs) + 1;
      const dentro = (p: unknown): p is Vertice => {
        if (!Array.isArray(p) || p.length !== 3 || !p.every(Number.isFinite)) return false;
        const [x, y, z] = p;
        return x >= x0 && x <= x1 && z >= z0 && z <= z1 && y >= e.h0 - 5 && y <= e.h1 + 400;
      };
      const triangulos = (lista: unknown): lista is Vertice[] => {
        return Array.isArray(lista) && lista.length > 0 && lista.length % 3 === 0 && lista.every(dentro);
      };
      if (!triangulos(parte.cubierta) || !triangulos(parte.muros))
        throw new Error(`Triángulos LiDAR inválidos en ${id}`);
      const vertices = parte.cubierta.length + parte.muros.length;
      if (total + vertices > MAX_VERTICES) throw new Error(`Presupuesto de vértices LiDAR superado en ${id}`);
      total += vertices;
      resultado.set(id, { cubierta: parte.cubierta, muros: parte.muros });
    } catch (error) {
      if (!omitirParte) throw error;
      omitirParte(id, error);
    }
  }
  return { fuente: { nombre: fuente.nombre, licencia: fuente.licencia, url: fuente.url }, partes: resultado };
}
