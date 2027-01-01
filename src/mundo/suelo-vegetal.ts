// Dónde crecen la hierba y las matas, adaptado de la versión 2 de Pueblo 3D, © noentiendox
// (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0).

import { alturaTerreno, caja, dentro, type Datos } from '../datos.ts';
import { dado } from './arboles-geometria.ts';
import { rellenar } from './oclusion.ts';

/** Metros por celda del plano. */
export const CELDA = 0.5;
export const ERIAL = 0,
  NADA = 1,
  CUNETA = 2,
  RIBERA = 3,
  CAMPO = 4,
  VERDE = 5;
/** Zonas pavimentadas, con agua o cuidadas, donde no crece nada. */
const SIN_HIERBA = new Set(['plaza', 'deporte', 'piscina', 'cementerio', 'aparcamiento', 'agua', 'roca']);
const URBANA = new Set(['residential', 'living_street', 'pedestrian']);

export type Plano = { v: Uint8Array; nx: number; nz: number; x0: number; z0: number };

const PLANOS = new WeakMap<Datos, Plano>();

/** Plano del casco con lo que hay en cada medio metro. Se calcula una vez por escena. */
export function planoSuelo(d: Datos): Plano {
  const hecho = PLANOS.get(d);
  if (hecho) return hecho;
  const r = d.casco,
    nx = Math.ceil(((r.nx - 1) * r.paso) / CELDA),
    nz = Math.ceil(((r.nz - 1) * r.paso) / CELDA);
  const lienzo = { v: new Float32Array(nx * nz), nx, nz, x0: r.x0, z0: r.z0, celda: CELDA };
  const poner = (p: number[], tipo: number) => rellenar(lienzo, [p], tipo, true);
  /**
   * Franja de medio ancho `w` a lo largo de una línea de puntos de `salto` números (x primero, z al
   * final). Fila a fila y sin reservar memoria: hay miles de tramos.
   */
  const franja = (p: number[], salto: number, w: number, tipo: number) => {
    const n = salto - 1;
    for (let k = 0; k + salto + n < p.length; k += salto) {
      const ax = p[k],
        az = p[k + n],
        dx = p[k + salto] - ax,
        dz = p[k + salto + n] - az,
        l2 = dx * dx + dz * dz;
      if (!l2) continue;
      const j0 = Math.max(0, Math.floor((Math.min(az, az + dz) - w - r.z0) / CELDA));
      const j1 = Math.min(nz - 1, Math.floor((Math.max(az, az + dz) + w - r.z0) / CELDA));
      // Cuánto se ensancha cada fila según la inclinación del tramo.
      const ancho = dz ? (w * Math.sqrt(l2)) / Math.abs(dz) : 0;
      for (let j = j0; j <= j1; j++) {
        const z = r.z0 + (j + 0.5) * CELDA - az;
        let x0 = Math.min(0, dx) - w,
          x1 = Math.max(0, dx) + w;
        if (dz) {
          const x = (z / dz) * dx;
          x0 = Math.max(x0, x - ancho);
          x1 = Math.min(x1, x + ancho);
        }
        const i0 = Math.max(0, Math.ceil((ax + x0 - r.x0) / CELDA - 0.5)),
          i1 = Math.min(nx - 1, Math.floor((ax + x1 - r.x0) / CELDA - 0.5));
        for (let i = i0; i <= i1; i++) {
          const x = r.x0 + (i + 0.5) * CELDA - ax,
            t = Math.max(0, Math.min(1, (x * dx + z * dz) / l2));
          const ex = x - dx * t,
            ez = z - dz * t;
          if (ex * ex + ez * ez <= w * w) lienzo.v[j * nx + i] = tipo;
        }
      }
    }
  };
  const cerrada = (p: number[]) => [...p, p[0], p[1]];
  for (const z of d.zonas)
    if (z.tipo === 'cultivo' || z.tipo === 'verde') poner(z.p, z.tipo === 'verde' ? VERDE : CAMPO);
  for (const c of d.cauces) franja(c.p, 3, 5, RIBERA);
  // Los caminos tienen cuneta; en las calles del pueblo hay hormigón o acera hasta la pared.
  for (const c of d.calles) if (!URBANA.has(c.tipo)) franja(c.p, 3, c.ancho / 2 + 1.6, CUNETA);
  for (const c of d.calles) franja(c.p, 3, c.ancho / 2 + (URBANA.has(c.tipo) ? 2 : 0.35), NADA);
  for (const c of d.cauces) franja(c.p, 3, (c.ancho || 2) / 2, NADA);
  for (const z of d.zonas)
    if (SIN_HIERBA.has(z.tipo)) {
      poner(z.p, NADA);
      franja(cerrada(z.p), 2, 0.6, NADA);
    }
  // Entre casas está pavimentado; junto a naves y corrales sueltos, mucho menos.
  for (const e of d.edificios) {
    poner(e.p, NADA);
    franja(cerrada(e.p), 2, e.uso === 'industrial' || e.uso === 'agricola' ? 0.6 : 3, NADA);
  }
  for (const t of d.tapias ?? []) franja(t, 2, 0.4, NADA);
  const plano = { v: new Uint8Array(lienzo.v), nx, nz, x0: r.x0, z0: r.z0 };
  PLANOS.set(d, plano);
  return plano;
}

