// Viento, moteado de hojas y encogimiento con la distancia adaptados de la versión 2 de Pueblo 3D,
// © noentiendox (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0).

import { DoubleSide, FrontSide, MeshStandardMaterial, Vector2 } from 'three';
import { iluminar } from './iluminar';

const QUIETO = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
/** El sistema pide menos movimiento. */
export const quieto = () => QUIETO?.matches ?? false;
const AIRE = { uAire: { value: 0 }, uMece: { value: 1 } };

/** El reloj del viento; sin balanceo si el sistema pide menos movimiento. */
export function soplar(t: number, viento: number) {
  AIRE.uMece.value = quieto() ? 0 : 1 + viento * 1.2;
  AIRE.uAire.value = t % 3600;
}

type Opciones = {
  /** Encoge las instancias hasta desaparecer entre estas distancias a la cámara. */
  encoge?: [number, number];
  /** Parte de la altura que conservan las instancias, y distancias a la cámara entre las que se apartan. */
  baja?: { alto: number; aparta: [number, number] };
  /** Oculta las instancias a menos de `radio` de `centro`: ahí las dibuja la malla detallada. */
  hueco?: { centro: { value: Vector2 }; radio: number };
  /** Hojas sueltas, visibles por las dos caras y sin oscurecer la de atrás. */
  suelta?: boolean;
  moteado?: boolean;
  quieta?: boolean;
};

/**
 * Material de vegetación instanciada: se mece en la gráfica, sin tocar la geometría, y recibe
 * farolas y oclusión como el resto del pueblo.
 */
export function materialHojas({ encoge, baja, hueco, suelta = false, moteado = false, quieta = false }: Opciones = {}) {
  const m = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 0,
    side: suelta ? DoubleSide : FrontSide,
  });
  const lejos = encoge && `vec2(${encoge[0].toFixed(1)}, ${encoge[1].toFixed(1)})`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, AIRE, hueco ? { uCentro: hueco.centro } : {});
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float viento; uniform float uAire; uniform float uMece;${hueco ? ' uniform vec2 uCentro;' : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  { vec3 o = instanceMatrix[3].xyz;
    ${lejos ? `transformed *= 1. - smoothstep(${lejos}.x, ${lejos}.y, distance(o.xz, cameraPosition.xz));` : ''}
    ${
      baja
        ? `transformed.y *= ${baja.alto.toFixed(2)};
    transformed *= smoothstep(${baja.aparta[0].toFixed(2)}, ${baja.aparta[1].toFixed(2)}, distance(o.xz, cameraPosition.xz));`
        : ''
    }
    ${hueco ? `if (distance(o.xz, uCentro) < ${hueco.radio.toFixed(1)}) transformed *= 0.;` : ''}
    ${
      quieta
        ? ''
        : `float f = o.x * .21 + o.z * .16, racha = uMece * viento * (.6 + .4 * sin(uAire * .37 + f * .3));
    transformed.x += racha * (sin(uAire * 1.4 + f) + .4 * sin(uAire * 3.7 + f * 2.3 + position.y * 3.));
    transformed.z += racha * .7 * (cos(uAire * 1.1 + f * 1.3) + .4 * sin(uAire * 3.1 + position.x * 4.));`
    } }`,
      );
    // Las dos caras de una brizna miran al cielo: sin esto, la de atrás saldría negra.
    if (suelta)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        `#include <normal_fragment_begin>
  normal = normalize(vNormal); nonPerturbedNormal = normal;`,
      );
    if (moteado)
      s.fragmentShader = s.fragmentShader
        .replace(
          'void main() {',
          `float moteHoja(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
void main() {`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
  { float l = length(vViewPosition);
    if (l < 40.) {
      vec3 q = -vViewPosition * mat3(viewMatrix) + cameraPosition;
      float n = moteHoja(floor(q * 9.)) * .6 + moteHoja(floor(q * 21. + 7.)) * .4;
      diffuseColor.rgb *= 1. + (n - .5) * .55 * (1. - smoothstep(12., 40., l));
    } }`,
        );
    iluminar(s);
  };
  const clave = `hojas-${lejos ?? ''}-${baja ? `${baja.alto}-${baja.aparta.join('-')}` : ''}-${hueco?.radio ?? ''}-${suelta}-${moteado}-${quieta}`;
  m.customProgramCacheKey = () => clave;
  return m;
}
