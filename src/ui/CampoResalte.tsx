import { useEffect, useMemo } from 'react';
import { BufferGeometry, DoubleSide, Float32BufferAttribute } from 'three';
import type { Datos } from '../datos';
import { useCasa } from '../campo/estado';
import { alero } from '../mundo/edificios';

/** Marca en la maqueta la casa elegida: un velo sobre sus paredes y el contorno, visible a través de lo demás. */
export default function CampoResalte({ datos }: { datos: Datos }) {
  const id = useCasa((c) => c.tocada ?? c.delante);
  const geometrias = useMemo(() => {
    const e = datos.edificios.find((b) => b.id === id);
    if (!e) return null;
    const caras: number[] = [], lineas: number[] = [], abajo = e.h0 + 0.1;
    // `h0` y `h1` son cotas del terreno: las paredes suben desde ahí hasta el alero.
    const arriba = e.rasgos?.alero ?? e.h1 + alero(e);
    for (let k = 0; k < e.p.length; k += 2) {
      const l = (k + 2) % e.p.length;
      const [ax, az, bx, bz] = [e.p[k], e.p[k + 1], e.p[l], e.p[l + 1]];
      caras.push(ax, abajo, az, bx, abajo, bz, bx, arriba, bz, ax, abajo, az, bx, arriba, bz, ax, arriba, az);
      lineas.push(ax, arriba, az, bx, arriba, bz, ax, abajo, az, bx, abajo, bz, ax, abajo, az, ax, arriba, az);
    }
    const crear = (v: number[]) => new BufferGeometry().setAttribute('position', new Float32BufferAttribute(v, 3));
    return { caras: crear(caras), lineas: crear(lineas) };
  }, [datos, id]);
  useEffect(() => () => { geometrias?.caras.dispose(); geometrias?.lineas.dispose(); }, [geometrias]);
  if (!geometrias) return null;
  return (
    <>
      <mesh geometry={geometrias.caras} renderOrder={2}>
        <meshBasicMaterial color="#ffb020" transparent opacity={0.28} side={DoubleSide} depthWrite={false}
          polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
      </mesh>
      <lineSegments geometry={geometrias.lineas} renderOrder={3}>
        <lineBasicMaterial color="#ffb020" transparent opacity={0.85} depthTest={false} />
      </lineSegments>
    </>
  );
}
