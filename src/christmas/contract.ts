import type { Datos } from '../datos.ts';
import type { Segmento } from '../mundo/colision.ts';
import { Malla } from '../mundo/malla.ts';

/** Bulb colors, by index. */
export const BULBS = ['#ffc46b', '#ff4a3a', '#4fd06a', '#5a9bff', '#f4f7ff'] as const;
export const WARM = 0,
  RED = 1,
  GREEN = 2,
  BLUE = 3,
  WHITE = 4;
export type Bulb = 0 | 1 | 2 | 3 | 4;

/** What the decorations add to the scene, in scene coordinates. It never touches the town's own meshes. */
export type Decor = {
  /** Solid pieces: garlands, baubles, trees… */
  m: Malla;
  /** Bulbs, as x, y, z and color index. They are all drawn in a single call. */
  lights: number[];
  /** Obstacles for walkers, only while the decorations are up. */
  segments: Segmento[];
  /** Areas, as x, z, x, z…, where the engine must not grow grass or bushes. */
  clear: number[][];
  /** The year being wished: the one that starts in this Christmas. */
  year: number;
};

export const emptyDecor = (year: number): Decor => ({ m: new Malla(), lights: [], segments: [], clear: [], year });

/** Default export of `src/modelos/<id>/navidad.ts`. Only runs with the town's custom models on. */
export type DecorateTown = (decor: Decor, datos: Datos) => void;
