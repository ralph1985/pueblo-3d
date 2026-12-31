import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  Color,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  MathUtils,
  type Mesh,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  Vector3,
} from 'three';
import type { Ambiente } from '../mundo/hora';
import { quieto } from '../mundo/vegetacion';
import { TACTIL } from '../parametros';

const BOX = new Vector3(30, 18, 30);
const RAIN_SPEED = 11;
const SNOW_SPEED = 1.65;
const RAIN_COLOR = new Color('#c6d9e8');
const SNOW_COLOR = new Color('#fbfcff');

function particleGeometry(count: number) {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const seeds = new Float32Array(count * 4);
  let seed = 9241;
  for (let i = 0; i < seeds.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    seeds[i] = seed / 4294967296;
  }
  geometry.setAttribute('particleSeed', new InstancedBufferAttribute(seeds, 4));
  geometry.instanceCount = count;
  return geometry;
}

function particleMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: UniformsUtils.merge([
      UniformsLib.fog,
      {
        box: { value: BOX },
        rainOffset: { value: new Vector3() },
        snowOffset: { value: new Vector3() },
        rainShare: { value: 1 },
        intensity: { value: 0 },
        wind: { value: 0 },
        time: { value: 0 },
        light: { value: 1 },
        rainColor: { value: RAIN_COLOR },
        snowColor: { value: SNOW_COLOR },
      },
    ]),
    vertexShader: `
      #include <fog_pars_vertex>
      attribute vec4 particleSeed;
      uniform vec3 box, rainOffset, snowOffset;
      uniform float rainShare, intensity, wind, time;
      varying vec2 shape;
      varying float rain, opacity;

      void main() {
        rain = step(particleSeed.w, rainShare);
        vec3 drift = mix(snowOffset, rainOffset, rain);
        // Keep the volume around the camera while particles move in world space.
        vec3 relative = (fract(particleSeed.xyz + drift - cameraPosition / box) - .5) * box;
        relative.xz += (1. - rain) * .28 * vec2(
          sin(time * 1.4 + particleSeed.x * 36.),
          cos(time * 1.1 + particleSeed.z * 36.)
        );
        vec3 edge = abs(relative / box);
        opacity = intensity * (1. - smoothstep(.40, .49, max(edge.y, max(edge.x, edge.z))));
        opacity *= smoothstep(.6, 2.4, length(relative));
        vec4 mvPosition = vec4(mat3(viewMatrix) * relative, 1.);
        vec3 fall = mat3(viewMatrix) * vec3(wind * .32, -1., wind * .12);
        vec2 along = dot(fall.xy, fall.xy) > .0001 ? normalize(fall.xy) : vec2(0., -1.);
        vec2 axis = mix(vec2(0., 1.), along, rain);
        vec2 side = vec2(axis.y, -axis.x);
        float size = mix(.76, 1.3, particleSeed.y);
        mvPosition.xy += size * (
          axis * position.y * mix(.064, .15, rain) +
          side * position.x * mix(.064, .01, rain)
        );
        gl_Position = projectionMatrix * mvPosition;
        shape = position.xy;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform vec3 rainColor, snowColor;
      uniform float light;
      varying vec2 shape;
      varying float rain, opacity;

      void main() {
        float flake = (1. - smoothstep(.12, 1., length(shape))) * .77;
        float drop = (1. - smoothstep(.12, 1., abs(shape.x))) * (1. - smoothstep(.08, 1., abs(shape.y))) * .52;
        gl_FragColor = vec4(mix(snowColor, rainColor, rain) * light, opacity * mix(flake, drop, rain));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
}

function advance(offset: Vector3, dt: number, fall: number, wind: number) {
  offset.x = MathUtils.euclideanModulo(offset.x + (0.32 * wind * fall * dt) / BOX.x, 1);
  offset.y = MathUtils.euclideanModulo(offset.y - (fall * dt) / BOX.y, 1);
  offset.z = MathUtils.euclideanModulo(offset.z + (0.12 * wind * fall * dt) / BOX.z, 1);
}

/** One draw for both kinds of precipitation, with static per-particle seeds. */
export function Precipitation({ estado }: { estado: Ambiente }) {
  const mesh = useRef<Mesh>(null);
  const geometry = useMemo(() => particleGeometry(TACTIL ? 1500 : 4000), []);
  const material = useMemo(particleMaterial, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ clock }, dt) => {
    if (!mesh.current) return;
    const { lluvia, nieve, viento, noche } = estado;
    const amount = lluvia + nieve;
    mesh.current.visible = amount > 0.001 && !quieto();
    if (!mesh.current.visible) return;
    const { uniforms } = material;
    const step = Math.min(dt, 0.08);
    advance(uniforms.rainOffset.value, step, RAIN_SPEED, viento);
    advance(uniforms.snowOffset.value, step, SNOW_SPEED, viento);
    uniforms.rainShare.value = lluvia / amount;
    uniforms.intensity.value = Math.min(1, amount);
    uniforms.wind.value = viento;
    uniforms.time.value = clock.elapsedTime;
    uniforms.light.value = MathUtils.lerp(1, 0.24, noche);
  });
  return (
    <mesh
      ref={mesh}
      name="precipitation"
      geometry={geometry}
      material={material}
      frustumCulled={false}
      visible={false}
    />
  );
}
