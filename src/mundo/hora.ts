import { Color, Vector3 } from 'three';

// Posición del sol y paletas por elevación adaptadas de la versión 2 de Pueblo 3D, © 2026 noentiendox
// (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0).

const RAD = Math.PI / 180;

/** Elevación y acimut del sol, en radianes y desde el norte, con un error de décimas de grado. */
export function posicionSol(t: number, lat: number, lon: number) {
  const d = t / 86400000 - 10957.5; // días desde J2000
  const g = (357.529 + 0.98560028 * d) * RAD;
  const l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const oblicuidad = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.sin(l) * Math.cos(oblicuidad), Math.cos(l));
  const dec = Math.asin(Math.sin(oblicuidad) * Math.sin(l));
  const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
  const h = (gmst * 15 + lon) * RAD - ra, la = lat * RAD;
  return {
    elevacion: Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(h)),
    acimut: Math.atan2(-Math.sin(h), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(h)),
  };
}

const RELOJ = new Intl.DateTimeFormat('es-ES', {
  timeZone: 'Europe/Madrid', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23',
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
export const instante = (t: number, hora: number | null) => hora === null ? t : t + (hora - horaLocal(t)) * 3600000;

type Paleta = {
  cenit: string; medio: string; horizonte: string; niebla: string; resplandor: string;
  luz: string; intensidad: number;
  cielo: string; suelo: string; ambiente: number;
  noche: number;
};

/**
 * Por elevación del sol en grados. La última es el aspecto fijo que tenía el visor.
 * `niebla` va aparte de `horizonte` porque recibe el mapeo de tono de la escena y el cielo no.
 */
const PALETAS: [number, Paleta][] = [
  [-14, { cenit: '#33476f', medio: '#465a84', horizonte: '#5a6b90', niebla: '#1a2547', resplandor: '#000000', luz: '#9fb4e0', intensidad: 0.5, cielo: '#7f97c8', suelo: '#3c3d4c', ambiente: 1.15, noche: 1 }],
  [-7, { cenit: '#3c5285', medio: '#5c6a96', horizonte: '#7d7c9c', niebla: '#343355', resplandor: '#3a2434', luz: '#9fb4e0', intensidad: 0.3, cielo: '#8798c8', suelo: '#454250', ambiente: 1.25, noche: 0.7 }],
  [-3, { cenit: '#4a64a0', medio: '#8186ae', horizonte: '#cf9a8c', niebla: '#9a5a4c', resplandor: '#b0563e', luz: '#c89a90', intensidad: 0.12, cielo: '#a3a8cc', suelo: '#5e4d48', ambiente: 1.4, noche: 0.25 }],
  [1, { cenit: '#5474b4', medio: '#a3a3bc', horizonte: '#ecae82', niebla: '#d99a74', resplandor: '#d8703a', luz: '#ff9f5e', intensidad: 0.9, cielo: '#bcbfd4', suelo: '#7c6150', ambiente: 1.4, noche: 0 }],
  [7, { cenit: '#5a80c4', medio: '#adb6cc', horizonte: '#ecc39c', niebla: '#e2b894', resplandor: '#a8683a', luz: '#ffcb94', intensidad: 1.8, cielo: '#cfd8e8', suelo: '#8e745a', ambiente: 1.25, noche: 0 }],
  [20, { cenit: '#5f8fcf', medio: '#a9c3df', horizonte: '#e6d8c0', niebla: '#e6d8c0', resplandor: '#000000', luz: '#fff0d6', intensidad: 2.4, cielo: '#dfe9f7', suelo: '#9c8466', ambiente: 1.05, noche: 0 }],
];

const COLORES = ['cenit', 'medio', 'horizonte', 'niebla', 'resplandor', 'luz', 'cielo', 'suelo'] as const;
const CIFRAS = ['intensidad', 'ambiente', 'noche'] as const;
const TRAMOS = PALETAS.map(([grados, p]) => ({
  grados, cifras: p, colores: COLORES.map((k) => new Color(p[k])),
}));

export type Ambiente = Record<(typeof COLORES)[number], Color> & Record<(typeof CIFRAS)[number], number> & {
  /** Hacia el sol, con x al este, y arriba y z al sur. */
  haciaSol: Vector3;
  /** Hacia la luz directa: el sol o, de noche, una claridad cenital que deja ver el pueblo. */
  haciaLuz: Vector3;
};

export const crearAmbiente = (): Ambiente => ({
  cenit: new Color(), medio: new Color(), horizonte: new Color(), niebla: new Color(), resplandor: new Color(),
  luz: new Color(), cielo: new Color(), suelo: new Color(),
  intensidad: 0, ambiente: 0, noche: 0, haciaSol: new Vector3(), haciaLuz: new Vector3(),
});

/** Escribe en `a` el cielo y la luz de un instante y un lugar. */
export function actualizarAmbiente(a: Ambiente, t: number, lat: number, lon: number) {
  const { elevacion, acimut } = posicionSol(t, lat, lon), grados = elevacion / RAD;
  let i = 0;
  while (i < TRAMOS.length - 2 && grados > TRAMOS[i + 1].grados) i++;
  const p = TRAMOS[i], q = TRAMOS[i + 1];
  const f = Math.min(1, Math.max(0, (grados - p.grados) / (q.grados - p.grados)));
  COLORES.forEach((k, j) => a[k].copy(p.colores[j]).lerp(q.colores[j], f));
  for (const k of CIFRAS) a[k] = p.cifras[k] + (q.cifras[k] - p.cifras[k]) * f;
  a.haciaSol.set(Math.cos(elevacion) * Math.sin(acimut), Math.sin(elevacion), -Math.cos(elevacion) * Math.cos(acimut));
  // El relevo ocurre cuando la luz directa es más floja. El mínimo evita sombras interminables.
  if (grados > -3) a.haciaLuz.copy(a.haciaSol).setY(Math.max(0.1, a.haciaSol.y)).normalize();
  else a.haciaLuz.set(-0.4, 1, 0.3).normalize();
  return a;
}
