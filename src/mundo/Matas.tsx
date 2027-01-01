// Adaptado de la versión 2 de Pueblo 3D, © noentiendox
// (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0).

import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Box3, type BufferGeometry, Color, InstancedMesh, type Material, Matrix4, Quaternion, Vector3 } from 'three';
import { TACTIL } from '../parametros';
import { azar, type Datos } from '../datos';
import { mataMonte } from './matas-geometria';
import { despejarPlano, planoSuelo, puestosMatas } from './suelo-vegetal';
import { materialHojas } from './vegetacion';

/**
 * Matas bajas en eriales, ribazos y cunetas, para que el campo no parezca liso. Por trozos: con
 * todas sus hojas de cerca, con pocas y más anchas de lejos, y encogen hasta desaparecer.
 */
const TROZO = 48,
  CERCA = TACTIL ? 14 : 22,
  LEJOS = TACTIL ? 100 : 160;
const TONOS = ['#7d8a4a', '#6f7d44', '#8e8f5a', '#9a9468', '#6a7a3e'].map((h) => new Color(h));

export function Matas({
  datos,
  despejado,
  suelo,
}: {
  datos: Datos;
  despejado: number[][];
  suelo: (x: number, z: number) => number;
}) {
  const plano = useMemo(() => despejarPlano(planoSuelo(datos), despejado), [datos, despejado]);
  const geos = useMemo(() => [mataMonte(TACTIL ? 30 : 48), mataMonte(6, 3.4)] as const, []);
  const material = useMemo(() => materialHojas({ suelta: true, encoge: [LEJOS - 40, LEJOS] }), []);
  const trozos = useMemo(() => {
    const zonas = new Map<string, [number, number, number][]>();
    for (const p of puestosMatas(datos, TACTIL ? 0.65 : 1, plano)) {
      const k = `${Math.floor(p[0] / TROZO)},${Math.floor(p[1] / TROZO)}`;
      (zonas.get(k) ?? zonas.set(k, []).get(k)!).push(p);
    }
    return [...zonas.values()].map((lista) => trozo(lista, geos[1], material, suelo));
  }, [datos, plano, suelo, geos, material]);

  useEffect(
    () => () => {
      for (const t of trozos) t.im.dispose();
    },
    [trozos],
  );
  useEffect(
    () => () => {
      geos[0].dispose();
      geos[1].dispose();
      material.dispose();
    },
    [geos, material],
  );
  useFrame(({ camera }) => {
    for (const { im, caja } of trozos) {
      const d = caja.distanceToPoint(camera.position);
      im.visible = d < LEJOS;
      im.geometry = geos[d < CERCA ? 0 : 1];
    }
  });
  return (
    <group name="matas">
      {trozos.map(({ im }) => (
        <primitive key={im.uuid} object={im} />
      ))}
    </group>
  );
}

function trozo(
  lista: [number, number, number][],
  geo: BufferGeometry,
  material: Material,
  suelo: (x: number, z: number) => number,
) {
  const im = new InstancedMesh(geo, material, lista.length);
  const m = new Matrix4(),
    q = new Quaternion(),
    eje = new Vector3(0, 1, 0),
    p = new Vector3(),
    e = new Vector3(),
    c = new Color();
  const caja = new Box3();
  lista.forEach(([x, z, verde], i) => {
    const t = azar(x * 17 + z * 3),
      r = (verde ? 0.42 : 0.28) + t * 0.4;
    p.set(x, suelo(x, z) - r * 0.04, z);
    caja.expandByPoint(p);
    im.setMatrixAt(
      i,
      m.compose(p, q.setFromAxisAngle(eje, t * Math.PI * 2), e.set(r, r * (0.75 + t * 0.35), r * (0.8 + t * 0.4))),
    );
    im.setColorAt(i, c.copy(TONOS[Math.floor(azar(x + z * 11) * TONOS.length)]).multiplyScalar(0.95 + t * 0.25));
  });
  im.computeBoundingSphere();
  im.receiveShadow = true;
  return { im, caja: caja.expandByScalar(1) };
}
