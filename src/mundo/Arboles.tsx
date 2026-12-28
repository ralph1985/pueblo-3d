import { useLayoutEffect, useMemo, useRef } from 'react';
import { BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { azar, type Datos } from '../datos';
import { iluminar } from './iluminar';
import { FORMAS, type Forma } from './arboles-geometria';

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

export { copas } from './arboles-geometria.ts';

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
      <meshStandardMaterial onBeforeCompile={iluminar} vertexColors flatShading roughness={1} metalness={0} />
    </instancedMesh>
  );
}
