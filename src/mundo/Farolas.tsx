import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  type PerspectiveCamera,
  type Points,
  ShaderMaterial,
} from 'three';
import { useCalidadBaja } from '../ajustes';
import { TACTIL } from '../parametros';
import type { Ambiente } from './hora';
import { encendido, MAX_LUCES, prepararFarolas, type Farol } from './luces';

/** Halo de todas las farolas, en una sola llamada de dibujo, y luz de las más cercanas. */
export function Farolas({ faroles, estado }: { faroles: Farol[]; estado: Ambiente }) {
  const scene = useThree((s) => s.scene);
  // Farolas que alumbran a la vez. Las demás solo muestran el halo.
  const luces = useCalidadBaja() ? 2 : TACTIL ? 4 : MAX_LUCES;
  const ref = useRef<Points>(null);
  const geo = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(faroles.flat(), 3));
    return g;
  }, [faroles]);
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { luz: { value: 0 }, escala: { value: 1 } },
        // Se adelanta medio metro para que la propia farola no tape el halo. De lejos no baja de 6 píxeles.
        vertexShader: `uniform float escala; varying float vLejos; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); p.z += .5;
      float d = max(-p.z, .1); vLejos = exp(-d / 1200.); gl_PointSize = clamp(2.2 * escala / d, 6., 256.); gl_Position = projectionMatrix * p; }`,
        fragmentShader: `uniform float luz; varying float vLejos; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard;
      float f = 1. - r; gl_FragColor = vec4(mix(vec3(1., .62, .26), vec3(1., .9, .7), smoothstep(.6, .95, f)), min(f * f * f + smoothstep(.45, .85, f) * .6, 1.) * luz * vLejos); }`,
      }),
    [],
  );
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => () => mat.dispose(), [mat]);
  // Justo antes de dibujar, con la cámara ya colocada por el jugador o el dron.
  useEffect(() => {
    const antes = scene.onBeforeRender;
    scene.onBeforeRender = (_r, _s, camara) => prepararFarolas(camara, faroles, luces, encendido(estado.noche));
    return () => {
      scene.onBeforeRender = antes;
    };
  }, [scene, faroles, estado, luces]);
  useFrame(({ camera, size, viewport }) => {
    const luz = encendido(estado.noche);
    if (ref.current) ref.current.visible = luz > 0;
    mat.uniforms.luz.value = luz;
    mat.uniforms.escala.value =
      (size.height * viewport.dpr) / (2 * Math.tan(((camera as PerspectiveCamera).fov * Math.PI) / 360));
  });
  if (!faroles.length) return null;
  return <points name="halos" ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={2} />;
}
