import { Vector3, Vector4, type Camera, type WebGLProgramParametersWithUniforms } from 'three';

// Luces difusas en el sombreador, atenuación y encendido por cercanía adaptados de la versión 2 de
// Pueblo 3D, © 2026 noentiendox (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0).

/** Centro de la lámpara, en coordenadas del mundo. */
export type Farol = [x: number, y: number, z: number];

export const MAX_LUCES = 8;
/** Metros a los que deja de llegar la luz de una farola. */
const ALCANCE = 20;
/** Metros por delante de la cámara donde se centra la elección, para gastar luces en lo que se ve. */
const ADELANTE = 8;

const suave = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** De 0 a 1, cuánto alumbran las farolas según `noche`: empiezan con el sol ya puesto. */
export const encendido = (noche: number) => suave(0.05, 0.6, noche);

/**
 * Deja en `out` los índices de las `n` farolas más cercanas a (x, y, z) con su peso. El peso baja a cero
 * al acercarse la siguiente de la lista y a lo lejos, para que ninguna se encienda o apague de golpe.
 */
export function elegir(
  faroles: Farol[],
  x: number,
  y: number,
  z: number,
  n: number,
  out: { i: number; d: number; peso: number }[],
) {
  out.length = 0;
  for (let i = 0; i < faroles.length; i++) {
    const f = faroles[i],
      d = Math.hypot(f[0] - x, f[1] - y, f[2] - z);
    if (out.length > n && d >= out[n].d) continue;
    let k = out.length;
    while (k > 0 && out[k - 1].d > d) k--;
    out.splice(k, 0, { i, d, peso: 0 });
    if (out.length > n + 1) out.pop();
  }
  const siguiente = out.length > n ? out[n].d : Infinity;
  if (out.length > n) out.length = n;
  for (const e of out) e.peso = Math.min(1, (siguiente - e.d) / 6) * (1 - suave(50, 90, e.d));
  return out;
}

// Compartidos por todos los materiales; solo hay una escena a la vez.
const posiciones = Array.from({ length: MAX_LUCES }, () => new Vector4());
const UNIFORMES = { farolas: { value: 0 }, farolaPos: { value: posiciones } };

const elegidas: ReturnType<typeof elegir> = [];
const v = new Vector3();

/** Pasa al sombreador las farolas que alumbran, en coordenadas de la cámara. Con `luz` 0 no cuestan nada. */
export function prepararFarolas(camara: Camera, faroles: Farol[], maximo: number, luz: number) {
  let n = 0;
  if (luz > 0) {
    camara.getWorldDirection(v).multiplyScalar(ADELANTE);
    const { x, y, z } = camara.position;
    for (const { i, peso } of elegir(faroles, x + v.x, y, z + v.z, Math.min(maximo, MAX_LUCES), elegidas)) {
      if (peso <= 0) continue;
      v.set(...faroles[i]).applyMatrix4(camara.matrixWorldInverse);
      posiciones[n++].set(v.x, v.y, v.z, peso * luz);
    }
  }
  UNIFORMES.farolas.value = n;
}

const PARS = `#include <common>
uniform int farolas;
uniform vec4 farolaPos[${MAX_LUCES}];`;

// Solo luz difusa y sin sombras: las PointLight de Three cuestan en cada píxel aunque estén apagadas.
const LUZ = `for (int i = 0; i < ${MAX_LUCES}; i++) {
  if (i >= farolas) break;
  vec3 hacia = farolaPos[i].xyz - geometryPosition;
  float d2 = dot(hacia, hacia);
  if (d2 >= ${(ALCANCE ** 2).toFixed(1)}) continue;
  float d = sqrt(d2), k = d2 / ${(ALCANCE ** 2).toFixed(1)};
  float caida = (1. - k * k) * (1. - k * k) / max(pow(d, 1.6), 0.5);
  reflectedLight.directDiffuse += vec3(20., 11.5, 4.6) * farolaPos[i].w * caida * max(dot(geometryNormal, hacia) / d, 0.) * BRDF_Lambert(material.diffuseColor);
}
#include <lights_fragment_end>`;

/** `onBeforeCompile` de los materiales estándar que reciben la luz de las farolas. */
export function alumbrar(s: WebGLProgramParametersWithUniforms) {
  Object.assign(s.uniforms, UNIFORMES);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', PARS).replace('#include <lights_fragment_end>', LUZ);
}
