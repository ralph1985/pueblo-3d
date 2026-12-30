import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  type BufferGeometry,
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  type Material,
  Matrix4,
  Quaternion,
  Vector2,
  Vector3,
} from 'three';
import { useCalidadBaja } from '../ajustes';
import { TACTIL } from '../parametros';
import { azar, type Datos } from '../datos';
import { CERCA, FORMAS, geometriaArbol, LEJOS, SIMPLE } from './arboles-geometria';
import { materialHojas, soplar } from './vegetacion';

export { copas } from './arboles-geometria.ts';

/**
 * Árboles de la ortofoto (`arboles`: [x, z, radio, tipo]). De lejos, una malla por tipo y zona,
 * que la gráfica descarta si no se ve; de cerca, la copa detallada en dos variantes, que se reparte
 * de nuevo al andar. Con calidad baja, solo la copa simple.
 */
const RADIO = TACTIL ? 32 : 50;
const PASO = 6,
  ZONA = 160;

type Arbol = { x: number; z: number; tipo: number; variante: number; m: Matrix4; c: Color };

export function Arboles({
  datos,
  suelo,
  sombras,
}: {
  datos: Datos;
  suelo: (x: number, z: number) => number;
  sombras: boolean;
}) {
  const baja = useCalidadBaja();
  const arboles = useMemo(() => {
    const q = new Quaternion(),
      eje = new Vector3(0, 1, 0);
    return (datos.arboles ?? []).map(([x, z, r, t]): Arbol => {
      const tipo = FORMAS[t] ? t : 0,
        u = azar(x * 31 + z),
        v = azar(z * 17 + x),
        e = (r / 1.6) * FORMAS[tipo].escala;
      return {
        x,
        z,
        tipo,
        variante: v < 0.5 ? 0 : 1,
        m: new Matrix4().compose(
          new Vector3(x, suelo(x, z), z),
          q.setFromAxisAngle(eje, u * Math.PI * 2),
          new Vector3(e * (0.9 + v * 0.2), e * (0.85 + u * 0.35), e * (1.1 - v * 0.2)),
        ),
        // Unos más amarillentos y otros más oscuros.
        c: new Color(1 + (u - 0.5) * 0.16, 1, 1 - (u - 0.5) * 0.1).multiplyScalar(0.84 + v * 0.3),
      };
    });
  }, [datos, suelo]);

  const centro = useMemo(() => ({ value: new Vector2(1e9, 1e9) }), []);
  const material = useMemo(
    () => ({
      cerca: materialHojas({ moteado: true }),
      lejos: materialHojas(baja ? { quieta: true } : { hueco: { centro, radio: RADIO } }),
    }),
    [centro, baja],
  );

  const lejos = useMemo(() => {
    const geos = FORMAS.map((f) => geometriaArbol(f, 0, baja ? SIMPLE : LEJOS));
    const zonas = new Map<string, Arbol[]>();
    for (const a of arboles) {
      const k = `${a.tipo},${Math.floor(a.x / ZONA)},${Math.floor(a.z / ZONA)}`;
      (zonas.get(k) ?? zonas.set(k, []).get(k)!).push(a);
    }
    return { geos, mallas: [...zonas.values()].map((l) => malla(l, geos[l[0].tipo], material.lejos)) };
  }, [arboles, material, baja]);

  const cerca = useMemo(() => {
    if (baja) return [];
    return FORMAS.flatMap((f, tipo) =>
      [0, 1].flatMap((variante) => {
        const lista = arboles.filter((a) => a.tipo === tipo && a.variante === variante);
        if (!lista.length) return [];
        const im = malla(lista, geometriaArbol(f, variante, CERCA), material.cerca);
        im.instanceMatrix.setUsage(DynamicDrawUsage);
        im.frustumCulled = false;
        im.visible = false;
        return [{ im, lista }];
      }),
    );
  }, [arboles, material, baja]);

  useEffect(
    () => () => {
      for (const g of lejos.geos) g.dispose();
      for (const im of lejos.mallas) im.dispose();
    },
    [lejos],
  );
  useEffect(
    () => () => {
      for (const { im } of cerca) {
        im.geometry.dispose();
        im.dispose();
      }
    },
    [cerca],
  );
  useEffect(
    () => () => {
      material.cerca.dispose();
      material.lejos.dispose();
    },
    [material],
  );
  useLayoutEffect(() => {
    for (const im of lejos.mallas) im.receiveShadow = true;
    for (const { im } of cerca) {
      im.receiveShadow = true;
      im.castShadow = sombras;
    }
  }, [lejos, cerca, sombras]);

  const donde = useRef<typeof cerca | null>(null);
  useFrame(({ camera, clock }) => {
    soplar(clock.elapsedTime);
    if (baja) return;
    const { x, z } = camera.position,
      c = centro.value;
    if (donde.current === cerca && (x - c.x) ** 2 + (z - c.y) ** 2 < PASO * PASO) return;
    donde.current = cerca;
    c.set(x, z);
    for (const { im, lista } of cerca) {
      let n = 0;
      for (const a of lista) {
        if ((a.x - x) ** 2 + (a.z - z) ** 2 >= RADIO * RADIO) continue;
        im.setMatrixAt(n, a.m);
        im.setColorAt(n++, a.c);
      }
      im.count = n;
      im.visible = n > 0;
      im.instanceMatrix.needsUpdate = true;
      im.instanceColor!.needsUpdate = true;
    }
  });

  return (
    <group name="arboles">
      {cerca.map(({ im }) => (
        <primitive key={im.uuid} object={im} />
      ))}
      {lejos.mallas.map((im) => (
        <primitive key={im.uuid} object={im} />
      ))}
    </group>
  );
}

function malla(lista: Arbol[], geo: BufferGeometry, material: Material) {
  const im = new InstancedMesh(geo, material, lista.length);
  lista.forEach((a, i) => {
    im.setMatrixAt(i, a.m);
    im.setColorAt(i, a.c);
  });
  im.computeBoundingSphere();
  return im;
}
