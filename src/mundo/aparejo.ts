import { DoubleSide, MeshStandardMaterial } from 'three';
import { iluminar } from './iluminar';

const GLSL = `
varying vec4 vAsp;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ruido(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y);
}
const vec3 PIEDRA = vec3(0.55, 0.42, 0.24);
const vec3 LLAGA = vec3(0.36, 0.30, 0.22);
vec3 aparejo(vec3 c, vec4 a) {
  float tipo = floor(a.z + 0.5), u = a.x, v = a.y, L = a.w;
  float esq = floor(tipo / 10.); tipo -= esq * 10.;
  if (esq > 0.5) {
    float fila = floor(v / 0.34);
    float w = mod(fila, 2.) < 1. ? 0.5 : 0.28;
    bool ini = mod(esq, 2.) > 0.5, fin = esq > 1.5;
    float d = min(ini ? u : 1e3, fin ? L - u : 1e3);
    if (d < w) {
      vec3 s = PIEDRA * (0.88 + 0.2 * h21(vec2(fila, step(L * 0.5, u))));
      if (fract(v / 0.34) < 0.07 || w - d < 0.025) s *= 0.82;
      return s;
    }
  }
  if (tipo == 1.) {
    float fila = floor(v / 0.31), t0 = h21(vec2(fila, 3.)), w = 0.55 + 0.25 * t0, uu = u + t0 * 2.;
    float col = floor(uu / w);
    c *= 0.88 + 0.22 * h21(vec2(fila, col));
    float fu = fract(uu / w), fv = fract(v / 0.31);
    if (fu < 0.035 || fu > 0.975 || fv < 0.07) c = mix(c, c * 0.78, 0.8);
  } else if (tipo == 2.) {
    float fila = floor(v / 0.22), t0 = h21(vec2(fila, 7.)), w = 0.26 + 0.3 * t0, uu = u + t0 * 3.;
    float col = floor(uu / w), t = h21(vec2(fila, col));
    c *= 0.76 + 0.4 * t;
    float fu = fract(uu / w), fv = fract(v / 0.22 + (t - 0.5) * 0.18);
    if (fu < 0.06 || fu > 0.95 || fv < 0.12) c = mix(c, LLAGA, 0.6);
  } else if (tipo == 3.) {
    float n = ruido(vec2(u, v) * 0.8) * 0.6 + ruido(vec2(u, v) * 3.3) * 0.4;
    c *= 0.92 + 0.11 * n;
  } else if (tipo == 4.) {
    float fila = floor(v / 0.075), uu = u + mod(fila, 2.) * 0.13;
    c *= 0.88 + 0.2 * h21(vec2(fila, floor(uu / 0.26)));
    if (fract(uu / 0.26) < 0.05 || fract(v / 0.075) < 0.14) c = mix(c, vec3(0.55, 0.5, 0.45), 0.7);
  } else if (tipo == 6.) {
    float fila = floor(v / 0.46), t0 = h21(vec2(fila, 11.)), w = 0.6 + 0.35 * t0;
    float uu = u + t0 * 2. + (fract(v / 0.46) - 0.5) * (h21(vec2(fila, 5.)) - 0.5) * 0.5;
    float col = floor(uu / w), t = h21(vec2(fila, col));
    c *= 0.95 + 0.07 * t;
    float fu = fract(uu / w), fv = fract(v / 0.46 + (fract(u * 0.9) - 0.5) * (t - 0.5) * 0.12);
    if (fu < 0.03 || fu > 0.975 || fv < 0.05) c = vec3(0.12, 0.12, 0.12);
  } else if (tipo == 7.) {
    float fila = floor(v / 0.37), col = floor(u / 0.23);
    float canal = cos(fract(u / 0.23) * 6.28318);
    float junta = smoothstep(0.02, 0.17, fract(v / 0.37));
    float grano = ruido(vec2(u, v) * 9.);
    c *= (0.82 + 0.22 * h21(vec2(col, fila))) * (0.94 + 0.19 * canal + 0.07 * grano) * (0.81 + 0.19 * junta);
  } else if (tipo == 5.) {
    float fila = floor(v / 0.2), uu = u + mod(fila, 2.) * 0.2;
    c *= 0.95 + 0.07 * h21(vec2(fila, floor(uu / 0.4)));
    if (fract(uu / 0.4) < 0.02 || fract(v / 0.2) < 0.05) c *= 0.86;
  }
  return c;
}
`;

export function materialMuros() {
  const m = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0, side: DoubleSide });
  m.onBeforeCompile = (s) => {
    iluminar(s);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aspecto;\nvarying vec4 vAsp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAsp = aspecto;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vAsp.z > 0.5) diffuseColor.rgb = aparejo(diffuseColor.rgb, vAsp);');
  };
  m.customProgramCacheKey = () => 'muros';
  return m;
}
