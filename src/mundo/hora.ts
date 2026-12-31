import { Color, Vector2, Vector3 } from 'three';
import { coberturaDia } from './nubes.ts';
import { ecuatoriales, horizontales, longitudSol, posicionLuna } from './luna.ts';

// Posición del sol y paletas por elevación adaptadas de la versión 2 de Pueblo 3D, © 2026 noentiendox
// (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0).

const RAD = Math.PI / 180;

/** Elevación y acimut del sol, en radianes y desde el norte, con un error de décimas de grado. */
export function posicionSol(t: number, lat: number, lon: number) {
  const d = t / 86400000 - 10957.5; // días desde J2000
  const { ra, dec } = ecuatoriales(d, longitudSol(d), 0);
  return horizontales(d, ra, dec, lat, lon);
}

const RELOJ = new Intl.DateTimeFormat('es-ES', {
  timeZone: 'Europe/Madrid',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
  hourCycle: 'h23',
});

/** Hora peninsular de un instante, en horas con decimales. */
export function horaLocal(t: number) {
  const partes = RELOJ.formatToParts(new Date(t));
  const n = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value ?? 0);
  return n('hour') + n('minute') / 60 + n('second') / 3600;
}

/** Hora de `?hora=`, como `20.5` o `20:30`. Devuelve null si falta o no es válida. */
export function leerHora(texto: string | null) {
  const m = /^(\d{1,2})(?::([0-5]\d)|(\.\d+))?$/.exec(texto ?? '');
  if (!m) return null;
  const h = Number(m[1]) + (m[2] ? Number(m[2]) / 60 : Number(m[3] ?? 0));
  return h < 24 ? h : null;
}

/** Instante de hoy en el que son las `hora`. Sin hora fija, el propio instante. */
export const instante = (t: number, hora: number | null) => (hora === null ? t : t + (hora - horaLocal(t)) * 3600000);

type Paleta = {
  cenit: string;
  medio: string;
  horizonte: string;
  niebla: string;
  resplandor: string;
  luz: string;
  intensidad: number;
  cielo: string;
  suelo: string;
  ambiente: number;
  noche: number;
  /** Nubes: el lado que da al sol y la panza. */
  nubeLuz: string;
  nubeSombra: string;
};

/**
 * Por elevación del sol en grados. La última es el aspecto fijo que tenía el visor.
 * `niebla` va aparte de `horizonte` porque recibe el mapeo de tono de la escena y el cielo no.
 */
const PALETAS: [number, Paleta][] = [
  [
    -14,
    {
      cenit: '#33476f',
      medio: '#465a84',
      horizonte: '#5a6b90',
      niebla: '#1a2547',
      resplandor: '#000000',
      luz: '#9fb4e0',
      intensidad: 0.5,
      cielo: '#7f97c8',
      suelo: '#3c3d4c',
      ambiente: 1.15,
      noche: 1,
      nubeLuz: '#2a344c',
      nubeSombra: '#161d30',
    },
  ],
  [
    -7,
    {
      cenit: '#3c5285',
      medio: '#5c6a96',
      horizonte: '#7d7c9c',
      niebla: '#343355',
      resplandor: '#3a2434',
      luz: '#9fb4e0',
      intensidad: 0.3,
      cielo: '#8798c8',
      suelo: '#454250',
      ambiente: 1.25,
      noche: 0.7,
      nubeLuz: '#4a4462',
      nubeSombra: '#272c44',
    },
  ],
  [
    -3,
    {
      cenit: '#4a64a0',
      medio: '#8186ae',
      horizonte: '#cf9a8c',
      niebla: '#9a5a4c',
      resplandor: '#b0563e',
      luz: '#c89a90',
      intensidad: 0.12,
      cielo: '#a3a8cc',
      suelo: '#5e4d48',
      ambiente: 1.4,
      noche: 0.25,
      nubeLuz: '#d88a76',
      nubeSombra: '#5a5276',
    },
  ],
  [
    1,
    {
      cenit: '#5474b4',
      medio: '#a3a3bc',
      horizonte: '#ecae82',
      niebla: '#d99a74',
      resplandor: '#d8703a',
      luz: '#ff9f5e',
      intensidad: 0.9,
      cielo: '#bcbfd4',
      suelo: '#7c6150',
      ambiente: 1.4,
      noche: 0,
      nubeLuz: '#ffb080',
      nubeSombra: '#8a7490',
    },
  ],
  [
    7,
    {
      cenit: '#5a80c4',
      medio: '#adb6cc',
      horizonte: '#ecc39c',
      niebla: '#e2b894',
      resplandor: '#a8683a',
      luz: '#ffcb94',
      intensidad: 1.8,
      cielo: '#cfd8e8',
      suelo: '#8e745a',
      ambiente: 1.25,
      noche: 0,
      nubeLuz: '#ffd9b0',
      nubeSombra: '#a99cb0',
    },
  ],
  [
    20,
    {
      cenit: '#5f8fcf',
      medio: '#a9c3df',
      horizonte: '#e6d8c0',
      niebla: '#e6d8c0',
      resplandor: '#000000',
      luz: '#fff0d6',
      intensidad: 2.4,
      cielo: '#dfe9f7',
      suelo: '#9c8466',
      ambiente: 1.05,
      noche: 0,
      nubeLuz: '#ffffff',
      nubeSombra: '#c3ccda',
    },
  ],
];

