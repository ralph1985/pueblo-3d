import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { type BufferGeometry, Color, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { azar, caja, dentro, type Datos } from '../datos';
import { iluminar } from './iluminar';

const FUERA = new Set(['cultivo', 'plaza', 'deporte', 'piscina', 'cementerio', 'aparcamiento', 'agua']);

function puestos(d: Datos): number[][] {
  const r = d.casco, oc = d.colorCasco;
  if (!oc) return [];
  const C = 2;
  const ocupa = new Set<number>();
  const marca = (x: number, z: number) => ocupa.add(Math.floor(x / C) * 100003 + Math.floor(z / C));
  for (const c of d.calles) for (let k = 0; k + 3 < c.p.length; k += 3) {
    const ax = c.p[k], az = c.p[k + 2], bx = c.p[k + 3], bz = c.p[k + 5], L = Math.hypot(bx - ax, bz - az), w = c.ancho / 2 + 1;
    for (let s = 0; s <= L; s += 1) for (let o = -w; o <= w; o += 1) {
      const x = ax + ((bx - ax) * s) / (L || 1) - ((bz - az) / (L || 1)) * o, z = az + ((bz - az) * s) / (L || 1) + ((bx - ax) / (L || 1)) * o;
      marca(x, z);
    }
  }
  for (const e of d.edificios) {
    const b = caja(e.p);
    for (let x = b.x0 - 1; x <= b.x1 + 1; x += 1) for (let z = b.z0 - 1; z <= b.z1 + 1; z += 1) if (dentro(x, z, e.p) || x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) marca(x, z);
  }
  for (const t of d.tapias ?? []) for (let k = 0; k + 3 < t.length; k += 2) {
    const L = Math.hypot(t[k + 2] - t[k], t[k + 3] - t[k + 1]);
    for (let s = 0; s <= L; s += 1) marca(t[k] + ((t[k + 2] - t[k]) * s) / (L || 1), t[k + 1] + ((t[k + 3] - t[k + 1]) * s) / (L || 1));
  }
  const zonas = d.zonas.filter((z) => FUERA.has(z.tipo)).map((z) => ({ z, b: caja(z.p) }));
  const enZona = (x: number, z: number) => zonas.some(({ z: q, b }) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && dentro(x, z, q.p));
  const out: number[][] = [];
  const paso = 2.5;
  for (let z = r.z0 + 1; z < r.z0 + (r.nz - 2) * r.paso; z += paso) for (let x = r.x0 + 1; x < r.x0 + (r.nx - 2) * r.paso; x += paso) {
    const jx = x + (azar(x * 7.1 + z) - 0.5) * paso, jz = z + (azar(x + z * 3.3) - 0.5) * paso;
    const i = Math.round((jx - r.x0) / r.paso), j = Math.round((jz - r.z0) / r.paso), k = (j * r.nx + i) * 3;
    const R = oc[k], G = oc[k + 1], B = oc[k + 2];
    const verde = G - (R + B) / 2;
    const p = verde > 6 ? 0.55 : verde > 1 ? 0.25 : 0.06;
    if (azar(jx * 13.7 + jz * 5.1) > p) continue;
    if (ocupa.has(Math.floor(jx / C) * 100003 + Math.floor(jz / C)) || enZona(jx, jz)) continue;
    out.push([jx, jz, verde > 6 ? 1 : 0]);
  }
  return out;
}

const TROZO_M = 60, LEJOS = 280;

export function Matas({ datos, suelo }: { datos: Datos; suelo: (x: number, z: number) => number }) {
  const lista = useMemo(() => puestos(datos), [datos]);
  const geo = useMemo(() => new IcosahedronGeometry(1, 0), []);
  const mat = useMemo(() => Object.assign(new MeshStandardMaterial({ flatShading: true, roughness: 1 }), { onBeforeCompile: iluminar }), []);
  const trozos = useMemo(() => {
    const r = new Map<string, number[][]>();
    for (const q of lista) {
      const k = Math.floor(q[0] / TROZO_M) + ',' + Math.floor(q[1] / TROZO_M), l = r.get(k);
      if (l) l.push(q); else r.set(k, [q]);
    }
    return [...r.values()];
  }, [lista]);
  const refs = useRef<(InstancedMesh | null)[]>([]);
  useFrame(({ camera }) => {
    trozos.forEach((_, i) => {
      const im = refs.current[i];
      if (!im?.boundingSphere) return;
      const c = im.boundingSphere.center;
      im.visible = Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < LEJOS + TROZO_M * 0.71;
    });
  });
  return <>{trozos.map((t, i) => <Trozo key={i} lista={t} geo={geo} mat={mat} suelo={suelo} ref_={(m) => { refs.current[i] = m; }} />)}</>;
}

function Trozo({ lista, geo, mat, suelo, ref_ }: { lista: number[][]; geo: BufferGeometry; mat: MeshStandardMaterial; suelo: (x: number, z: number) => number; ref_: (m: InstancedMesh | null) => void }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = ref.current;
    if (!im) return;
    const mt = new Matrix4(), q = new Quaternion(), eje = new Vector3(0, 1, 0), c = new Color();
    const tonos = ['#7d8a4a', '#6f7d44', '#8e8f5a', '#9a9468', '#6a7a3e'].map((h) => new Color(h));
    lista.forEach(([x, z, v], i) => {
      const t = azar(x * 17 + z * 3), r = (v ? 0.45 : 0.3) + t * 0.45;
      q.setFromAxisAngle(eje, t * 6.28);
      mt.compose(new Vector3(x, suelo(x, z) + r * 0.15, z), q, new Vector3(r, r * (0.55 + t * 0.3), r * (0.8 + t * 0.4)));
      im.setMatrixAt(i, mt);
      im.setColorAt(i, c.copy(tonos[Math.floor(azar(x + z * 11) * tonos.length)]).multiplyScalar(0.9 + t * 0.2));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    ref_(im);
  }, [lista, suelo]);
  return <instancedMesh name="matas" ref={ref} args={[geo, mat, lista.length]} receiveShadow />;
}
