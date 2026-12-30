import { Color, type Material } from 'three';
import type { Ambiente } from './hora';

// Cristales: reflejo y luz de noche. Adaptado de la versión 2 de Pueblo 3D,
// © noentiendox (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0).

/** Color de los cristales. También los distingue en el sombreador, así que nada más debe usarlo. */
export const CRISTAL = '#2a2724';

/** Margen del azul con el que cada cristal guarda cuándo se enciende. A la vista es el mismo color. */
const PASO = 0.0001,
  MARGEN = 0.0008;

/** Cristal que se enciende cuando la parte de ventanas con luz pasa de `turno` (0–1). Sin él, nunca. */
export function colorCristal(turno: number | null) {
  const c = new Color(CRISTAL);
  if (turno !== null) c.b += PASO + turno * MARGEN;
  return c;
}

/**
 * Los cristales reflejan el cielo de esa hora por arriba y, en oscuro, las casas de enfrente por
 * abajo; más cuanto más de lado se miran. El sol y la luna brillan en ellos salvo a la sombra.
 * De noche algunos tienen luz dentro, según la hora. Solo se ve el cristal: no alumbra la calle.
 */
export function conCristal<M extends Material>(m: M, cielo: Ambiente): M {
  const antes = m.onBeforeCompile.bind(m),
    previa = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    antes(s, r);
    Object.assign(s.uniforms, {
      uCristal: { value: new Color(CRISTAL) },
      uCenit: { value: cielo.cenit },
      uMedio: { value: cielo.medio },
      uHorizonte: { value: cielo.horizonte },
      uDentro: cielo.dentro,
    });
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uCristal;\nuniform vec2 uDentro;\nvarying float vCristal;\nvarying float vDentro;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vCristal = distance(color.rgb, uCristal) < 0.001 ? 1. : 0.;
float turno = (color.b - uCristal.b - ${PASO}) / ${MARGEN};
vDentro = vCristal > 0.5 && turno > -0.05 && turno < uDentro.x ? uDentro.y * (0.65 + 0.6 * fract(turno * 17.)) : 0.;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uCenit;\nuniform vec3 uMedio;\nuniform vec3 uHorizonte;\nvarying float vCristal;\nvarying float vDentro;',
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nif (vCristal > 0.5) roughnessFactor = 0.15;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
if (vCristal > 0.5) {
  vec3 haciaOjo = normalize(vViewPosition);
  vec3 rebote = inverseTransformDirection(reflect(-haciaOjo, normal), viewMatrix);
  float deLado = pow(1. - max(dot(haciaOjo, normal), 0.), 3.);
  vec3 alto = mix(uMedio, uCenit, smoothstep(0.12, 0.7, rebote.y));
  // el borde de los tejados de enfrente, algo torcido para que no sea una raya
  float tejados = smoothstep(0.16, 0.42, rebote.y + rebote.x * 0.12);
  totalEmissiveRadiance += mix(uHorizonte * vec3(0.13, 0.12, 0.11), alto, tejados) * (0.2 + 0.6 * deLado) + vec3(1., 0.6, 0.25) * vDentro;
}`,
      );
  };
  m.customProgramCacheKey = () => previa + '+cristal';
  return m;
}
