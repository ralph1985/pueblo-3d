import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BackSide,
  DataTexture,
  Fog,
  LessEqualDepth,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
  type DirectionalLight,
  type HemisphereLight,
  type Mesh,
  ShaderMaterial,
} from 'three';
import { getAjustes, useEfecto } from '../ajustes';
import { TACTIL } from '../parametros';
import { actualizarAmbiente, crearAmbiente, instante, type Ambiente as Estado } from './hora';
import { LADO, ruidoNubes } from './nubes';
import { sombrasDe } from './sombras';
import { quieto } from './vegetacion';

const { alcance, mapa } = sombrasDe(TACTIL);

/** Cielo y luz del pueblo a su hora, o a la fija de los ajustes. */
export function useAmbiente({ lat, lon }: { lat: number; lon: number }): Estado {
  const estado = useMemo(
    () => actualizarAmbiente(crearAmbiente(), instante(Date.now(), getAjustes().hora), lat, lon),
    [lat, lon],
  );
  const reloj = useRef(0),
    puesta = useRef(getAjustes().hora);
  useFrame((_, dt) => {
    reloj.current += dt;
    const { hora } = getAjustes();
    if (hora === puesta.current && (hora !== null || reloj.current < 1)) return;
    reloj.current = 0;
    puesta.current = hora;
    actualizarAmbiente(estado, instante(Date.now(), hora), lat, lon);
  });
  return estado;
}

function texturaNubes() {
  const t = new DataTexture(ruidoNubes(), LADO, LADO, RedFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

function Cielo({ estado }: { estado: Estado }) {
  const nubes = useEfecto('nubes');
  const ruido = useMemo(() => (nubes ? texturaNubes() : null), [nubes]);
  useEffect(() => () => ruido?.dispose(), [ruido]);
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        defines: ruido ? { NUBES: '' } : {},
        side: BackSide,
        depthWrite: false,
        depthFunc: LessEqualDepth,
        fog: false,
        uniforms: {
          arriba: { value: estado.cenit },
          medio: { value: estado.medio },
          abajo: { value: estado.horizonte },
          resplandor: { value: estado.resplandor },
          sol: { value: estado.haciaSol },
          noche: { value: 0 },
          luna: { value: estado.haciaLuna },
          fase: { value: 0 },
          verLuna: { value: 0 },
          ruido: { value: ruido },
          nubeLuz: { value: estado.nubeLuz },
          nubeSombra: { value: estado.nubeSombra },
          cobertura: { value: 0 },
          deriva: { value: 0 },
        },
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
        fragmentShader: `uniform vec3 arriba; uniform vec3 medio; uniform vec3 abajo; uniform vec3 resplandor; uniform vec3 sol; uniform float noche; uniform vec3 luna; uniform float fase; uniform float verLuna; varying vec3 vP;
      #ifdef NUBES
      uniform sampler2D ruido; uniform vec3 nubeLuz; uniform vec3 nubeSombra; uniform float cobertura; uniform float deriva;
      #endif
      float azar(vec3 p){ p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      void main(){ vec3 d = normalize(vP); float h = clamp(d.y, -1., 1.), cerca = max(dot(d, sol), 0.);
        vec3 c = h < 0.12 ? mix(abajo, medio, smoothstep(-0.02, 0.12, h)) : mix(medio, arriba, smoothstep(0.12, 0.7, h));
        c += resplandor * (pow(cerca, 4.) * .45 * (1. - smoothstep(0., .45, h)) + pow(cerca, 32.) * .5);
        c = mix(c, vec3(1., .95, .82), smoothstep(.99975, .9999, cerca));
        if (noche > 0.) {
          float e = azar(floor(d * 300.));
          c += vec3(.8, .85, 1.) * smoothstep(.998, 1., e) * noche * (1. - .5 * fase * verLuna) * smoothstep(.04, .3, h);
        }
        // Luna: una esfera iluminada desde donde está el sol, así la fase sale sola. Algo mayor
        // que la real para que se distinga.
        float cl = dot(d, luna);
        if (cl > .999 && verLuna > 0.) {
          const float R = .022;
          vec3 q = (d - luna * cl) / R;
          float r2 = dot(q, q);
          if (r2 < 1.) {
            vec3 n = q - luna * sqrt(1. - r2);
            float manchas = .86 + .14 * sin(n.x * 9. + 1.3) * sin(n.y * 7. + .4);
            vec3 disco = mix(c + vec3(.012, .016, .026), vec3(.92, .94, 1.) * manchas, smoothstep(-.08, .08, dot(n, sol)));
            c = mix(c, disco, smoothstep(1., .8, r2) * verLuna);
          }
        }
        c += vec3(.25, .3, .42) * pow(max(cl, 0.), 600.) * verLuna * fase * noche * .6;
        #ifdef NUBES
        // Un techo plano que se mueve despacio; hacia el horizonte se funden con la calima.
        if (h > .02) {
          vec2 uv = d.xz / (h + .12) * .23 + vec2(deriva, deriva * .35);
          float n = texture2D(ruido, uv).r * .72 + texture2D(ruido, uv * 2.9 + .37).r * .28;
          float um = .8 - cobertura * .5;
          float a = smoothstep(um, um + .16, n) * smoothstep(.02, .22, h);
          vec3 nube = mix(nubeLuz, nubeSombra, smoothstep(um + .04, um + .34, n) * .8) + resplandor * pow(cerca, 4.) * .35;
          c = mix(c, nube, a * .88);
        }
        #endif
        gl_FragColor = vec4(c, 1.); }`,
      }),
    [estado, ruido],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  const ref = useRef<Mesh>(null);
  const camera = useThree((s) => s.camera);
  useFrame(({ clock }) => {
    ref.current?.position.copy(camera.position);
    mat.uniforms.cobertura.value = estado.nubes;
    mat.uniforms.deriva.value = quieto() ? 0 : clock.elapsedTime * 0.0012;
    mat.uniforms.noche.value = estado.noche;
    mat.uniforms.fase.value = estado.fraccionLuna;
    // Bajo el horizonte no se pinta.
    mat.uniforms.verLuna.value = estado.haciaLuna.y > -0.02 ? estado.luna : 0;
  });
  // El último de lo opaco y al fondo: donde tapan casas o terreno no se calcula el cielo. Lo
  // transparente (halos) va después y, como el cielo no escribe profundidad, no lo tapa.
  return (
    <mesh name="cielo" ref={ref} material={mat} renderOrder={1000} frustumCulled={false}>
      <sphereGeometry args={[5000, 24, 12]} />
    </mesh>
  );
}

