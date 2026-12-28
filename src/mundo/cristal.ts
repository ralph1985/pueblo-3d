import { Color, type Material } from 'three';
import type { Ambiente } from './hora';

// Reflejo de los cristales. Adaptado de la versión 2 de Pueblo 3D,
// © noentiendox (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0).

/** Color de los cristales. También los distingue en el sombreador, así que nada más debe usarlo. */
export const CRISTAL = '#2a2724';

/**
 * Los cristales reflejan el cielo de esa hora por arriba y, en oscuro, las casas de enfrente por
 * abajo; más cuanto más de lado se miran. El sol y la luna brillan en ellos salvo a la sombra.
 */
export function conReflejo<M extends Material>(m: M, cielo: Pick<Ambiente, 'cenit' | 'medio' | 'horizonte'>): M {
  const antes = m.onBeforeCompile.bind(m), previa = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    antes(s, r);
    Object.assign(s.uniforms, {
      uCristal: { value: new Color(CRISTAL) }, uCenit: { value: cielo.cenit }, uMedio: { value: cielo.medio }, uHorizonte: { value: cielo.horizonte },
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uCristal;\nvarying float vCristal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCristal = distance(color.rgb, uCristal) < 0.001 ? 1. : 0.;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uCenit;\nuniform vec3 uMedio;\nuniform vec3 uHorizonte;\nvarying float vCristal;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (vCristal > 0.5) roughnessFactor = 0.15;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (vCristal > 0.5) {
  vec3 haciaOjo = normalize(vViewPosition);
  vec3 rebote = inverseTransformDirection(reflect(-haciaOjo, normal), viewMatrix);
  float deLado = pow(1. - max(dot(haciaOjo, normal), 0.), 3.);
  vec3 alto = mix(uMedio, uCenit, smoothstep(0.12, 0.7, rebote.y));
  // el borde de los tejados de enfrente, algo torcido para que no sea una raya
  float tejados = smoothstep(0.16, 0.42, rebote.y + rebote.x * 0.12);
  totalEmissiveRadiance += mix(uHorizonte * vec3(0.13, 0.12, 0.11), alto, tejados) * (0.2 + 0.6 * deLado);
}`);
  };
  m.customProgramCacheKey = () => previa + '+reflejo';
  return m;
}
