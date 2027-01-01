import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MeshStandardMaterial } from 'three';
import type { Datos } from '../datos';
import { entrada } from '../entrada';
import type { Paredes } from '../mundo/colision';
import type { Pueblo } from '../mundo/ensamblar';
import type { Ambiente } from '../mundo/hora';
import { iluminar } from '../mundo/iluminar';
import { trocear } from '../mundo/trocear';
import { Bulbs } from './Bulbs';
import { emptyDecor, type DecorateTown } from './contract';
import { dressLamps } from './lamps';
import { loadTownDecor } from './town';
import { obstacles, Standing } from './walls';

/** Side of the squares dropped when out of view. Twice the town's, to add few draw calls. */
const CHUNK = 180;

export type ChristmasProps = {
  data: Datos;
  town: Pueblo;
  sky: Ambiente;
  walls: Paredes;
  /** Only when the town's custom model is loaded: its decorations rest on it. */
  modelId?: string;
  year: number;
  shadows: boolean;
  /** Told which areas must be free of plants, and an empty list on leaving. */
  onClear: (areas: number[][]) => void;
};

export default function Christmas({ data, town, sky, walls, modelId, year, shadows, onClear }: ChristmasProps) {
  // False until known, undefined if there is none.
  const [decorate, setDecorate] = useState<DecorateTown | undefined | false>(false);
  useEffect(() => {
    let alive = true;
    void (modelId ? loadTownDecor(modelId) : Promise.resolve(undefined)).then((f) => {
      if (alive) setDecorate(() => f);
    });
    return () => {
      alive = false;
    };
  }, [modelId]);

  const decor = useMemo(() => {
    if (decorate === false) return;
    const all = emptyDecor(year);
    dressLamps(all, town.faroles, data);
    if (decorate) {
      // Apart, so that a failure halfway does not leave half the pieces.
      const own = emptyDecor(year);
      try {
        decorate(own, data);
        all.m.agregar(own.m);
        for (const v of own.lights) all.lights.push(v);
        for (const s of own.segments) all.segments.push(s);
        all.clear.push(...own.clear);
      } catch (error) {
        console.warn(`Decoración de Navidad de ${modelId} omitida`, error);
      }
    }
    return {
      chunks: trocear(all.m.geometria(), CHUNK),
      lights: all.lights,
      clear: all.clear,
      obstacles: obstacles(all.segments),
    };
  }, [decorate, year, town, data, modelId]);
  useEffect(() => () => decor?.chunks.forEach((g) => g.dispose()), [decor]);

  useEffect(() => {
    if (!decor?.clear.length) return;
    onClear(decor.clear);
    return () => onClear([]);
  }, [decor, onClear]);

  const material = useMemo(
    () =>
      Object.assign(
        new MeshStandardMaterial({
          vertexColors: true,
          flatShading: true,
          roughness: 1,
          metalness: 0,
          side: DoubleSide,
        }),
        { onBeforeCompile: iluminar },
      ),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  const standing = useRef<Standing>(null);
  useEffect(() => {
    if (!decor) return;
    const s = (standing.current = new Standing(walls, decor.obstacles));
    return () => {
      s.clear();
      standing.current = null;
    };
  }, [decor, walls]);
  useFrame(() => standing.current?.update(entrada.x, entrada.z));

  if (!decor) return null;
  return (
    <group name="christmas">
      {decor.chunks.map((g, i) => (
        <mesh key={i} geometry={g} material={material} castShadow={shadows} receiveShadow />
      ))}
      <Bulbs lights={decor.lights} sky={sky} />
    </group>
  );
}