/** Cielo, niebla y luces. `Jugador` coloca la luz directa alrededor de la cámara. */
export function Ambiente({
  estado,
  sol,
  sombras,
}: {
  estado: Estado;
  sol: React.RefObject<DirectionalLight | null>;
  sombras: boolean;
}) {
  const hemi = useRef<HemisphereLight>(null),
    niebla = useRef<Fog>(null);
  useFrame(() => {
    niebla.current?.color.copy(estado.niebla);
    if (hemi.current) {
      hemi.current.color.copy(estado.cielo);
      hemi.current.groundColor.copy(estado.suelo);
      hemi.current.intensity = estado.ambiente;
    }
    if (sol.current) {
      sol.current.color.copy(estado.luz);
      sol.current.intensity = estado.intensidad;
    }
  });
  return (
    <>
      <fog ref={niebla} attach="fog" args={[estado.niebla.getHex(), 180, 3600]} />
      <Cielo estado={estado} />
      <hemisphereLight ref={hemi} />
      <directionalLight
        ref={sol}
        castShadow={sombras}
        shadow-mapSize={[mapa, mapa]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.04}
        shadow-autoUpdate={false}
        shadow-camera-left={-alcance}
        shadow-camera-right={alcance}
        shadow-camera-top={alcance}
        shadow-camera-bottom={-alcance}
        shadow-camera-near={1}
        shadow-camera-far={500}
      />
    </>
  );
}
