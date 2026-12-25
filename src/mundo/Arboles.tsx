import { useLayoutEffect, useMemo, useRef } from 'react';
import { BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { azar, type Datos } from '../datos';

type Forma = { copa: [number, number, number]; alturaCopa: number; tronco: number; verde: string; detalle: number; escala: number };
const FORMAS: Forma[] = [
  { copa: [1, 0.85, 1], alturaCopa: 1.55, tronco: 1.2, verde: '#6f8a43', detalle: 0, escala: 1 },
  { copa: [1.1, 0.6, 1.1], alturaCopa: 2.6, tronco: 2.3, verde: '#4f6a36', detalle: 0, escala: 1.6 },
  { copa: [0.62, 2.4, 0.62], alturaCopa: 2.9, tronco: 1.0, verde: '#8aa04e', detalle: 0, escala: 2 },
  { copa: [0.55, 2.7, 0.55], alturaCopa: 2.7, tronco: 0.4, verde: '#3d5a31', detalle: 0, escala: 2.1 },
  { copa: [1.15, 0.85, 1.15], alturaCopa: 1.1, tronco: 0.9, verde: '#4c6634', detalle: 0, escala: 1.5 },
];

function geometria(f: Forma): BufferGeometry {
  const copa = new IcosahedronGeometry(1, f.detalle);
  copa.scale(...f.copa);
  copa.translate(0, f.alturaCopa + f.copa[1] * 0.4, 0);
  const tronco = new CylinderGeometry(0.09, 0.14, f.tronco + 0.4, 5).toNonIndexed();
  tronco.translate(0, (f.tronco + 0.4) / 2 - 0.2, 0);
  const pos: number[] = [], col: number[] = [];
  const verde = new Color(f.verde), marron = new Color('#6b4f36');
  for (const [g, c] of [[copa, verde], [tronco, marron]] as const) {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); col.push(c.r, c.g, c.b); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Copas como elipsoides, para los choques del dron. */
export function copas(arboles: number[][], suelo: (x: number, z: number) => number) {
  return arboles.map(([x, z, r, t]) => {
    const f = FORMAS[t] ?? FORMAS[0];
    const esc = (r / 1.6) * f.escala, alto = esc * (0.85 + azar(x * 31 + z) * 0.35);
    return { x, z, y: suelo(x, z) + (f.alturaCopa + f.copa[1] * 0.4) * alto, rh: f.copa[0] * esc * 0.85, rv: f.copa[1] * alto * 0.85 };
  });
}

export function Arboles({ datos, suelo, sombras }: { datos: Datos; suelo: (x: number, z: number) => number; sombras: boolean }) {
  const geos = useMemo(() => FORMAS.map(geometria), []);
  const porTipo = useMemo(() => FORMAS.map((_, t) => (datos.arboles ?? []).filter((a) => a[3] === t)), [datos]);
  return <>{FORMAS.map((_, t) => <Tipo key={t} geo={geos[t]} escala={FORMAS[t].escala} lista={porTipo[t]} suelo={suelo} sombras={sombras} />)}</>;
}

function Tipo({ geo, escala, lista, suelo, sombras }: { geo: BufferGeometry; escala: number; lista: number[][]; suelo: (x: number, z: number) => number; sombras: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = ref.current;
    if (!im) return;
    const mt = new Matrix4(), q = new Quaternion(), eje = new Vector3(0, 1, 0), c = new Color();
    lista.forEach(([x, z, r], i) => {
      const t = azar(x * 31 + z);
      const esc = (r / 1.6) * escala;
      q.setFromAxisAngle(eje, t * Math.PI * 2);
      mt.compose(new Vector3(x, suelo(x, z), z), q, new Vector3(esc, esc * (0.85 + t * 0.35), esc));
      im.setMatrixAt(i, mt);
      im.setColorAt(i, c.setScalar(0.85 + t * 0.3));
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
  }, [lista, suelo, escala]);
  if (!lista.length) return null;
  return (
    <instancedMesh name="arboles" ref={ref} args={[geo, undefined, lista.length]} castShadow={sombras} receiveShadow>
      <meshStandardMaterial vertexColors flatShading roughness={1} metalness={0} />
    </instancedMesh>
  );
}