/** El mismo plano sin nada que plantar dentro de los polígonos. Sin polígonos es el original. */
export function despejarPlano(p: Plano, poligonos: number[][]): Plano {
  if (!poligonos.length) return p;
  const v = p.v.slice();
  for (const q of poligonos) {
    const b = caja(q);
    for (let j = Math.max(0, Math.floor((b.z0 - p.z0) / CELDA)); j < p.nz && p.z0 + j * CELDA < b.z1; j++)
      for (let i = Math.max(0, Math.floor((b.x0 - p.x0) / CELDA)); i < p.nx && p.x0 + i * CELDA < b.x1; i++)
        if (dentro(p.x0 + (i + 0.5) * CELDA, p.z0 + (j + 0.5) * CELDA, q)) v[j * p.nx + i] = NADA;
  }
  return { ...p, v };
}

/** Qué hay en un punto; fuera del casco, nada que plantar. */
export function tipoSuelo(p: Plano, x: number, z: number) {
  const a = Math.floor((x - p.x0) / CELDA),
    b = Math.floor((z - p.z0) / CELDA);
  return a < 0 || b < 0 || a >= p.nx || b >= p.nz ? NADA : p.v[b * p.nx + a];
}

/** Puesto en la rejilla del color de la foto más cercano al punto. */
const vertice = (d: Datos, x: number, z: number) => {
  const r = d.casco;
  return (Math.round((z - r.z0) / r.paso) * r.nx + Math.round((x - r.x0) / r.paso)) * 3;
};

export type Siembra = { radio: number; paso: number; tope: number };

const lineal = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const LINEAL = Float32Array.from({ length: 256 }, (_, i) => lineal(i / 255));
const PAJA = [0xc2, 0xb2, 0x7c].map((v) => LINEAL[v]),
  FRESCA = [0x84, 0x93, 0x4a].map((v) => LINEAL[v]);

/**
 * Planta los manojos alrededor de (cx, cz) escribiendo directamente sus matrices y colores, sin
 * reservar memoria; devuelve cuántos. En el mismo sitio sale siempre el mismo manojo. Solo crece en
 * suelo que en la foto sea verde o de tierra.
 */
