import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, type PerspectiveCamera } from 'three';
import type { Datos } from '../datos';
import { useCasa } from '../campo/estado';
import { lineaDe } from '../campo/muros';
import { alero } from '../mundo/edificios';

/** Marca en la maqueta la casa elegida: un velo sobre sus paredes y el contorno, visible a través de lo demás. */
export default function CampoResalte({ datos, suelo }: { datos: Datos; suelo: (x: number, z: number) => number }) {
  const id = useCasa((c) => c.modo === 'casa' ? c.tocada ?? c.delante : undefined);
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
  return (
    <>
      <Muros datos={datos} suelo={suelo} />
      {geometrias && <>
      <mesh geometry={geometrias.caras} renderOrder={2}>
        <meshBasicMaterial color="#ffb020" transparent opacity={0.28} side={DoubleSide} depthWrite={false}
          polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
      </mesh>
      <lineSegments geometry={geometrias.lineas} renderOrder={3}>
        <lineBasicMaterial color="#ffb020" transparent opacity={0.85} depthTest={false} />
      </lineSegments>
      </>}
    </>
  );
}

const COLORES = { sel: '#ffb020', 'no-existe': '#e0301e', distinto: '#7c4dd6', bien: '#1a8a4a', falta: '#1668c7' } as const;
const ALTO = 2.4, ANCHO = 0.34;
/** Parte de la altura de la maqueta que sube la imagen con el panel del muro abierto. */
const SUBIR = 0.26;

/** Un velo a cada lado del trozo y su contorno; «no existe» va además tachado. Sin línea, un poste. */
function velo(linea: number[], tachado: boolean, suelo: (x: number, z: number) => number) {
  const caras: number[] = [], lineas: number[] = [];
  if (linea.length === 2) {
    const [x, z] = linea, y = suelo(x, z), r = 0.5;
    lineas.push(x, y, z, x, y + 3, z, x - r, y + 3, z, x + r, y + 3, z, x, y + 3, z - r, x, y + 3, z + r);
    caras.push(x - r, y + 3, z, x, y + 3.6, z, x + r, y + 3, z, x, y + 3, z - r, x, y + 3.6, z, x, y + 3, z + r);
  }
  for (let k = 0; k + 3 < linea.length; k += 2) {
    const [ax, az, bx, bz] = linea.slice(k, k + 4), l = Math.hypot(bx - ax, bz - az);
    if (!l) continue;
    const n = Math.ceil(l / 1.5);
    for (let i = 0; i < n; i++) {
      const [x0, z0, x1, z1] = [i, i, i + 1, i + 1].map((v, j) => j % 2 ? az + ((bz - az) * v) / n : ax + ((bx - ax) * v) / n);
      const y0 = suelo(x0, z0), y1 = suelo(x1, z1);
      for (const s of [ANCHO, -ANCHO]) {
        const nx = ((bz - az) / l) * s, nz = (-(bx - ax) / l) * s;
        const a = [x0 + nx, y0, z0 + nz], b = [x1 + nx, y1, z1 + nz], c = [x1 + nx, y1 + ALTO, z1 + nz], d = [x0 + nx, y0 + ALTO, z0 + nz];
        caras.push(...a, ...b, ...c, ...a, ...c, ...d);
        lineas.push(...d, ...c, ...a, ...b);
        if (tachado) lineas.push(...a, ...c, ...b, ...d);
      }
    }
  }
  const crear = (v: number[]) => new BufferGeometry().setAttribute('position', new Float32BufferAttribute(v, 3));
  return { caras: crear(caras), lineas: crear(lineas) };
}

/** Vista previa de las respuestas de este móvil y el tramo elegido. No cambia la escena. */
function Muros({ datos, suelo }: { datos: Datos; suelo: (x: number, z: number) => number }) {
  const respuestas = useCasa((c) => c.respuestas), sel = useCasa((c) => c.modo === 'muro' ? c.muro : undefined);
  const punto = useCasa((c) => c.modo === 'otro' ? c.punto : undefined);
  const velos = useMemo(() => [
    ...respuestas.flatMap((r) => r.tipo === 'muro' ? [{ id: r.id, color: COLORES[r.respuesta], opacidad: r.respuesta === 'no-existe' ? 0.55 : 0.25,
      ...velo(r.linea, r.respuesta === 'no-existe', suelo) }] : [{ id: r.id, color: COLORES.falta, opacidad: 0.6, ...velo([r.punto.x, r.punto.z], false, suelo) }]),
    ...(punto ? [{ id: 'punto', color: COLORES.sel, opacidad: 0.8, ...velo([punto.x, punto.z], false, suelo) }] : []),
    ...(sel ? [{ id: 'sel', color: COLORES.sel, opacidad: 0.4, ...velo(lineaDe(datos.tapias ?? [], sel), false, suelo) }] : []),
  ], [respuestas, sel, punto, datos, suelo]);
  useEffect(() => () => { for (const v of velos) { v.caras.dispose(); v.lineas.dispose(); } }, [velos]);
  // El panel del muro tapa la parte baja: se sube la imagen para que lo tocado siga a la vista.
  const camara = useThree((s) => s.camera) as PerspectiveCamera, { width, height } = useThree((s) => s.size);
  const hayPanel = !!sel;
  useEffect(() => {
    if (!hayPanel) return;
    camara.setViewOffset(width, height, 0, height * SUBIR, width, height);
    return () => camara.clearViewOffset();
  }, [camara, width, height, hayPanel]);
  return <>{velos.map((v) => (
    <group key={v.id}>
      <mesh geometry={v.caras} renderOrder={4}>
        <meshBasicMaterial color={v.color} transparent opacity={v.opacidad} side={DoubleSide} depthWrite={false} />
      </mesh>
      <lineSegments geometry={v.lineas} renderOrder={5}>
        <lineBasicMaterial color={v.color} transparent opacity={0.9} depthTest={false} />
      </lineSegments>
    </group>
  ))}</>;
}