const COLORES = [
  'cenit',
  'medio',
  'horizonte',
  'niebla',
  'resplandor',
  'luz',
  'cielo',
  'suelo',
  'nubeLuz',
  'nubeSombra',
] as const;
const CIFRAS = ['intensidad', 'ambiente', 'noche'] as const;
/** Claridad casi cenital de las noches sin luna. */
const SIN_LUNA = new Vector3(-0.4, 1, 0.3).normalize();
const entre01 = (v: number) => Math.min(1, Math.max(0, v));
const TRAMOS = PALETAS.map(([grados, p]) => ({
  grados,
  cifras: p,
  colores: COLORES.map((k) => new Color(p[k])),
}));

export type Ambiente = Record<(typeof COLORES)[number], Color> &
  Record<(typeof CIFRAS)[number], number> & {
    /** Hacia el sol, con x al este, y arriba y z al sur. */
    haciaSol: Vector3;
    /** Hacia la luz directa: el sol o, de noche, la luna; sin ella, una claridad cenital. */
    haciaLuz: Vector3;
    haciaLuna: Vector3;
    /** Parte iluminada de la luna (0 nueva, 1 llena) y cuánto se distingue en el cielo. */
    fraccionLuna: number;
    luna: number;
    /** Cuánto cielo tapan las nubes (0–1). */
    nubes: number;
    densidadNiebla: number;
    lluvia: number;
    nieve: number;
    viento: number;
    astros: number;
    /** Ventanas de las casas habitadas: parte con luz (x) y cuánto se nota (y). */
    dentro: { value: Vector2 };
  };

export const crearAmbiente = (): Ambiente => ({
  cenit: new Color(),
  medio: new Color(),
  horizonte: new Color(),
  niebla: new Color(),
  resplandor: new Color(),
  luz: new Color(),
  cielo: new Color(),
  suelo: new Color(),
  nubeLuz: new Color(),
  nubeSombra: new Color(),
  intensidad: 0,
  ambiente: 0,
  noche: 0,
  haciaSol: new Vector3(),
  haciaLuz: new Vector3(),
  haciaLuna: new Vector3(),
  fraccionLuna: 0,
  luna: 0,
  nubes: 0,
  densidadNiebla: 0,
  lluvia: 0,
  nieve: 0,
  viento: 0,
  astros: 1,
  dentro: { value: new Vector2() },
});