export function sembrarHierba(
  d: Datos,
  plano: Plano,
  suelo: (x: number, z: number) => number,
  cx: number,
  cz: number,
  { radio, paso, tope }: Siembra,
  matrices: Float32Array,
  colores: Float32Array,
) {
  const foto = d.colorCasco;
  if (!foto) return 0;
  let n = 0;
  const i0 = Math.floor((cx - radio) / paso),
    i1 = Math.ceil((cx + radio) / paso);
  const j0 = Math.floor((cz - radio) / paso),
    j1 = Math.ceil((cz + radio) / paso);
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1 && n < tope; i++) {
      const x = (i + dado(i, j, 1)) * paso,
        z = (j + dado(i, j, 2)) * paso;
      if ((x - cx) ** 2 + (z - cz) ** 2 > radio * radio) continue;
      const tipo = tipoSuelo(plano, x, z);
      if (tipo === NADA) continue;
      const k = vertice(d, x, z),
        R = foto[k],
        G = foto[k + 1],
        B = foto[k + 2];
      const verdor = G - (R + B) / 2;
      // Los grises, azules y blancos de la foto son pavimento, tejado o agua.
      if (verdor <= 2 && R - B < 18) continue;
      // A corros, no repartida por igual.
      const corro = dado(Math.floor(x / 1.7), Math.floor(z / 1.7), 9);
      const cuanta =
        (tipo === CUNETA
          ? 0.6
          : tipo === RIBERA
            ? 0.75
            : tipo === CAMPO
              ? 0.3
              : tipo === VERDE
                ? 0.8
                : verdor > 6
                  ? 0.5
                  : verdor > 1
                    ? 0.28
                    : 0.12) *
        (0.35 + 1.3 * corro);
      if (dado(i, j, 3) > cuanta) continue;
      const y = suelo(x, z);
      if (Math.abs(y - alturaTerreno(d, x, z)) > 0.02) continue; // plataformas e interiores
      const u = dado(i, j, 4);
      const alto = (tipo === RIBERA ? 0.7 : tipo === CUNETA ? 0.34 : tipo === CAMPO ? 0.16 : 0.22) * (0.6 + 0.8 * u);
      const ancho = 0.42 + alto * 0.6,
        giro = u * Math.PI * 2,
        c = Math.cos(giro) * ancho,
        s = Math.sin(giro) * ancho;
      const m = n * 16;
      matrices[m] = c;
      matrices[m + 1] = 0;
      matrices[m + 2] = -s;
      matrices[m + 3] = 0;
      matrices[m + 4] = 0;
      matrices[m + 5] = alto;
      matrices[m + 6] = 0;
      matrices[m + 7] = 0;
      matrices[m + 8] = s;
      matrices[m + 9] = 0;
      matrices[m + 10] = c;
      matrices[m + 11] = 0;
      matrices[m + 12] = x;
      matrices[m + 13] = y - 0.02;
      matrices[m + 14] = z;
      matrices[m + 15] = 1;
      // Más pajiza cuanto menos verde la foto, y arrimada al color del suelo que la rodea.
      const seca = tipo === CAMPO ? 0.2 : Math.min(1, Math.max(0, 0.75 - verdor * 0.05) * (0.5 + 0.8 * dado(i, j, 5)));
      const luz = 0.85 + 0.3 * u;
      for (let q = 0; q < 3; q++)
        colores[n * 3 + q] = ((FRESCA[q] + (PAJA[q] - FRESCA[q]) * seca) * 0.65 + LINEAL[foto[k + q]] * 0.35) * luz;
      n++;
    }
  return n;
}

/** Puestos de las matas del monte: [x, z, verde]. Más densas donde la foto verdea y en las cuestas. */
export function puestosMatas(d: Datos, densidad = 1, plano = planoSuelo(d)): [number, number, number][] {
  const r = d.casco,
    foto = d.colorCasco,
    out: [number, number, number][] = [];
  if (!foto) return out;
  const paso = 2.5;
  /** Con un metro libre alrededor, para que la mata no asome sobre la calle ni la pared. */
  const libre = (x: number, z: number) =>
    [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].every(([a, b]) => {
      const t = tipoSuelo(plano, x + a, z + b);
      return t !== NADA && t !== CAMPO;
    });
  for (let z = r.z0 + 1; z < r.z0 + (r.nz - 2) * r.paso; z += paso)
    for (let x = r.x0 + 1; x < r.x0 + (r.nx - 2) * r.paso; x += paso) {
      const a = Math.round(x * 2),
        b = Math.round(z * 2);
      const jx = x + (dado(a, b, 11) - 0.5) * paso,
        jz = z + (dado(a, b, 12) - 0.5) * paso;
      const k = vertice(d, jx, jz),
        verde = foto[k + 1] - (foto[k] + foto[k + 2]) / 2;
      if (verde <= 2 && foto[k] - foto[k + 2] < 18) continue;
      const p = verde > 6 ? 0.55 : verde > 1 ? 0.25 : 0.06;
      if (dado(a, b, 13) > p * densidad || !libre(jx, jz)) continue;
      out.push([jx, jz, verde > 6 ? 1 : 0]);
    }
  return out;
}
