import { Color } from 'three';
import { alturaSuelo, azar, pares, type Datos, type Edificio, type Fachada } from '../datos.ts';
import type { ModeloMunicipal } from '../modelos/contrato';
import { Malla } from './malla.ts';
import {
  abrirSala,
  cortePaso,
  interior,
  pasosDeSalas,
  puertasEntre,
  type AbrirSala,
  type CortePaso,
  type Sala,
} from './interiores.ts';
import { segmentosDeArista, type Segmento } from './colision.ts';
import { Pared } from './pared.ts';
import { fachada, type ContextoFachada } from './fachadas.ts';
import { centro, esNave, fichas, medianeras } from './vecindad.ts';
import {
  SILLAR_CLARO,
  cornisa,
  dibujarCubierta,
  ensanchar,
  formaCubierta,
  ponerChimenea,
  tejado,
} from './cubiertas.ts';
import { pintorParamentos, type Hueco } from './paramentos.ts';
import { geometriaPropia, incorporarElementos } from './estrategia-edificio.ts';

const PLANTA = 2.9,
  BAJA = 3.3;
const VUELO = 0.45;

export type { Segmento } from './colision.ts';
type P2 = [number, number];

export function alero(e: Edificio): number {
  const n = e.plantas ?? 1;
  if (n <= 0) return 2.6;
  return BAJA + (n - 1) * PLANTA;
}

function area(r: P2[]) {
  let s = 0;
  for (let k = 0, l = r.length - 1; k < r.length; l = k++) s += r[l][0] * r[k][1] - r[k][0] * r[l][1];
  return s / 2;
}

export const TROZO = 64;
export type Detalle = { x: number; z: number; malla: Malla };

