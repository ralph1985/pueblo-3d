import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BufferGeometry,
  DoubleSide,
  InstancedBufferGeometry,
  InstancedMesh,
  type DirectionalLight,
  type Material,
  type Mesh,
  MeshStandardMaterial,
  type MeshStandardMaterialParameters,
} from 'three';
import { type Datos } from '../datos';
import { setAjustes, useAjustes, useCalidadBaja, useEfecto } from '../ajustes';
import { christmasYear, onReturn } from '../christmas/season';
import { setUi, useUi } from '../entrada';
import { CAMPO, MEDIR, NOTAS, TACTIL } from '../parametros';
import { Precipitation } from '../weather/Precipitation';
import type { Weather } from '../weather/conditions';
import { surfaceUniforms, updateSurfaceUniforms, withWeatherSurface } from '../weather/surfaces';
import { Ambiente, useAmbiente } from './Ambiente';
import { conAparejo, conTerreno, materialMuros } from './aparejo';
import { Arboles } from './Arboles';
import { CalidadAutomatica } from './CalidadAutomatica';
import { TROZO } from './edificios';
import { conCristal } from './cristal';
import type { Pueblo } from './ensamblar';
import type { Ambiente as Estado } from './hora';
import { iluminar } from './iluminar';
import { Farolas } from './Farolas';
import { Jugador } from './Jugador';
import { aplicarOclusion } from './oclusion';
import { Matas } from './Matas';
import { Mirada } from './Mirada';
import { Hierba } from './Hierba';
import { hasSharedPositions, subscribeSharedPositions } from '../presence/positions';

const ResidentAvatars = lazy(() => import('../presence/ResidentAvatars'));

// Solo se descarga con la decoración puesta. Si no llega, el pueblo se queda sin ella.
const Christmas = lazy(() =>
  import('../christmas/Christmas').catch((error) => {
    console.warn('Decoración de Navidad omitida', error);
    return { default: () => null };
  }),
);

/** Materiales del pueblo: farolas y oclusión, y sobre ellas el aspecto de cada superficie. `liso`: sin relieve ni ruido. */
function materialesPueblo(liso: boolean, superficies: ReturnType<typeof surfaceUniforms> | null) {
  const base = (p: MeshStandardMaterialParameters) =>
    Object.assign(
      new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, metalness: 0, ...p }),
      { onBeforeCompile: iluminar },
    );
  const encima = (n: number) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n });
  const materiales = {
    muros: materialMuros(liso),
    entorno: base({}),
    mobiliario: base({ roughness: 0.9, side: DoubleSide, ...encima(3) }),
    casco: conTerreno(base({}), liso),
    calles: conAparejo(base(encima(2)), liso),
    urbano: conAparejo(base({ roughness: 0.9, side: DoubleSide, ...encima(3) }), liso),
  };
  if (superficies) {
    withWeatherSurface(materiales.casco, superficies, 'ground');
    withWeatherSurface(materiales.entorno, superficies, 'ground');
    withWeatherSurface(materiales.calles, superficies, 'street');
    withWeatherSurface(materiales.muros, superficies, 'building');
    withWeatherSurface(materiales.urbano, superficies, 'urban');
  }
  return materiales;
}

function Detalles({
  trozos,
  sombras,
  estado,
}: {
  trozos: { x: number; z: number; g: BufferGeometry }[];
  sombras: boolean;
  estado: Estado;
}) {
  const refs = useRef<(Mesh | null)[]>([]);
  const cerca = useCalidadBaja() ? 70 : 150,
    reflejos = useEfecto('reflejos');
  const mat = useMemo(() => {
    const m = Object.assign(
      new MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: 0.9,
        metalness: 0,
        side: DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      { onBeforeCompile: iluminar },
    );
    return reflejos ? conCristal(m, estado) : m;
  }, [estado, reflejos]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ camera }) => {
    const lim = cerca + TROZO * 0.71;
    trozos.forEach((t, i) => {
      const m = refs.current[i];
      if (m) m.visible = Math.hypot(t.x - camera.position.x, t.z - camera.position.z) < lim && camera.position.y < 400;
    });
  });
  return (
    <>
      {trozos.map((t, i) => (
        <mesh
          name="detalles"
          key={i}
          ref={(m) => {
            refs.current[i] = m;
          }}
          geometry={t.g}
          material={mat}
          castShadow={sombras}
          receiveShadow
        />
      ))}
    </>
  );
}

