import {
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  HalfFloatType,
  LinearFilter,
  RedFormat,
  RGFormat,
  UnsignedByteType,
  Vector4,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { caja, type Rejilla } from '../datos.ts';

// Oclusión con un plano cenital difuminado, adaptada de la versión 2 de Pueblo 3D, © 2026 noentiendox
// (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0).

/** Metros por celda y radios del difuminado: el contacto con los muros y la calle entera. */
const CELDA = 1,
  CERCA = 1.1,
  LEJOS = 5;
/** Lado máximo del plano, para no superar lo que admiten todos los móviles. */
const MAXIMO = 2048;

export type Tapado = {
  /** Plantas de lo construido: anillo exterior y huecos. */
  plantas: number[][][];
  /** Interiores a los que se entra. */
  salas: number[][];
  tapias: number[][];
  /** Copas, como x, z y radio. No tocan el suelo: solo quitan cielo. */
  copas: { x: number; z: number; rh: number }[];
};

export type Plano = { v: Float32Array; nx: number; nz: number; x0: number; z0: number; celda: number };

/** Rellena un polígono con huecos (par-impar) y conserva el valor más alto, o el nuevo con `encima`. */
export function rellenar({ v, nx, nz, x0, z0, celda }: Plano, anillos: number[][], valor: number, encima = false) {
  const b = caja(anillos[0]);
  const j0 = Math.max(0, Math.floor((b.z0 - z0) / celda)),
    j1 = Math.min(nz - 1, Math.ceil((b.z1 - z0) / celda));
  const cortes: number[] = [];
  for (let j = j0; j <= j1; j++) {
    const z = z0 + (j + 0.5) * celda;
    cortes.length = 0;
    for (const p of anillos)
      for (let a = 0, c = p.length - 2; a < p.length; c = a, a += 2) {
        if (p[a + 1] > z !== p[c + 1] > z) cortes.push(p[a] + ((p[c] - p[a]) * (z - p[a + 1])) / (p[c + 1] - p[a + 1]));
      }
    cortes.sort((m, n) => m - n);
    for (let k = 0; k + 1 < cortes.length; k += 2) {
      const i0 = Math.max(0, Math.ceil((cortes[k] - x0) / celda - 0.5)),
        i1 = Math.min(nx - 1, Math.floor((cortes[k + 1] - x0) / celda - 0.5));
      for (let i = i0; i <= i1; i++) v[j * nx + i] = encima ? valor : Math.max(v[j * nx + i], valor);
    }
  }
}

/** Media móvil de radio `r` celdas en las dos direcciones, dos veces: casi una gaussiana. */
export function difuminar({ v, nx, nz }: Plano, r: number): Float32Array {
  let a = v.slice(),
    b = new Float32Array(v.length);
  const w = 1 / (2 * r + 1);
  const pasada = (n: number, lineas: number, salto: number, linea: number) => {
    for (let l = 0; l < lineas; l++) {
      const o = l * linea;
      let s = 0;
      for (let k = -r; k <= r; k++) s += a[o + Math.min(n - 1, Math.max(0, k)) * salto];
      for (let k = 0; k < n; k++) {
        b[o + k * salto] = s * w;
        s += a[o + Math.min(n - 1, k + r + 1) * salto] - a[o + Math.max(0, k - r) * salto];
      }
    }
    [a, b] = [b, a];
  };
  for (let k = 0; k < 2; k++) {
    pasada(nx, nz, 1, nx);
    pasada(nz, nx, nx, 1);
  }
  return a;
}

/** Plano del casco con lo que tapa el cielo (r: contacto, g: calle) y cotas del terreno. */
export function planoOclusion(casco: Rejilla, { plantas, salas, tapias, copas }: Tapado) {
  const ancho = (casco.nx - 1) * casco.paso,
    fondo = (casco.nz - 1) * casco.paso;
  const celda = Math.max(CELDA, ancho / MAXIMO, fondo / MAXIMO);
  const nx = Math.max(1, Math.round(ancho / celda)),
    nz = Math.max(1, Math.round(fondo / celda));
  const plano: Plano = { v: new Float32Array(nx * nz), nx, nz, x0: casco.x0, z0: casco.z0, celda };
  for (const p of plantas) rellenar(plano, p, 1);
  for (const t of tapias)
    for (let i = 0; i + 3 < t.length; i += 2) {
      const l = Math.hypot(t[i + 2] - t[i], t[i + 3] - t[i + 1]) || 1;
      const ox = (-(t[i + 3] - t[i + 1]) / l) * 0.5,
        oz = ((t[i + 2] - t[i]) / l) * 0.5;
      rellenar(
        plano,
        [
          [
            t[i] + ox,
            t[i + 1] + oz,
            t[i + 2] + ox,
            t[i + 3] + oz,
            t[i + 2] - ox,
            t[i + 3] - oz,
            t[i] - ox,
            t[i + 1] - oz,
          ],
        ],
        0.6,
      );
    }
  for (const p of salas) rellenar(plano, [p], 0.4, true);
  const cerca = difuminar(plano, Math.max(1, Math.round(CERCA / celda)));
  for (const { x, z, rh } of copas) {
    const p: number[] = [];
    for (let k = 0; k < 8; k++) p.push(x + rh * Math.cos((k * Math.PI) / 4), z + rh * Math.sin((k * Math.PI) / 4));
    rellenar(plano, [p], 0.75);
  }
  const lejos = difuminar(plano, Math.round(LEJOS / celda));
  const px = new Uint8Array(nx * nz * 2);
  for (let k = 0; k < nx * nz; k++) {
    px[2 * k] = cerca[k] * 255;
    px[2 * k + 1] = lejos[k] * 255;
  }
  const cotas = Uint16Array.from(casco.v, (v) => DataUtils.toHalfFloat(v / 10));
  const texturas = [
    new DataTexture(px, nx, nz, RGFormat, UnsignedByteType),
    new DataTexture(cotas, casco.nx, casco.nz, RedFormat, HalfFloatType),
  ] as const;
  for (const t of texturas) {
    t.minFilter = t.magFilter = LinearFilter;
    t.wrapS = t.wrapT = ClampToEdgeWrapping;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
  }
  return {
    plano: texturas[0],
    cotas: texturas[1],
    caja: new Vector4(casco.x0, casco.z0, 1 / ancho, 1 / fondo),
    // Lleva cada cota al centro de su muestra.
    centro: new Vector4((casco.nx - 1) / casco.nx, (casco.nz - 1) / casco.nz, 0.5 / casco.nx, 0.5 / casco.nz),
  };
}

// Compartidos por todos los materiales; solo hay una escena a la vez. Con la caja a cero no se lee nada.
const UNIFORMES = {
  oclPlano: { value: null as DataTexture | null },
  oclCotas: { value: null as DataTexture | null },
  oclCaja: { value: new Vector4() },
  oclCentro: { value: new Vector4() },
};

/** Activa la oclusión de una escena y devuelve cómo retirarla. */
export function aplicarOclusion(o: ReturnType<typeof planoOclusion>) {
  UNIFORMES.oclPlano.value = o.plano;
  UNIFORMES.oclCotas.value = o.cotas;
  UNIFORMES.oclCaja.value.copy(o.caja);
  UNIFORMES.oclCentro.value.copy(o.centro);
  return () => {
    UNIFORMES.oclPlano.value = UNIFORMES.oclCotas.value = null;
    UNIFORMES.oclCaja.value.set(0, 0, 0, 0);
    o.plano.dispose();
    o.cotas.dispose();
  };
}

const PARS = `#include <common>
uniform sampler2D oclPlano;
uniform highp sampler2D oclCotas;
uniform vec4 oclCaja;
uniform vec4 oclCentro;`;

// `textureLod` permite leer dentro de una condición: lo alto y los tejados se ahorran el plano.
const SOMBRA = `#include <aomap_fragment>
{
  vec3 pM = -vViewPosition * mat3(viewMatrix) + cameraPosition;
  vec2 uvO = (pM.xz - oclCaja.xy) * oclCaja.zw;
  if (uvO.x > 0. && uvO.y > 0. && uvO.x < 1. && uvO.y < 1.) {
    vec3 nM = normal * mat3(viewMatrix);
    float pared = 1. - abs(nM.y), h = max(pM.y - textureLod(oclCotas, uvO * oclCentro.xy + oclCentro.zw, 0.).r, 0.);
    // Un tejado no se tapa a sí mismo.
    float peso = exp(-h * .22) * mix(.65 * (1. - smoothstep(1., 2.5, h)), 1., pared);
    if (peso > .05) {
      // Los muros miran un poco hacia fuera: en su propia línea, la mitad ya es la casa.
      vec2 oc = textureLod(oclPlano, uvO + nM.xz * .9 * oclCaja.zw, 0.).rg;
      float contacto = max(oc.r * (1. - pared), pared * .55) * exp(-h * 1.5), calle = oc.g * peso;
      reflectedLight.indirectDiffuse *= (1. - .8 * contacto) * (1. - .7 * calle);
      reflectedLight.directDiffuse *= (1. - .4 * contacto) * (1. - .2 * calle);
    }
  }
}`;

/** Añade la oclusión a un material estándar. */
export function ocluir(s: WebGLProgramParametersWithUniforms) {
  Object.assign(s.uniforms, UNIFORMES);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', PARS).replace('#include <aomap_fragment>', SOMBRA);
}
