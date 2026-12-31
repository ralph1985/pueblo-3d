import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BackSide,
  DataTexture,
  Fog,
  LessEqualDepth,
  LinearFilter,
  LinearMipmapLinearFilter,
  MathUtils,
  RedFormat,
  RepeatWrapping,
  type DirectionalLight,
  type HemisphereLight,
  type Mesh,
  ShaderMaterial,
} from 'three';
import { getAjustes, useEfecto } from '../ajustes';
import { TACTIL } from '../parametros';
import { applyWeather, type SkyWeather } from '../weather/apply';
import { weatherForChoice, type Weather } from '../weather/conditions';
import { actualizarAmbiente, crearAmbiente, instante, type Ambiente as Estado } from './hora';
import { LADO, ruidoNubes } from './nubes';
import { sombrasDe } from './sombras';
import { quieto, soplar } from './vegetacion';

const { alcance, mapa } = sombrasDe(TACTIL);

const DURACION_TIEMPO = 2;

/** Cielo y luz del pueblo según la hora y el tiempo elegidos. */
export function useAmbiente({ lat, lon }: { lat: number; lon: number }, forecast: Weather | null): Estado {
  const estado = useMemo(() => {
    const { hora, tiempo } = getAjustes();
    const a = actualizarAmbiente(crearAmbiente(), instante(Date.now(), hora), lat, lon);
    applyWeather(a, weatherForChoice(tiempo, null));
    return a;
  }, [lat, lon]);
  const reloj = useRef(0);
  const puesta = useRef({ hora: getAjustes().hora, destino: weatherForChoice(getAjustes().tiempo, null) });
  const transicion = useRef<{ desde: SkyWeather; segundos: number } | null>(null);
  useFrame((_, dt) => {
    reloj.current += dt;
    const { hora, tiempo } = getAjustes();
    const destino = weatherForChoice(tiempo, forecast);
    const tiempoCambia = destino !== puesta.current.destino;
    if (tiempoCambia) {
      transicion.current = quieto()
        ? null
        : {
            desde: {
              clouds: estado.nubes,
              fog: estado.densidadNiebla,
              rain: estado.lluvia,
              snow: estado.nieve,
              wind: estado.viento,
            },
            segundos: 0,
          };
    }
    const paso = transicion.current;
    if (!paso && !tiempoCambia && hora === puesta.current.hora && (hora !== null || reloj.current < 1)) return;
    reloj.current = 0;
    puesta.current = { hora, destino };
    actualizarAmbiente(estado, instante(Date.now(), hora), lat, lon);
    if (paso) {
      paso.segundos += dt;
      const progreso = MathUtils.smoothstep(paso.segundos, 0, DURACION_TIEMPO);
      if (progreso < 1 && !quieto()) {
        applyWeather(estado, {
          clouds: MathUtils.lerp(paso.desde.clouds, destino?.clouds ?? estado.nubes, progreso),
          fog: MathUtils.lerp(paso.desde.fog, destino?.fog ?? 0, progreso),
          rain: MathUtils.lerp(paso.desde.rain, destino?.rain ?? 0, progreso),
          snow: MathUtils.lerp(paso.desde.snow, destino?.snow ?? 0, progreso),
          wind: MathUtils.lerp(paso.desde.wind, destino?.wind ?? 0, progreso),
        });
        return;
      }
      transicion.current = null;
    }
    applyWeather(estado, destino);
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
          astros: { value: 1 },
          niebla: { value: estado.niebla },
          densidadNiebla: { value: 0 },
        },
        vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
        fragmentShader: `uniform vec3 arriba; uniform vec3 medio; uniform vec3 abajo; uniform vec3 resplandor; uniform vec3 sol; uniform float noche; uniform vec3 luna; uniform float fase; uniform float verLuna; varying vec3 vP;
      uniform float astros; uniform vec3 niebla; uniform float densidadNiebla;
      uniform vec3 nubeLuz; uniform float cobertura;
      #ifdef NUBES
      uniform sampler2D ruido; uniform vec3 nubeSombra; uniform float deriva;
      #endif
      float azar(vec3 p){ p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      void main(){ vec3 d = normalize(vP); float h = clamp(d.y, -1., 1.), cerca = max(dot(d, sol), 0.);
        vec3 c = h < 0.12 ? mix(abajo, medio, smoothstep(-0.02, 0.12, h)) : mix(medio, arriba, smoothstep(0.12, 0.7, h));
        c += resplandor * (pow(cerca, 4.) * .45 * (1. - smoothstep(0., .45, h)) + pow(cerca, 32.) * .5) * astros;
        c = mix(c, vec3(1., .95, .82), smoothstep(.99975, .9999, cerca) * astros);
        if (noche > 0.) {
          float e = azar(floor(d * 300.));
          c += vec3(.8, .85, 1.) * smoothstep(.998, 1., e) * noche * (1. - .5 * fase * verLuna) * smoothstep(.04, .3, h) * astros;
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
        float techo = smoothstep(.55, 1., cobertura) * smoothstep(.02, .22, h);
        #ifdef NUBES
        // Un techo plano que se mueve despacio; hacia el horizonte se funden con la calima.
        if (h > .02) {
          vec2 uv = d.xz / (h + .12) * .23 + vec2(deriva, deriva * .35);
          float n = texture2D(ruido, uv).r * .72 + texture2D(ruido, uv * 2.9 + .37).r * .28;
          float um = .8 - cobertura * .5;
          float a = smoothstep(um, um + .16, n) * smoothstep(.02, .22, h) * smoothstep(0., .2, cobertura);
          vec3 nube = mix(nubeLuz, nubeSombra, smoothstep(um + .04, um + .34, n) * .8) + resplandor * pow(cerca, 4.) * .35;
          c = mix(c, nube, max(a * .88, techo));
        }
        #else
        c = mix(c, nubeLuz, techo * .85);
        #endif
        c = mix(c, niebla, densidadNiebla * mix(.97, .55, smoothstep(.0, .8, h)));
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
    mat.uniforms.astros.value = estado.astros;
    mat.uniforms.densidadNiebla.value = estado.densidadNiebla;
    mat.uniforms.fase.value = estado.fraccionLuna;
    // Bajo el horizonte no se pinta.
    mat.uniforms.verLuna.value = estado.haciaLuna.y > -0.02 ? estado.luna * estado.astros : 0;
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
  useFrame(({ clock }) => {
    soplar(clock.elapsedTime, estado.viento);
    if (niebla.current) {
      niebla.current.color.copy(estado.niebla);
      niebla.current.near = MathUtils.lerp(180, 6, estado.densidadNiebla);
      niebla.current.far = MathUtils.lerp(3600, 90, estado.densidadNiebla ** 0.5);
    }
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
