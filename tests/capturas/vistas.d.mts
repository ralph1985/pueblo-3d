export type Vista = {
  id?: string; nombre?: string;
  /** Cámara como `?pos=` del visor, con `yaw` y `pitch` en grados. Sin ella se deriva de la caja. */
  pos?: number[]; yaw?: number; pitch?: number;
  rumbo?: number; elevacion?: number; caja?: { min: number[]; max: number[] };
  /** Parte de la caja que no tapan otras casas o árboles, estimada al derivar la cámara. */
  visible?: number;
};
export type Camara = Vista & { nombre: string; pos: number[]; yaw: number; pitch: number };

export function resolverVistas(raiz: URL, lista?: Vista[], opciones?: { aspecto?: number }): Promise<Camara[]>;
export function vistasDeEscena(datos: unknown, lista: Vista[] | undefined, piezas: Map<string, unknown>,
  opciones: { suelo: (x: number, z: number) => number; aspecto?: number }): Camara[];