export function mallaEdificios(escena: Datos, modelo?: ModeloMunicipal) {
  // Cada montaje registra los suelos sobre su propia identidad de escena.
  const datos = { ...escena };
  const eds = datos.edificios;
  const suelo = (x: number, z: number) => alturaSuelo(datos, x, z);
  const salas: Sala[] = [];
  const m = new Malla();
  const segmentos: Segmento[] = [];
  const plantasExtra: number[][] = [];
  const esMedianera = medianeras(eds);
  const fs = fichas(eds);
  const trozos = new Map<string, Detalle>();
  const detalle = (x: number, z: number) => {
    const i = Math.floor(x / TROZO),
      j = Math.floor(z / TROZO),
      k = i + ',' + j;
    if (!trozos.has(k)) trozos.set(k, { x: (i + 0.5) * TROZO, z: (j + 0.5) * TROZO, malla: new Malla() });
    return trozos.get(k)!.malla;
  };
  const cTeja = new Color();
  const pasos = [...pasosDeSalas(eds, suelo, area, BAJA), ...puertasEntre(suelo)];
  const paso: CortePaso = (p, q) => cortePaso(p, q, pasos);
  const abrir: AbrirSala = (sala, y0, puerta) => abrirSala(datos, segmentos, salas, paso, suelo, sala, y0, puerta);
  eds.forEach((e, idx) => {
    const ext = pares(e.p);
    if (ext.length < 3) return;
    const huecos = (e.huecos ?? []).map(pares).filter((h) => h.length >= 3);
    if (area(ext) < 0) ext.reverse();
    for (const h of huecos) if (area(h) > 0) h.reverse();

    const t = azar(e.id);
    if (geometriaPropia(m, datos, modelo, e, t, segmentos, plantasExtra)) return;

    const rasgos = e.rasgos;
    const f: Fachada = rasgos
      ? {
          m: rasgos.mamposteria ? 'm' : 'r',
          c: rasgos.fachada ?? '#c0b3a3',
          k: '#7b6d5f',
        }
      : fs[idx];
    const rnd = (k: string) => azar(e.id + k);
    const nave = esNave(e);
    const ruina = e.estado === 'ruina' || f.e === 'ruina';
    const [cx, cz] = centro(ext);
    const dm = detalle(cx, cz);
    const ale = rasgos?.alero ?? e.h1 + alero(e);
    const al = rasgos
      ? ''
      : (f.al ??
        (f.m === 'b' || nave
          ? ''
          : rnd('al') < (f.m === 'r' ? 0.45 : 0.25)
            ? 'ladrillo'
            : rnd('al') > 0.65
              ? 'madera'
              : ''));
    const vuelo = nave ? 0.25 : al === 'madera' ? 0.62 : al === 'ladrillo' ? 0.32 : VUELO;
    const forma = formaCubierta(ext, nave, ale, rasgos?.cuatroAguas);
    const { k, sube } = forma;

    if (rasgos?.cubierta) cTeja.set(rasgos.cubierta);
    else tejado(e.color, t, nave, cTeja);
    const paramento = pintorParamentos(m, e, f, t, rnd, ruina, BAJA, suelo, forma);

    let principal = -1;
    if (f.frente) {
      const [fx0, fz0, fx1, fz1] = f.frente;
      principal = ext.findIndex((p, a) => {
        const q = ext[(a + 1) % ext.length];
        return (
          (Math.hypot(p[0] - fx0, p[1] - fz0) < 0.3 && Math.hypot(q[0] - fx1, q[1] - fz1) < 0.3) ||
          (Math.hypot(p[0] - fx1, p[1] - fz1) < 0.3 && Math.hypot(q[0] - fx0, q[1] - fz0) < 0.3)
        );
      });
    }
    if (principal < 0) {
      let lm = 0;
      ext.forEach((p, a) => {
        const q = ext[(a + 1) % ext.length],
          l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (l > lm && !esMedianera(idx, p, q)) {
          lm = l;
          principal = a;
        }
      });
    }

    const ctx: ContextoFachada = {
      baja: BAJA,
      planta: PLANTA,
      e,
      f,
      ale,
      vuelo,
      rnd,
      suelo,
      carp: new Color(f.k),
      puerta: new Color(f.k),
      piedra: f.m === 's' || f.m === 'm' || (f.m === 'x' && f.pb !== 2),
      alfeizar: '',
      hueco: null,
      // Muchas casas de pueblo están vacías buena parte del año.
      habitada: !nave && !ruina && /^residen/.test(e.uso ?? '') && rnd('habitada') < 0.6,
    };
    let abierta: { a: number; s0: number; s1: number; y: number; y0?: number } | null = null;
    ctx.alfeizar = ctx.piedra || f.rc === 'piedra' ? SILLAR_CLARO : '#e6e0d4';

    for (const anillo of [ext, ...huecos]) {
      for (let a = 0; a < anillo.length; a++) {
        const p = anillo[a],
          q = anillo[(a + 1) % anillo.length];
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (L < 1e-3) {
          segmentos.push([p[0], p[1], q[0], q[1]]);
          continue;
        }
        const ux = (q[0] - p[0]) / L,
          uz = (q[1] - p[1]) / L;
        const medianera = anillo === ext && esMedianera(idx, p, q);
        ctx.hueco = null;
        const conFachada = anillo === ext && !ruina && !medianera;
        const P = new Pared(p[0], p[1], ux, uz, L);
        if (conFachada && !rasgos) fachada(dm, P, ctx, a === principal, nave, `${a}`);
        const hq = (ctx.hueco ?? (anillo === ext ? paso(p, q) : null)) as Hueco | null;
        if (hq && ctx.hueco) abierta = { a, ...hq };
        segmentosDeArista(segmentos, p, q, ux, uz, hq);
        paramento(anillo, a, anillo === ext, ux, uz, L, hq, medianera);
        if (!conFachada) continue;
        if (Math.abs(ux * k.tx + uz * k.tz) < 0.4 && al && L > 1.5)
          cornisa(dm, P, ale, al, vuelo, sube / k.semi, rnd('c' + a));
      }
    }

    if (abierta) interior(m, ext, abierta, e, suelo, abrir, paso, { baja: BAJA, alero, ensanchar });

    if (!rasgos && !nave && !ruina && (f.ch || rnd('ch') < 0.5) && (e.plantas ?? 0) >= 1) {
      ponerChimenea(dm, forma, cx, cz, e.p, rnd);
    }

    dibujarCubierta(m, ext, huecos, forma, vuelo, nave, rnd, cTeja);
  });
  incorporarElementos(m, datos, modelo, segmentos, plantasExtra);
  return { malla: m, segmentos, plantasExtra, detalles: [...trozos.values()], salas, suelo };
}
