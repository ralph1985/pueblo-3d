import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { BackSide, BufferGeometry, Color, DoubleSide, type DirectionalLight, type Mesh, MeshStandardMaterial, ShaderMaterial } from 'three';
import { type Datos } from '../datos';
import type { ModeloMunicipal } from '../modelos/contrato';
import { CALIDAD_BAJA, SOMBRAS } from '../entrada';
import { Arboles } from './Arboles';
import { TROZO } from './edificios';
import { montarMundo } from './ensamblar';
import { Jugador } from './Jugador';
import { Matas } from './Matas';

export const HORIZONTE = '#e6d8c0';
const CENIT = '#5f8fcf';

function Cielo() {
  const mat = useMemo(() => new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: { arriba: { value: new Color(CENIT) }, medio: { value: new Color('#a9c3df') }, abajo: { value: new Color(HORIZONTE) } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
    fragmentShader: `uniform vec3 arriba; uniform vec3 medio; uniform vec3 abajo; varying vec3 vP;
      void main(){ float h = clamp(vP.y, -1., 1.);
        vec3 c = h < 0.12 ? mix(abajo, medio, smoothstep(-0.02, 0.12, h)) : mix(medio, arriba, smoothstep(0.12, 0.7, h));
        gl_FragColor = vec4(c, 1.); }`,
  }), []);
  const ref = useRef<import('three').Mesh>(null);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    let f = 0;
    const tick = () => { ref.current?.position.copy(camera.position); f = requestAnimationFrame(tick); };
    tick();
    return () => cancelAnimationFrame(f);
  }, [camera]);
  return <mesh ref={ref} material={mat} renderOrder={-1} frustumCulled={false}><sphereGeometry args={[5000, 24, 12]} /></mesh>;
}

const CERCA = CALIDAD_BAJA ? 70 : 150;

function Detalles({ trozos, sombras }: { trozos: { x: number; z: number; g: BufferGeometry }[]; sombras: boolean }) {
  const refs = useRef<(Mesh | null)[]>([]);
  const mat = useMemo(() => new MeshStandardMaterial({
    vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0, side: DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }), []);
  useFrame(({ camera }) => {
    const lim = CERCA + TROZO * 0.71;
    trozos.forEach((t, i) => {
      const m = refs.current[i];
      if (m) m.visible = Math.hypot(t.x - camera.position.x, t.z - camera.position.z) < lim && camera.position.y < 400;
    });
  });
  return <>{trozos.map((t, i) => (
    <mesh name="detalles" key={i} ref={(m) => { refs.current[i] = m; }} geometry={t.g} material={mat} castShadow={sombras} receiveShadow />
  ))}</>;
}

const MEDIR = new URLSearchParams(location.search).has('perf');

function Medidor({ montaje, tiempos }: { montaje: number; tiempos: Record<string, number> }) {
  const { gl, scene } = useThree();
  const acc = useRef({ t: 0, n: 0, peor: 0 });
  useEffect(() => { Object.assign(window, { __escena: scene }); }, [scene]);
  useFrame((_, dt) => {
    const a = acc.current;
    a.t += dt; a.n++; a.peor = Math.max(a.peor, dt);
    if (a.t >= 2) {
      let mallas = 0, geos = 0;
      const grupos: Record<string, number> = {};
      scene.traverse((o) => {
        const me = o as Mesh;
        if (!me.isMesh) return;
        mallas++; if (me.visible) geos++;
        const g = me.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3;
        const inst = (me as unknown as { count?: number; isInstancedMesh?: boolean }).isInstancedMesh ? (me as unknown as { count: number }).count : 1;
        let k = me.name, q = me.parent;
        while (!k && q) { k = q.name; q = q.parent; }
        k = k || (inst > 1 ? 'instancias' : 'otros');
        grupos[k] = (grupos[k] ?? 0) + Math.round(n * inst);
      });
      Object.assign(window, { __perf: { montaje: Math.round(montaje), tiempos, fps: Math.round(a.n / a.t), peorMs: Math.round(a.peor * 1000), llamadas: gl.info.render.calls, triangulos: gl.info.render.triangles, geometrias: gl.info.memory.geometries, texturas: gl.info.memory.textures, mallas, visibles: geos, grupos } });
      a.t = 0; a.n = 0; a.peor = 0;
    }
  });
  return null;
}

export function Mundo({ datos, modelo }: { datos: Datos; modelo?: ModeloMunicipal }) {
  const sol = useRef<DirectionalLight>(null);
  const { casco, entorno, edificios, detalles, tapias, urbano, mobiliario, cables, calles, paredes, libre, obstaculos, suelo, muros, montaje, tiempos } = useMemo(() => montarMundo(datos, modelo), [datos, modelo]);
  const sombras = SOMBRAS;

  return (
    <>
      <fog attach="fog" args={[HORIZONTE, 180, 3600]} />
      <Cielo />
      {MEDIR && <Medidor montaje={montaje} tiempos={tiempos} />}
      <hemisphereLight args={['#dfe9f7', '#9c8466', 1.05]} />
      <directionalLight ref={sol} color="#fff0d6" intensity={2.4} castShadow={sombras}
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.04}
        shadow-camera-left={-70} shadow-camera-right={70} shadow-camera-top={70} shadow-camera-bottom={-70}
        shadow-camera-near={1} shadow-camera-far={500} />
      <mesh name="casco" geometry={casco} receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={1} metalness={0} />
      </mesh>
      <mesh name="entorno" geometry={entorno}>
        <meshStandardMaterial vertexColors flatShading roughness={1} metalness={0} />
      </mesh>
      <mesh name="calles" geometry={calles} receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={1} metalness={0} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      <mesh name="edificios" geometry={edificios} material={muros} castShadow receiveShadow />
      <Detalles trozos={detalles} sombras={sombras} />
      <mesh name="tapias" geometry={tapias} material={muros} castShadow receiveShadow />
      <mesh name="urbano" geometry={urbano} castShadow={sombras} receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} metalness={0} side={DoubleSide} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} />
      </mesh>
      <mesh name="mobiliario" geometry={mobiliario} castShadow={sombras} receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.9} metalness={0} side={DoubleSide} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} />
      </mesh>
      <lineSegments geometry={cables}>
        <lineBasicMaterial color="#2a2623" />
      </lineSegments>
      <Arboles datos={datos} suelo={suelo} sombras={sombras} />
      {!CALIDAD_BAJA && <Matas datos={datos} suelo={suelo} />}
      <Jugador datos={datos} suelo={suelo} paredes={paredes} libre={libre} sol={sol} obstaculos={obstaculos} />
    </>
  );
}
