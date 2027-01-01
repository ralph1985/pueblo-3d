// Adaptado de la versión 2 de Pueblo 3D, © noentiendox
// (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0).

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, type MeshStandardMaterial } from 'three';
import { TACTIL } from '../parametros';
import type { Datos } from '../datos';
import { RC_GRASS, grassMode } from '../rc-car/grass';
import { manojo } from './matas-geometria';
import { despejarPlano, planoSuelo, sembrarHierba, type Siembra } from './suelo-vegetal';
import { materialHojas } from './vegetacion';

const SIEMBRA: Siembra = TACTIL ? { radio: 15, paso: 0.55, tope: 1400 } : { radio: 26, paso: 0.42, tope: 5500 };
/** Cuánto hay que andar para volver a plantar. */
const ANDAR = 3;

const materialHierba = (coche?: typeof RC_GRASS) =>
  materialHojas({
    suelta: true,
    encoge: [SIEMBRA.radio * 0.6, SIEMBRA.radio - ANDAR],
    baja: coche && { alto: coche.height, aparta: coche.clear },
  });

/**
 * Hierba alrededor del que pasea: en cunetas, riberas y eriales. Solo existe a unos metros: al
 * andar se planta por delante y se recoge por detrás, y encoge hasta desaparecer en el borde.
 */
export function Hierba({
  datos,
  despejado,
  suelo,
}: {
  datos: Datos;
  despejado: number[][];
  suelo: (x: number, z: number) => number;
}) {
  const plano = useMemo(() => despejarPlano(planoSuelo(datos), despejado), [datos, despejado]);
  const hierba = useMemo(() => {
    const im = new InstancedMesh(manojo(TACTIL ? 6 : 10), materialHierba(), SIEMBRA.tope);
    im.name = 'hierba';
    im.instanceColor = new InstancedBufferAttribute(new Float32Array(SIEMBRA.tope * 3), 3);
    im.instanceMatrix.setUsage(DynamicDrawUsage);
    im.instanceColor.setUsage(DynamicDrawUsage);
    im.frustumCulled = false;
    im.receiveShadow = true;
    im.count = 0;
    return im;
  }, []);
  /** El material de siempre y, si se conduce el coche, el de la hierba recortada. */
  const materiales = useRef<{ normal?: MeshStandardMaterial; coche?: MeshStandardMaterial }>({});
  useEffect(() => {
    const m = materiales.current;
    m.normal = hierba.material as MeshStandardMaterial;
    return () => {
      hierba.geometry.dispose();
      m.normal?.dispose();
      m.coche?.dispose();
      m.coche = undefined;
      hierba.dispose();
    };
  }, [hierba]);

  const donde = useRef({ x: 1e9, z: 1e9, plano });
  useFrame(({ camera }) => {
    const { x, y, z } = camera.position,
      d = donde.current;
    // Desde el aire no se distingue: ni se planta ni se dibuja.
    const alto = y - suelo(x, z) > 15;
    if (!alto && (d.plano !== plano || (x - d.x) ** 2 + (z - d.z) ** 2 > ANDAR * ANDAR)) {
      d.x = x;
      d.z = z;
      d.plano = plano;
      hierba.count = sembrarHierba(
        datos,
        plano,
        suelo,
        x,
        z,
        SIEMBRA,
        hierba.instanceMatrix.array as Float32Array,
        hierba.instanceColor!.array as Float32Array,
      );
      hierba.instanceMatrix.needsUpdate = true;
      hierba.instanceColor!.needsUpdate = true;
    }
    hierba.visible = !alto && hierba.count > 0;
    const m = materiales.current;
    const material = grassMode.rc ? (m.coche ??= materialHierba(RC_GRASS)) : m.normal;
    if (material && hierba.material !== material) hierba.material = material;
  });
  return <primitive object={hierba} />;
}
