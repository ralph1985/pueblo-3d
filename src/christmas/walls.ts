import type { Paredes, Segmento } from '../mundo/colision.ts';

export type Obstacle = { segments: Segmento[]; x0: number; z0: number; x1: number; z1: number };

/** Segments joined by their ends, with their box: what has to go up or wait as a whole. */
export function obstacles(segments: Segmento[]): Obstacle[] {
  const groups: { segments: Segmento[]; ends: Set<string> }[] = [];
  const key = (x: number, z: number) => `${x.toFixed(2)},${z.toFixed(2)}`;
  for (const s of segments) {
    const ends = new Set([key(s[0], s[1]), key(s[2], s[3])]),
      group = { segments: [s], ends };
    for (let i = groups.length - 1; i >= 0; i--)
      if ([...ends].some((e) => groups[i].ends.has(e))) {
        const [old] = groups.splice(i, 1);
        group.segments.push(...old.segments);
        old.ends.forEach((e) => group.ends.add(e));
      }
    groups.push(group);
  }
  return groups.map(({ segments: g }) => ({
    segments: g,
    x0: Math.min(...g.map((s) => Math.min(s[0], s[2]))),
    z0: Math.min(...g.map((s) => Math.min(s[1], s[3]))),
    x1: Math.max(...g.map((s) => Math.max(s[0], s[2]))),
    z1: Math.max(...g.map((s) => Math.max(s[1], s[3]))),
  }));
}

/**
 * Each obstacle stands only while the walker is clear of it. Landing the drone or coming down from the aerial view on
 * top of one takes it away again: nobody gets shut in.
 */
export class Standing {
  private up = new Set<Obstacle>();
  private walls: Pick<Paredes, 'sustituir'>;
  private all: Obstacle[];

  constructor(walls: Pick<Paredes, 'sustituir'>, all: Obstacle[]) {
    this.walls = walls;
    this.all = all;
  }

  update(x: number, z: number) {
    for (const o of this.all) {
      const up = this.up.has(o);
      if (up && occupies(o, x, z, 0)) {
        this.walls.sustituir(o.segments, []);
        this.up.delete(o);
      } else if (!up && !occupies(o, x, z)) {
        this.walls.sustituir([], o.segments);
        this.up.add(o);
      }
    }
  }

  clear() {
    for (const o of this.up) this.walls.sustituir(o.segments, []);
    this.up.clear();
  }
}

/** A walker there would be shut in, or on top of it, if it went up now. */
export const occupies = (o: Obstacle, x: number, z: number, margin = 0.5) =>
  x > o.x0 - margin && x < o.x1 + margin && z > o.z0 - margin && z < o.z1 + margin;
