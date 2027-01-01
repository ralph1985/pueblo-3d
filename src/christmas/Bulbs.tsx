import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferGeometry,
  CustomBlending,
  Float32BufferAttribute,
  Fog,
  OneFactor,
  OneMinusSrcAlphaFactor,
  type PerspectiveCamera,
  ShaderMaterial,
} from 'three';
import type { Ambiente } from '../mundo/hora';
import { encendido } from '../mundo/luces';
import { quieto } from '../mundo/vegetacion';
import { BULBS } from './contract';

// The color is premultiplied: a solid core, that shows by day over pale stone, and an additive halo.
const VERTEX = `attribute vec3 tint; uniform float scale, minSize, time, twinkle, fogNear, fogFar; varying vec3 vTint; varying float vFar, vGlow;
void main(){
  vec4 p = modelViewMatrix * vec4(position, 1.);
  float d = max(length(p.xyz), .1);
  // Towards the camera, so that the garland holding the bulb does not hide it.
  p.xyz *= 1. - min(.14, d * .5) / d;
  float phase = fract(sin(float(gl_VertexID) * 12.9898) * 43758.5453) * 6.2832;
  vGlow = 1. - twinkle * .35 * (.5 + .5 * sin(time * (1.4 + phase * .25) + phase));
  vTint = tint;
  vFar = mix(1., .45, smoothstep(30., 220., d)) * (1. - smoothstep(fogNear, fogFar, d));
  gl_PointSize = clamp(.25 * scale / d, minSize, 64.);
  gl_Position = projectionMatrix * p;
}`;
const FRAGMENT = `uniform float night; varying vec3 vTint; varying float vFar, vGlow;
void main(){
  float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard;
  float core = 1. - smoothstep(.3, .45, r);
  float halo = (1. - r) * (1. - r) * mix(.25, .9, night);
  vec3 light = mix(vTint * .95, mix(vTint, vec3(1.), .45), night) * mix(.85, 1., vGlow);
  gl_FragColor = vec4((light * core + vTint * halo * vGlow * (1. - core)) * vFar, core * vFar);
}`;

/** All the bulbs in a single draw call. */
export function Bulbs({ lights, sky }: { lights: number[]; sky: Ambiente }) {
  const geometry = useMemo(() => {
    const position: number[] = [],
      tint: number[] = [];
    for (let i = 0; i < lights.length; i += 4) {
      position.push(lights[i], lights[i + 1], lights[i + 2]);
      // The shader writes straight to the screen: the colors stay in sRGB.
      const hex = parseInt(BULBS[lights[i + 3]].slice(1), 16);
      tint.push((hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(position, 3));
    g.setAttribute('tint', new Float32BufferAttribute(tint, 3));
    g.computeBoundingSphere();
    return g;
  }, [lights]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        uniforms: {
          night: { value: 0 },
          scale: { value: 1 },
          minSize: { value: 1.5 },
          time: { value: 0 },
          twinkle: { value: 1 },
          fogNear: { value: 1e5 },
          fogFar: { value: 2e5 },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
      }),
    [],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ scene, camera, size, viewport, clock }) => {
    const u = material.uniforms;
    if (scene.fog instanceof Fog) {
      u.fogNear.value = scene.fog.near;
      u.fogFar.value = scene.fog.far;
    }
    u.night.value = encendido(sky.noche);
    u.scale.value = (size.height * viewport.dpr) / (2 * Math.tan(((camera as PerspectiveCamera).fov * Math.PI) / 360));
    u.minSize.value = 1.5 * viewport.dpr;
    u.time.value = clock.elapsedTime % 3600;
    u.twinkle.value = quieto() ? 0 : 1;
  });
  if (!lights.length) return null;
  return <points name="christmas-bulbs" geometry={geometry} material={material} renderOrder={3} />;
}