/** Una malla del pueblo partida en cuadros. */
function Trozos({
  trozos,
  ...resto
}: {
  trozos: BufferGeometry[];
  name: string;
  material: Material;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  return (
    <>
      {trozos.map((g, i) => (
        <mesh key={i} geometry={g} {...resto} />
      ))}
    </>
  );
}

function Medidor({ montaje, tiempos }: { montaje: number; tiempos: Record<string, number> }) {
  const { gl, scene } = useThree();
  const acc = useRef({ t: 0, n: 0, peor: 0 });
  useEffect(() => {
    Object.assign(window, { __escena: scene, __ajustar: setAjustes });
  }, [scene]);
  useFrame((_, dt) => {
    const a = acc.current;
    a.t += dt;
    a.n++;
    a.peor = Math.max(a.peor, dt);
    if (a.t >= 2) {
      let mallas = 0,
        geos = 0;
      const grupos: Record<string, number> = {};
      scene.traverse((o) => {
        const me = o as Mesh;
        if (!me.isMesh) return;
        mallas++;
        if (me.visible) geos++;
        const g = me.geometry,
          n = Math.min(g.drawRange.count, g.index ? g.index.count : g.attributes.position.count) / 3;
        let inst = me instanceof InstancedMesh ? me.count : 1;
        if (g instanceof InstancedBufferGeometry) inst = me.visible ? g.instanceCount : 0;
        let k = me.name,
          q = me.parent;
        while (!k && q) {
          k = q.name;
          q = q.parent;
        }
        k = k || (inst > 1 ? 'instancias' : 'otros');
        grupos[k] = (grupos[k] ?? 0) + Math.round(n * inst);
      });
      Object.assign(window, {
        __perf: {
          montaje: Math.round(montaje),
          tiempos,
          fps: Math.round(a.n / a.t),
          peorMs: Math.round(a.peor * 1000),
          llamadas: gl.info.render.calls,
          triangulos: gl.info.render.triangles,
          geometrias: gl.info.memory.geometries,
          texturas: gl.info.memory.textures,
          mallas,
          visibles: geos,
          grupos,
        },
      });
      a.t = 0;
      a.n = 0;
      a.peor = 0;
    }
  });
  return null;
}

/**
 * Compila los sombreadores sin bloquear y no dibuja hasta tenerlos. Con dos fotogramas en pantalla ya se
 * puede entrar: antes, el botón respondería tarde.
 */
function Arranque({ alCompilar }: { alCompilar: () => void }) {
  const { gl, scene, camera } = useThree();
  const n = useRef(0);
  useEffect(() => {
    let vivo = true;
    const seguir = () => {
      if (vivo) alCompilar();
    };
    const limite = setTimeout(seguir, 8000);
    gl.compileAsync(scene, camera).then(seguir, seguir);
    return () => {
      vivo = false;
      clearTimeout(limite);
    };
  }, [gl, scene, camera, alCompilar]);
  useFrame(() => {
    if (++n.current === 2) setUi({ cargado: true });
  });
  return null;
}

/** Avisa si el móvil retira los gráficos, normalmente por falta de memoria, y no los devuelve enseguida. */
function Contexto() {
  const lienzo = useThree((s) => s.gl.domElement);
  useEffect(() => {
    let espera = 0;
    const perdido = (e: Event) => {
      e.preventDefault();
      espera = window.setTimeout(() => setUi({ perdido: true }), 1500);
    };
    const vuelto = () => {
      clearTimeout(espera);
      setUi({ perdido: false });
    };
    lienzo.addEventListener('webglcontextlost', perdido);
    lienzo.addEventListener('webglcontextrestored', vuelto);
    return () => {
      clearTimeout(espera);
      lienzo.removeEventListener('webglcontextlost', perdido);
      lienzo.removeEventListener('webglcontextrestored', vuelto);
    };
  }, [lienzo]);
  return null;
}

/** `tapias`: los muros que se ven en lugar de los del pueblo. */
export function Mundo({
  datos,
  pueblo,
  tapias = pueblo.tapias,
  forecast,
  modeloId,
  alCompilar,
}: {
  datos: Datos;
  pueblo: Pueblo;
  tapias?: BufferGeometry[];
  forecast: Weather | null;
  /** El modelo municipal, solo si se ha cargado. */
  modeloId?: string;
  alCompilar: () => void;
}) {
  const sol = useRef<DirectionalLight>(null);
  const {
    casco,
    entorno,
    edificios,
    detalles,
    urbano,
    mobiliario,
    cables,
    faroles,
    oclusion,
    calles,
    paredes,
    libre,
    obstaculos,
    suelo,
    aceras,
    montaje,
    tiempos,
  } = pueblo;
  // Los trozos de las calles comparten búfer: basta con el primero.
  const rodadura = useMemo(() => [calles[0].attributes.position.array, aceras], [calles, aceras]);
  const calidad = useAjustes((a) => a.calidad),
    relieve = useEfecto('relieve');
  const excluir = useUi((u) => u.excluir);
  const residents = useSyncExternalStore(subscribeSharedPositions, hasSharedPositions);
  const navidad = useAjustes((a) => a.navidad);
  const felizAno = useSyncExternalStore(onReturn, () => christmasYear(navidad, Date.now(), MEDIR));
  const [despejado, setDespejado] = useState<number[][]>([]);
  const conSuperficies = useEfecto('superficies');
  const superficies = useMemo(surfaceUniforms, []);
  const materiales = useMemo(
    () => materialesPueblo(!relieve, conSuperficies ? superficies : null),
    [relieve, conSuperficies, superficies],
  );
  useEffect(
    () => () => {
      for (const m of Object.values(materiales)) m.dispose();
    },
    [materiales],
  );
  const { sombras, oclusion: conOclusion, hierba: conHierba, precipitacion } = useAjustes((a) => a.recorte);
  useLayoutEffect(() => (conOclusion ? aplicarOclusion(oclusion()) : undefined), [oclusion, conOclusion]);
  const ambiente = useAmbiente(datos.origen, forecast);
  useFrame(() => {
    if (conSuperficies) updateSurfaceUniforms(superficies, ambiente);
  });

  return (
    <>
      <Ambiente estado={ambiente} sol={sol} sombras={sombras} />
      {precipitacion && <Precipitation estado={ambiente} />}
      <Farolas faroles={faroles} estado={ambiente} />
      {felizAno !== null && (
        <Suspense fallback={null}>
          <Christmas
            data={datos}
            town={pueblo}
            sky={ambiente}
            walls={paredes}
            modelId={modeloId}
            year={felizAno}
            shadows={sombras && !TACTIL}
            onClear={setDespejado}
          />
        </Suspense>
      )}
      {calidad === 'automatica' && <CalidadAutomatica forecast={forecast} />}
      {(NOTAS || CAMPO || excluir) && <Mirada datos={datos} />}
      <Contexto />
      <Arranque alCompilar={alCompilar} />
      {MEDIR && <Medidor montaje={montaje} tiempos={tiempos} />}
      <Trozos name="casco" trozos={casco} material={materiales.casco} receiveShadow />
      <mesh name="entorno" geometry={entorno} material={materiales.entorno} />
      <Trozos name="calles" trozos={calles} material={materiales.calles} receiveShadow />
      <Trozos name="edificios" trozos={edificios} material={materiales.muros} castShadow receiveShadow />
      <Detalles trozos={detalles} sombras={sombras && !TACTIL} estado={ambiente} />
      <Trozos name="tapias" trozos={tapias} material={materiales.muros} castShadow receiveShadow />
      <Trozos
        name="urbano"
        trozos={urbano}
        material={materiales.urbano}
        castShadow={sombras && !TACTIL}
        receiveShadow
      />
      <Trozos
        name="mobiliario"
        trozos={mobiliario}
        material={materiales.mobiliario}
        castShadow={sombras && !TACTIL}
        receiveShadow
      />
      <lineSegments geometry={cables}>
        <lineBasicMaterial color="#2a2623" />
      </lineSegments>
      <Arboles datos={datos} suelo={suelo} sombras={sombras} />
      {calidad !== 'baja' && <Matas datos={datos} despejado={despejado} suelo={suelo} />}
      {conHierba && <Hierba datos={datos} despejado={despejado} suelo={suelo} />}
      {residents && (
        <Suspense fallback={null}>
          <ResidentAvatars ground={suelo} />
        </Suspense>
      )}
      <Jugador
        datos={datos}
        suelo={suelo}
        paredes={paredes}
        libre={libre}
        sol={sol}
        haciaLuz={ambiente.haciaLuz}
        obstaculos={obstaculos}
        rodadura={rodadura}
      />
    </>
  );
}