/** Parte de las ventanas con luz a cada hora: muchas a la de cenar y casi ninguna de madrugada. Es ambientación, sin datos detrás. */
const VELA: [number, number][] = [
  [0, 0.22],
  [1.5, 0.07],
  [4, 0.03],
  [6.5, 0.15],
  [8.5, 0.3],
  [17, 0.4],
  [21, 0.6],
  [23, 0.4],
  [24, 0.22],
];
export function ventanasConLuz(hora: number) {
  const i = Math.max(
      1,
      VELA.findIndex(([h]) => h >= hora),
    ),
    [h0, v0] = VELA[i - 1],
    [h1, v1] = VELA[i];
  return v0 + ((v1 - v0) * (hora - h0)) / (h1 - h0);
}

/** Escribe en `a` el cielo y la luz de un instante y un lugar. */
export function actualizarAmbiente(a: Ambiente, t: number, lat: number, lon: number) {
  const { elevacion, acimut } = posicionSol(t, lat, lon),
    grados = elevacion / RAD;
  let i = 0;
  while (i < TRAMOS.length - 2 && grados > TRAMOS[i + 1].grados) i++;
  const p = TRAMOS[i],
    q = TRAMOS[i + 1];
  const f = Math.min(1, Math.max(0, (grados - p.grados) / (q.grados - p.grados)));
  COLORES.forEach((k, j) => a[k].copy(p.colores[j]).lerp(q.colores[j], f));
  for (const k of CIFRAS) a[k] = p.cifras[k] + (q.cifras[k] - p.cifras[k]) * f;
  a.nubes = coberturaDia(t);
  a.densidadNiebla = 0;
  a.lluvia = 0;
  a.nieve = 0;
  a.viento = 0;
  a.astros = 1;
  a.dentro.value.set(ventanasConLuz(horaLocal(t)), a.noche);
  direccion(a.haciaSol, elevacion, acimut);
  const luna = posicionLuna(t, lat, lon),
    alta = luna.elevacion / RAD;
  direccion(a.haciaLuna, luna.elevacion, luna.acimut);
  a.fraccionLuna = luna.fraccion;
  // De noche alumbra según su fase y su altura; sin luna queda lo justo para pasear.
  const oscuro = entre01((-grados - 3) / 6),
    claro = luna.fraccion * entre01(alta / 12);
  a.intensidad *= 1 - oscuro * (0.4 - 0.65 * claro);
  a.ambiente *= 1 - oscuro * (0.12 - 0.17 * claro);
  // De día también se ve, más tenue.
  a.luna = entre01((alta + 1) / 6) * (0.45 + 0.55 * entre01((-grados - 2) / 6));
  // El relevo ocurre cuando la luz directa es más floja. El mínimo evita sombras interminables.
  if (grados > -3) a.haciaLuz.copy(a.haciaSol).setY(Math.max(0.1, a.haciaSol.y)).normalize();
  else if (alta > 0) {
    // Recién salida entra poco a poco, para que las sombras no den un salto.
    a.haciaLuz
      .copy(a.haciaLuna)
      .setY(Math.max(0.1, a.haciaLuna.y))
      .normalize()
      .lerp(SIN_LUNA, 1 - entre01(alta / 4))
      .normalize();
  } else a.haciaLuz.copy(SIN_LUNA);
  return a;
}

/** Hacia un astro en los ejes del mundo (x al este, y arriba, z al sur). */
function direccion(v: Vector3, elevacion: number, acimut: number) {
  v.set(Math.cos(elevacion) * Math.sin(acimut), Math.sin(elevacion), -Math.cos(elevacion) * Math.cos(acimut));
}

/** Color del cielo a lo largo del día de `t`, de medianoche a medianoche, como paradas de un degradado CSS.
 *  Azul de día y del color del horizonte mientras el sol está bajo. */
export function cieloDelDia(t: number, lat: number, lon: number, tramos = 48) {
  const a = crearAmbiente();
  return Array.from({ length: tramos + 1 }, (_, i) => {
    actualizarAmbiente(a, instante(t, (i * 24) / tramos), lat, lon);
    return `#${a.cenit
      .clone()
      .lerp(a.horizonte, Math.min(1, a.resplandor.r * 2))
      .multiplyScalar(1 - 0.75 * a.noche)
      .getHexString()}`;
  });
}
