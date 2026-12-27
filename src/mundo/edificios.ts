import { Color, ShapeUtils, Vector2 } from 'three';
import { alturaSuelo, azar, dentro, pares, type Datos, type Edificio, type Fachada } from '../datos.ts';
import { integrarModelo, segmentosDePlanta } from '../modelos/geometria.ts';
import type { ModeloMunicipal } from '../modelos/contrato';
import { Malla, matiz, type V3 } from './malla.ts';
import { abrirSala, cortePaso, interior, pasosDeSalas, puertasEntre, type AbrirSala, type CortePaso, type Sala } from './interiores.ts';
import type { Segmento } from './colision.ts';
import { Pared } from './pared.ts';

const PLANTA = 2.9, BAJA = 3.3;
const VUELO = 0.45, CANTO = 0.18;
const TEJA = '#a8664c';

const hsl = { h: 0, s: 0, l: 0 };
function tejado(foto: string | null, t: number, nave: boolean, out: Color) {
  out.set(foto ?? TEJA);
  out.getHSL(hsl);
  if (nave && hsl.s < 0.1) return matiz(foto!, t, 0.05, out);
  const deg = hsl.h * 360, lejos = deg > 70 && deg < 330;
  const h = foto && !lejos ? hsl.h + ((18 / 360 - (deg >= 330 ? hsl.h - 1 : hsl.h)) * 0.7) : 18 / 360;
  out.setHSL(h + (t - 0.5) * 0.02, 0.36 + t * 0.12, Math.min(0.5, Math.max(0.3, hsl.l * 0.72)));
  return out;
}

export type { Segmento } from './colision.ts';
type P2 = [number, number];

function alero(e: Edificio): number {
  const n = e.plantas ?? 1;
  if (n <= 0) return 2.6;
  return BAJA + (n - 1) * PLANTA;
}

function area(r: P2[]) {
  let s = 0;
  for (let k = 0, l = r.length - 1; k < r.length; l = k++) s += r[l][0] * r[k][1] - r[k][0] * r[l][1];
  return s / 2;
}

function cumbrera(ext: P2[]) {
  let mejor = { area: Infinity, ux: 1, uz: 0, v0: 0, v1: 0, u0: 0, u1: 0 };
  for (let k = 0; k < ext.length; k++) {
    const [ax, az] = ext[k], [bx, bz] = ext[(k + 1) % ext.length];
    const l = Math.hypot(bx - ax, bz - az);
    if (l < 0.5) continue;
    const ux = (bx - ax) / l, uz = (bz - az) / l;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of ext) {
      const u = x * ux + z * uz, v = -x * uz + z * ux;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const a = (u1 - u0) * (v1 - v0);
    if (a < mejor.area) mejor = { area: a, ux, uz, u0, u1, v0, v1 };
  }
  let tx = -mejor.uz, tz = mejor.ux, t0 = mejor.v0, t1 = mejor.v1;
  if (mejor.u1 - mejor.u0 < mejor.v1 - mejor.v0) { tx = mejor.ux; tz = mejor.uz; t0 = mejor.u0; t1 = mejor.u1; }
  const paralelo = tx === mejor.ux && tz === mejor.uz
    ? [-mejor.v1, -mejor.v0] : [mejor.u0, mejor.u1];
  return { tx, tz, centro: (t0 + t1) / 2, semi: Math.max(0.5, (t1 - t0) / 2), paralelo };
}

function medianeras(eds: Edificio[]) {
  const celdas = new Map<string, { b: number; s: Segmento }[]>();
  const todos: { b: number; s: Segmento }[] = [];
  eds.forEach((e, b) => {
    const r = pares(e.p);
    r.forEach((p, k) => {
      const q = r[(k + 1) % r.length];
      const it = { b, s: [p[0], p[1], q[0], q[1]] as Segmento };
      todos.push(it);
      const i0 = Math.floor(Math.min(p[0], q[0]) / 4), i1 = Math.floor(Math.max(p[0], q[0]) / 4);
      const j0 = Math.floor(Math.min(p[1], q[1]) / 4), j1 = Math.floor(Math.max(p[1], q[1]) / 4);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const kk = i + ',' + j;
        (celdas.get(kk) ?? celdas.set(kk, []).get(kk)!).push(it);
      }
    });
  });
  return (b: number, p: P2, q: P2) => {
    const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2;
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l;
    for (const o of celdas.get(Math.floor(mx / 4) + ',' + Math.floor(mz / 4)) ?? []) {
      if (o.b === b) continue;
      const [ax, az, bx, bz] = o.s;
      const ol = Math.hypot(bx - ax, bz - az) || 1, ox = (bx - ax) / ol, oz = (bz - az) / ol;
      if (Math.abs(ux * oz - uz * ox) > 0.18) continue;
      const t = Math.max(0, Math.min(1, ((mx - ax) * ox + (mz - az) * oz) / ol));
      if (Math.hypot(mx - ax - ox * ol * t, mz - az - oz * ol * t) < 0.45) return true;
    }
    return false;
  };
}

const SILLAR = '#bfa172', SILLAR_CLARO = '#cdb791', FORJA = '#27231f', CRISTAL = '#2a2724';
const MADERA = '#5a3d2b', LADRILLO = '#a85b3f', LOSA = '#bdb3a2', ENCALADO = '#f1ede6';
export const TROZO = 64;
export type Detalle = { x: number; z: number; malla: Malla };

const esNave = (e: Edificio) => e.uso === 'industrial' || e.uso === 'agricola';
const centro = (r: P2[]) => r.reduce((a, p) => [a[0] + p[0] / r.length, a[1] + p[1] / r.length], [0, 0]);

function fichas(eds: Edificio[]): Fachada[] {
  const cs = eds.map((e) => centro(pares(e.p)));
  const con = eds.map((e, i) => (e.fachada ? i : -1)).filter((i) => i >= 0);
  return eds.map((e, i) => {
    if (e.fachada) return e.fachada;
    let mejor = -1, md = Infinity;
    for (const j of con) {
      if (esNave(eds[j]) !== esNave(e)) continue;
      const d = Math.hypot(cs[j][0] - cs[i][0], cs[j][1] - cs[i][1]);
      if (d < md) { md = d; mejor = j; }
    }
    if (mejor < 0) return esNave(e) ? { m: 'b', c: '#e4e0d6', k: '#9aa0a6' } : { m: 'r', c: '#efe4cc', k: '#6e4a32' };
    const f: Fachada = { ...eds[mejor].fachada! };
    delete f.frente; delete f.h; delete f.b; delete f.arco; delete f.mi; delete f.bc; delete f.te; delete f.e;
    return f;
  });
}

const TIPO: Record<string, number> = { s: 1, m: 2, r: 3, l: 4, b: 5, x: 3 };

type Ctx = {
  e: Edificio; f: Fachada; ale: number; vuelo: number; rnd: (k: string) => number;
  suelo: (x: number, z: number) => number; carp: Color; puerta: Color; piedra: boolean; alfeizar: string;
  hueco: { s0: number; s1: number; y: number; y0?: number } | null;
};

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
    const i = Math.floor(x / TROZO), j = Math.floor(z / TROZO), k = i + ',' + j;
    if (!trozos.has(k)) trozos.set(k, { x: (i + 0.5) * TROZO, z: (j + 0.5) * TROZO, malla: new Malla() });
    return trozos.get(k)!.malla;
  };
  const cTeja = new Color(), cFach = new Color(), cZoc = new Color(), cCanto = new Color(), cPied = new Color();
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
    const dibujar = modelo?.edificios && Object.hasOwn(modelo.edificios, e.id) ? modelo.edificios[e.id] : undefined;
    const personalizado = datos && dibujar && integrarModelo(m, e.id, pieza => dibujar(pieza, datos, e));
    const lidar = datos?.partesLidar?.get(e.id);
    if (lidar || personalizado) {
      segmentos.push(...segmentosDePlanta(e.p));
      for (const hueco of e.huecos ?? []) segmentos.push(...segmentosDePlanta(hueco));
      if (personalizado) {
        segmentos.push(...personalizado.segmentos);
        plantasExtra.push(...personalizado.plantas);
        return;
      }
      if (lidar) {
        tejado(e.color, t, false, cTeja);
        matiz(e.color ?? '#b6afa2', t, 0.03, cFach);
        for (const [tris, color] of [[lidar.cubierta, cTeja], [lidar.muros, cFach]] as const) {
          for (let i = 0; i < tris.length; i += 3) m.tri(tris[i], tris[i + 1], tris[i + 2], color);
        }
      }
      return;
    }

    const rasgos = e.rasgos;
    const f: Fachada = rasgos ? {
      m: rasgos.mamposteria ? 'm' : 'r', c: rasgos.fachada ?? '#c0b3a3', k: '#7b6d5f',
    } : fs[idx];
    const rnd = (k: string) => azar(e.id + k);
    const nave = esNave(e);
    const ruina = e.estado === 'ruina' || f.e === 'ruina';
    const [cx, cz] = centro(ext);
    const dm = detalle(cx, cz);
    const base = e.h0 - 1.5;
    const ale = rasgos?.alero ?? e.h1 + alero(e);
    const al = rasgos ? '' : f.al ?? (f.m === 'b' || nave ? '' : rnd('al') < (f.m === 'r' ? 0.45 : 0.25) ? 'ladrillo' : rnd('al') > 0.65 ? 'madera' : '');
    const vuelo = nave ? 0.25 : al === 'madera' ? 0.62 : al === 'ladrillo' ? 0.32 : VUELO;
    const k = cumbrera(ext);
    const pendienteTejado = nave ? 0.2 : 0.32;
    const sube = Math.min(k.semi * pendienteTejado, nave ? 2.5 : 3.2);
    const dist = (x: number, z: number) => x * k.tx + z * k.tz - k.centro;
    const planos = [
      (x: number, z: number) => 1 - dist(x,z) / k.semi,
      (x: number, z: number) => 1 + dist(x,z) / k.semi,
    ];
    if (rasgos?.cuatroAguas) {
      const along = (x: number, z: number) => x * k.tz - z * k.tx;
      const largo = k.paralelo[1] - k.paralelo[0];
      const faldon = Math.max(.5, Math.min(k.semi, largo / 2));
      planos.push((x,z) => (along(x,z) - k.paralelo[0]) / faldon,
        (x,z) => (k.paralelo[1] - along(x,z)) / faldon);
    }
    const alto = (x: number, z: number) => ale + sube * (rasgos?.cuatroAguas
      ? Math.min(...planos.map(f => f(x,z))) : 1 - Math.abs(dist(x, z)) / k.semi);
    const dividirArista = (p: P2, q: P2): P2[][] => {
      if (!rasgos?.cuatroAguas) {
        const a = dist(...p), b = dist(...q);
        if (a*b >= 0) return [[p,q]];
        const t = a/(a-b), c: P2 = [p[0] + (q[0]-p[0])*t,p[1] + (q[1]-p[1])*t];
        return [[p,c],[c,q]];
      }
      const cortes = [0,1];
      planos.forEach((f,i) => {
        for (const g of planos.slice(i+1)) {
          const a = f(...p)-g(...p), b = f(...q)-g(...q);
          if (a*b<0) cortes.push(a/(a-b));
        }
      });
      const pts = [...new Set(cortes)].sort((a,b)=>a-b)
        .map((t): P2 => [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);
      return pts.slice(1).map((q,i) => [pts[i],q]);
    };

    if (rasgos?.cubierta) cTeja.set(rasgos.cubierta);
    else tejado(e.color, t, nave, cTeja);
    matiz(f.c, rnd('f'), 0.03, cFach);
    if (ruina) cFach.lerp(new Color('#7a6a56'), 0.35);
    else if (f.e === 'mal') cFach.multiplyScalar(0.9);
    matiz(SILLAR, t, 0.06, cPied);
    const hz = f.z ? (f.zc === 'piedra' ? 1.2 : 0.8 + rnd('z') * 0.35) : 0;
    if (f.z) { if (f.zc === 'piedra') cZoc.copy(cPied); else matiz(f.zc ?? '#b0553c', t, 0.04, cZoc); }
    const tipo = TIPO[f.m] ?? 3;
    const yPiso = e.h1 + BAJA - 0.1;
    const tipoPiedra = f.pb === 2 ? 2 : 1;
    const esquinas = !ruina && (f.q === 1 || f.m === 'm' || (!e.fachada && f.m === 'r' && rnd('q') < 0.12));
    const esq = (r: P2[], a: number) => {
      const o = r[(a + r.length - 1) % r.length], p = r[a], q = r[(a + 1) % r.length];
      const u1 = Math.atan2(p[1] - o[1], p[0] - o[0]), u2 = Math.atan2(q[1] - p[1], q[0] - p[0]);
      return Math.abs(Math.sin(u2 - u1)) > 0.42 || Math.cos(u2 - u1) < 0;
    };

    let principal = -1;
    if (f.frente) {
      const [fx0, fz0, fx1, fz1] = f.frente;
      principal = ext.findIndex((p, a) => {
        const q = ext[(a + 1) % ext.length];
        return (Math.hypot(p[0] - fx0, p[1] - fz0) < 0.3 && Math.hypot(q[0] - fx1, q[1] - fz1) < 0.3)
          || (Math.hypot(p[0] - fx1, p[1] - fz1) < 0.3 && Math.hypot(q[0] - fx0, q[1] - fz0) < 0.3);
      });
    }
    if (principal < 0) {
      let lm = 0;
      ext.forEach((p, a) => {
        const q = ext[(a + 1) % ext.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (l > lm && !esMedianera(idx, p, q)) { lm = l; principal = a; }
      });
    }

    const ctx: Ctx = {
      e, f, ale, vuelo, rnd, suelo, carp: new Color(f.k), puerta: new Color(f.k),
      piedra: f.m === 's' || f.m === 'm' || (f.m === 'x' && f.pb !== 2), alfeizar: '', hueco: null,
    };
    let abierta: { a: number; s0: number; s1: number; y: number; y0?: number } | null = null;
    ctx.alfeizar = ctx.piedra || f.rc === 'piedra' ? SILLAR_CLARO : '#e6e0d4';

    for (const anillo of [ext, ...huecos]) {
      for (let a = 0; a < anillo.length; a++) {
        const p = anillo[a], q = anillo[(a + 1) % anillo.length];
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (L < 1e-3) { segmentos.push([p[0], p[1], q[0], q[1]]); continue; }
        const ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L;
        const medianera = anillo === ext && esMedianera(idx, p, q);
        ctx.hueco = null;
        const conFachada = anillo === ext && !ruina && !medianera;
        const P = new Pared(p[0], p[1], ux, uz, L);
        if (conFachada && !rasgos) fachada(dm, P, ctx, a === principal, nave, `${a}`);
        const hq = (ctx.hueco ?? (anillo === ext ? paso(p, q) : null)) as { s0: number; s1: number; y: number; y0?: number } | null;
        if (hq) {
          if (ctx.hueco) abierta = { a, ...hq };
          segmentos.push([p[0], p[1], p[0] + ux * hq.s0, p[1] + uz * hq.s0], [p[0] + ux * hq.s1, p[1] + uz * hq.s1, q[0], q[1]]);
        } else segmentos.push([p[0], p[1], q[0], q[1]]);
        let trozos = dividirArista(p,q);
        const enHueco = (u: P2, w: P2) => !!hq && ((u[0] + w[0]) / 2 - p[0]) * ux + ((u[1] + w[1]) / 2 - p[1]) * uz > hq.s0
          && ((u[0] + w[0]) / 2 - p[0]) * ux + ((u[1] + w[1]) / 2 - p[1]) * uz < hq.s1;
        if (hq) {
          const corte = (t: P2[][], sc: number) => t.flatMap(([u, w]) => {
            const su = (u[0] - p[0]) * ux + (u[1] - p[1]) * uz, sw = (w[0] - p[0]) * ux + (w[1] - p[1]) * uz;
            if ((sc - su) * (sc - sw) >= 0) return [[u, w]];
            const c: P2 = [p[0] + ux * sc, p[1] + uz * sc];
            return [[u, c], [c, w]];
          });
          trozos = corte(corte(trozos, hq.s0), hq.s1);
        }
        const fuera: V3 = [uz, 0, -ux];
        const qq = anillo === ext && esquinas ? (esq(anillo, a) ? 10 : 0) + (esq(anillo, (a + 1) % anillo.length) ? 20 : 0) : 0;
        const banda = (u: P2, w: P2, yu0: number, yw0: number, yu1: number, yw1: number, c: Color, tp: number) => {
          if (yu1 <= yu0 + 1e-3 && yw1 <= yw0 + 1e-3) return;
          m.marco = tp ? { ox: p[0], oz: p[1], ux, uz, tipo: tp, L } : null;
          m.quad([u[0], yu0, u[1]], [w[0], yw0, w[1]], [w[0], Math.max(yw0, yw1), w[1]], [u[0], Math.max(yu0, yu1), u[1]], c, fuera);
        };
        const gz = (x: number, z: number) => suelo(x + uz * 0.6, z - ux * 0.6);
        for (const [u, w] of trozos) {
          const au = alto(u[0], u[1]), aw = alto(w[0], w[1]);
          let lu = base, lw = base;
          if (hq && enHueco(u, w)) {
            if (hq.y0 !== undefined && hq.y0 > base + 0.05) banda(u, w, base, base, hq.y0, hq.y0, cFach, tipo === 1 || tipo === 4 || tipo === 5 ? tipo : tipo);
            banda(u, w, hq.y, hq.y, au, aw, cFach, tipo === 1 || tipo === 4 || tipo === 5 ? tipo : tipo);
            continue;
          }
          if (hz && !medianera) {
            const zu = Math.min(gz(u[0], u[1]) + hz, au - 0.3), zw = Math.min(gz(w[0], w[1]) + hz, aw - 0.3);
            banda(u, w, lu, lw, zu, zw, cZoc, f.zc === 'piedra' ? 1 : 0);
            lu = zu; lw = zw;
          }
          if (f.m === 'x') {
            const pu = Math.min(Math.max(yPiso, lu), au), pw = Math.min(Math.max(yPiso, lw), aw);
            if (f.pb === 2) {
              banda(u, w, lu, lw, pu, pw, cFach, (f.pj ? 6 : 3) + qq);
              banda(u, w, pu, pw, au, aw, cPied, tipoPiedra);
            } else {
              banda(u, w, lu, lw, pu, pw, cPied, tipoPiedra);
              banda(u, w, pu, pw, au, aw, cFach, 3 + qq);
            }
          } else banda(u, w, lu, lw, au, aw, cFach, tipo === 1 || tipo === 4 || tipo === 5 ? tipo : tipo + qq);
        }
        m.marco = null;
        if (!conFachada) continue;
        if (Math.abs(ux * k.tx + uz * k.tz) < 0.4 && al && L > 1.5) cornisa(dm, P, ale, al, vuelo, sube / k.semi, rnd('c' + a));
      }
    }

    if (abierta) interior(m, ext, abierta, e, suelo, abrir, paso, { baja: BAJA, alero, ensanchar });

    if (!rasgos && !nave && !ruina && (f.ch || rnd('ch') < 0.5) && (e.plantas ?? 0) >= 1) {
      const rx = -k.tz, rz = k.tx, sh = (rnd('chs') - 0.5) * 3;
      const px = cx - k.tx * dist(cx, cz) + rx * sh, pz = cz - k.tz * dist(cx, cz) + rz * sh;
      if (dentro(px, pz, e.p)) chimenea(dm, px + k.tx * 0.6, pz + k.tz * 0.6, alto(px + k.tx * 0.6, pz + k.tz * 0.6), rnd('chc') < 0.6 ? ENCALADO : SILLAR_CLARO);
    }

    const ancho = ensanchar(ext, vuelo);
    const contorno = ancho.map(([x, z]) => new Vector2(x, z));
    const agujeros = huecos.map((h) => h.map(([x, z]) => new Vector2(x, z)));
    const todos = [...contorno, ...agujeros.flat()];
    for (const [i0, i1, i2] of ShapeUtils.triangulateShape(contorno, agujeros)) {
      const tri = [todos[i0], todos[i1], todos[i2]];
      const faldones = rasgos?.cuatroAguas
        ? planos.map(f => planos.reduce((p,g) => f === g ? p : cortar(p,v => g(v.x,v.y) - f(v.x,v.y)), tri))
        : [1, -1].map(lado => cortar(tri, v => lado * dist(v.x,v.y)));
      for (const poli of faldones) {
        for (let n = 1; n + 1 < poli.length; n++) {
          const [a, b, c] = [poli[0], poli[n], poli[n + 1]].map((v): V3 => [v.x, alto(v.x, v.y), v.y]);
          m.tri(a, b, c, cTeja, [0, 1, 0]);
        }
      }
    }
    cCanto.copy(cTeja).multiplyScalar(0.72);
    for (let a = 0; a < ancho.length; a++) {
      const p = ancho[a], q = ancho[(a + 1) % ancho.length];
      const trozos = dividirArista(p,q);
      const fuera: V3 = [q[1] - p[1], 0, -(q[0] - p[0])];
      for (const [u, w] of trozos) {
        const hu = alto(u[0], u[1]), hw = alto(w[0], w[1]);
        m.quad([u[0], hu - CANTO, u[1]], [w[0], hw - CANTO, w[1]], [w[0], hw, w[1]], [u[0], hu, u[1]], cCanto, fuera);
      }
    }
  });
  if (datos && modelo?.elementos) {
    const dibujar = modelo.elementos;
    const extras = integrarModelo(m, 'elementos de escena', pieza => dibujar(pieza, datos));
    if (extras) {
      segmentos.push(...extras.segmentos);
      plantasExtra.push(...extras.plantas);
    }
  }
  return { malla: m, segmentos, plantasExtra, detalles: [...trozos.values()], salas, suelo };
}

function fachada(m: Malla, P: Pared, c: Ctx, principal: boolean, nave: boolean, sem: string) {
  const { e, f, ale, rnd } = c, L = P.L;
  if (L < 2.2) return;
  const g = (s: number) => c.suelo(...(P.en(s, 0, 0.6).filter((_, i) => i !== 1) as [number, number]));
  const r = (k: string) => rnd(sem + k);
  const margen = Math.min(0.8, L * 0.2);
  const n = Math.max(1, Math.floor((L - 2 * margen + 0.4) / 2.8));
  const sx = (i: number) => margen + ((i + 0.5) * (L - 2 * margen)) / n;
  const plantas = Math.max(1, e.plantas ?? 1);
  const piso = (k: number) => e.h1 + BAJA + (k - 1) * PLANTA;

  if (f.pu === 'ciega') return;
  if (principal && f.h) { compuesta(m, P, c, f.h, g); return; }
  for (const o of f.otras ?? []) {
    const [x0, z0, x1, z1] = o.frente, [ex, , ez] = P.en(L, 0, 0);
    const cerca = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz) < 0.3;
    if ((cerca(P.x, P.z, x0, z0) && cerca(ex, ez, x1, z1)) || (cerca(P.x, P.z, x1, z1) && cerca(ex, ez, x0, z0))) {
      compuesta(m, P, c, o.h, g);
      return;
    }
  }

  if (nave || f.m === 'b') {
    if (f.po !== 'no' && (principal || (L > 7 && r('p') < 0.4)) && L > 3) {
      const i = Math.floor(r('i') * n), s = sx(i), w = Math.min(f.m === 'b' ? 3.8 : 2.6, L * 0.45);
      const h = Math.min(f.m === 'b' ? 3.6 : 2.7, ale - g(s) - 0.4);
      if (h > 1.6) porton(m, P, s, g(s), w, h, c.carp, f.po === 'metal' || f.m === 'b');
    }
    for (let i = 0; i < n; i++) {
      if (r('v' + i) < 0.55) continue;
      const s = sx(i) + 1.4, y1 = ale - 0.5;
      if (s < L - 0.6 && y1 - 0.5 > g(s) + 2) ventana(m, P, s, y1 - 0.5, y1, 0.6, c, { persiana: false, alfeizar: false });
    }
    return;
  }

  const puerta = f.pu === 'no' ? -1 : principal ? (n > 2 ? 1 + Math.floor(r('p') * (n - 2)) : Math.floor(r('p') * n)) : r('p') < 0.25 ? Math.floor(r('pp') * n) : -1;
  let porton_ = -1;
  if (principal && f.po && n >= 2) porton_ = (puerta + 1 + Math.floor(r('po') * (n - 1))) % n;
  const orden = [...Array(n).keys()].sort((a, b) => Math.abs(a - (puerta < 0 ? (n - 1) / 2 : puerta)) - Math.abs(b - (puerta < 0 ? (n - 1) / 2 : puerta)));
  const balcones = new Set<string>();
  if (plantas >= 2) {
    let nb = principal ? (f.b ?? (r('nb') < 0.45 ? 1 + Math.floor(r('nb2') * 2) : 0)) : r('nb') < 0.12 ? 1 : 0;
    for (let k = 1; k < plantas && nb > 0; k++) for (const i of orden) { if (nb <= 0) break; balcones.add(k + ',' + i); nb--; }
  }
  const mirador = principal && f.mi && plantas >= 2 ? `${plantas >= 3 ? 2 : 1},${orden[Math.min(1, n - 1)]}` : '';
  const rejas = f.rj ? 0.8 : 0.45;

  for (let i = 0; i < n; i++) {
    const s = sx(i), gs = g(s);
    if (i === puerta) puertaCasa(m, P, s, gs, c, principal && !!f.arco, false);
    else if (i === porton_) porton(m, P, s, gs, Math.min(2.6, (L - 2 * margen) / n - 0.4), Math.min(2.7, ale - gs - 0.5), c.carp, f.po === 'metal');
    else if (r('b' + i) > (principal ? 0.12 : 0.4)) ventana(m, P, s, gs + 1.0, gs + 2.2, 0.8, c, { reja: r('r' + i) < rejas, persiana: true, alfeizar: true });
    const corridos = principal && f.bc ? [...balcones].filter((b) => b.startsWith('1,')).map((b) => sx(+b.split(',')[1])) : [];
    for (let k = 1; k < plantas; k++) {
      const y = piso(k), key = k + ',' + i;
      if (y + 2.1 > ale - 0.2) break;
      if (key === mirador) { mirador_(m, P, s, y, c); continue; }
      if (balcones.has(key)) {
        ventana(m, P, s, y + 0.02, y + 2.1, 0.95, c, { persiana: true, alfeizar: false });
        if (!(k === 1 && corridos.length > 1)) balcon(m, P, s - 0.5, s + 0.5, y);
        continue;
      }
      if (k === plantas - 1 && plantas >= 3 && r('g' + i) < 0.6) {
        ventana(m, P, s, y + 0.9, y + 1.5, 0.6, c, { persiana: r('gp') < 0.4, alfeizar: false });
        continue;
      }
      if (r('w' + k + i) < (principal ? 0.97 : 0.75)) ventana(m, P, s, y + 0.75, y + 2.05, 0.85, c, { persiana: true, alfeizar: true });
    }
    if (i === 0 && corridos.length > 1) balcon(m, P, Math.min(...corridos) - 0.5, Math.max(...corridos) + 0.5, piso(1));
  }
}

function compuesta(m: Malla, P: Pared, c: Ctx, h: string, g: (s: number) => number) {
  const { e, f, ale } = c, L = P.L;
  const filas = h.split('/').map((fila) => fila.trim().split(/\s+/));
  const margen = Math.min(0.6, L * 0.12);
  const yB = e.h1 + BAJA;
  const libre = ale - 0.25 - yB;
  const hp = filas.length > 1 ? Math.min(PLANTA, libre / (filas.length - 1)) : PLANTA;
  const caben = hp >= 1.5 ? filas.length : 1 + Math.max(0, Math.floor(libre / 1.5));
  const hq = filas.length > 1 && caben > 1 ? Math.min(PLANTA, libre / (caben - 1)) : PLANTA, fk = hq / PLANTA;
  const corrido = !!f.bc;
  filas.forEach((fila, k) => {
    const n = fila.length, hueco = (L - 2 * margen) / n;
    const sx = (i: number) => L - margen - (i + 0.5) * hueco;
    if (k >= caben) {
      if (k === filas.length - 1 && fila.every((t) => t === 'v' || t === '_'))
        fila.forEach((t, i) => { const s = sx(i); if (t === 'v' && ale - 0.9 > g(s) + 2.9) ventana(m, P, s, ale - 1.0, ale - 0.45, 0.55, c, { persiana: false, alfeizar: false }); });
      return;
    }
    const balcones: number[] = [];
    fila.forEach((t, i) => {
      const s = sx(i), w = Math.max(0.5, hueco - 0.3);
      if (k === 0) {
        const gs = g(s);
        if (t === 'O') puertaAbierta(m, P, s, gs, Math.min(2.4, hueco - 0.3), Math.min(2.5, ale - gs - 0.5), c);
        else if (t === 'H') porche(m, P, s, gs, Math.min(1.6, hueco - 0.3), Math.min(2.4, ale - gs - 0.5), c);
        else if (t === 'D') puertaEntornada(m, P, s, gs, Math.min(1.05, hueco - 0.3), Math.min(2.2, ale - gs - 0.5), c);
        else if (t === 'P') puertaCasa(m, P, s, gs, c, false, false);
        else if (t === 'A') puertaCasa(m, P, s, gs, c, true, false, Math.min(2.5, hueco - 0.2));
        else if (t === 'G') porton(m, P, s, gs, Math.min(f.gw ?? (f.m === 'b' ? 3.6 : 2.6), w), Math.min(f.gh ?? (f.m === 'b' ? 3.6 : 2.7), ale - gs - 0.5), c.carp, f.po === 'metal' || f.m === 'b');
        else if (t === 'V' || t === 'R' || t === 'B') ventana(m, P, s, gs + 1.0, gs + 2.2, Math.min(0.85, w), c, { reja: t === 'R' || (!!f.rj && hueco < 2), persiana: true, alfeizar: true });
        else if (t === 'v') ventana(m, P, s, gs + 1.7, gs + 2.3, Math.min(0.55, w), c, { persiana: false, alfeizar: false });
        else if (t === 'M') mirador_(m, P, s, gs + 0.6, c);
        return;
      }
      const y = yB + (k - 1) * hq;
      if (t === 'B' && hq >= 2.3) {
        ventana(m, P, s, y + 0.02, y + 2.1 * fk, Math.min(0.95, w), c, { persiana: true, alfeizar: false });
        if (corrido && k === 1) balcones.push(s); else balcon(m, P, s - 0.5, s + 0.5, y);
      } else if (t === 'M' && hq >= 2.3) mirador_(m, P, s, y, c);
      else if (t === 'v') ventana(m, P, s, y + 0.9 * fk, y + 1.5 * fk, Math.min(0.6, w), c, { persiana: false, alfeizar: false });
      else if (t !== '_') ventana(m, P, s, y + 0.75 * fk, y + 2.05 * fk, Math.min(0.85, w), c, { reja: t === 'R', persiana: true, alfeizar: true });
    });
    if (balcones.length === 1) balcon(m, P, balcones[0] - 0.5, balcones[0] + 0.5, yB);
    else if (balcones.length > 1) balcon(m, P, Math.min(...balcones) - 0.5, Math.max(...balcones) + 0.5, yB);
  });
}

type Opciones = { reja?: boolean; persiana?: boolean; alfeizar?: boolean };

function ventana(m: Malla, P: Pared, s: number, y0: number, y1: number, w: number, c: Ctx, o: Opciones) {
  if (y1 > c.ale - 0.25) { const d = y1 - (c.ale - 0.25); y0 -= d; y1 -= d; }
  if (y1 - y0 < 0.4 || s - w / 2 < 0.25 || s + w / 2 > P.L - 0.25) return;
  const a = s - w / 2, b = s + w / 2;
  if (c.f.rc) P.plano(m, a - 0.15, b + 0.15, y0 - 0.15, y1 + 0.15, 0.03, c.f.rc === 'piedra' ? SILLAR_CLARO : c.f.rc);
  else if (c.piedra) P.caja(m, a - 0.18, b + 0.18, y1, y1 + 0.24, 0, 0.035, SILLAR_CLARO);
  P.plano(m, a, b, y0, y1, 0.05, c.carp);
  P.plano(m, a + 0.07, b - 0.07, y0 + 0.07, y1 - 0.07, 0.06, CRISTAL);
  if (o.persiana) {
    const h = (y1 - y0 - 0.1) * (0.2 + c.rnd('ps' + s.toFixed(1) + y0.toFixed(1)) * 0.5);
    P.plano(m, a + 0.03, b - 0.03, y1 - 0.05 - h, y1 - 0.05, 0.07, c.carp);
  }
  if (o.alfeizar) P.caja(m, a - 0.08, b + 0.08, y0 - 0.07, y0, 0, 0.11, c.alfeizar);
  if (o.reja) {
    const d = 0.13;
    for (let x = a + 0.06; x < b - 0.03; x += 0.12) P.plano(m, x - 0.012, x + 0.012, y0 - 0.06, y1 + 0.06, d, FORJA);
    for (const y of [y0 - 0.02, y1 + 0.02, (y0 + y1) / 2]) P.plano(m, a - 0.03, b + 0.03, y - 0.015, y + 0.015, d, FORJA);
    for (const x of [a - 0.03, b + 0.03]) for (const y of [y0 - 0.02, y1 + 0.02]) P.lamina(m, x, y - 0.015, y + 0.015, 0, d, FORJA);
  }
}

function puertaCasa(m: Malla, P: Pared, s: number, g: number, c: Ctx, arco: boolean, escalinata: boolean, ancho = 2.5) {
  if (escalinata) { gradas(m, P, s, g); g += 0.51; }
  const oscuro = c.puerta.clone().multiplyScalar(0.7);
  if (arco) {
    const k = Math.max(0.68, Math.min(1, ancho / 2.5));
    P.arco(m, s, 2.5 * k, g, g + 3.45 * (0.3 + 0.7 * k), 0.03, SILLAR_CLARO);
    P.arco(m, s, 1.7 * k, g, g + 3.0 * (0.3 + 0.7 * k), 0.05, c.puerta);
    P.plano(m, s - 0.015, s + 0.015, g + 0.05, g + 2.9 * (0.3 + 0.7 * k), 0.06, oscuro);
    return;
  }
  const w = 1.1, h = 2.3;
  const k = c.rnd('ti' + s.toFixed(1));
  if (k < 0.4 && c.f.e !== 'mal') for (const lado of k < 0.15 ? [-1, 1] : [k < 0.27 ? -1 : 1]) {
    const x = s + lado * (w / 2 + 0.45);
    if (x < 0.4 || x > P.L - 0.4) continue;
    P.caja(m, x - 0.17, x + 0.17, g - 0.1, g + 0.32, 0.12, 0.46, '#a95f3d');
    P.caja(m, x - 0.24, x + 0.24, g + 0.32, g + 0.7 + k, 0.06, 0.52, '#4d7a35');
    if (k < 0.3) P.caja(m, x - 0.18, x + 0.18, g + 0.6 + k, g + 0.75 + k, 0.1, 0.48, k < 0.1 ? '#e6d34a' : '#c8384a');
  }
  if (c.piedra || c.f.rc) P.plano(m, s - w / 2 - 0.2, s + w / 2 + 0.2, g, g + h + 0.24, 0.03, c.f.rc && c.f.rc !== 'piedra' ? c.f.rc : SILLAR_CLARO);
  P.plano(m, s - w / 2, s + w / 2, g, g + h, 0.05, c.puerta);
  P.plano(m, s - w / 2 + 0.1, s + w / 2 - 0.1, g + h * 0.62, g + h - 0.12, 0.06, oscuro);
  P.caja(m, s - w / 2 - 0.12, s + w / 2 + 0.12, g - 0.15, g + 0.12, 0, 0.32, SILLAR_CLARO);
}

function gradas(m: Malla, P: Pared, s: number, g: number) {
  for (let i = 0; i < 3; i++) {
    const R = 2.6 - i * 0.6, y = g + 0.17 * (i + 1), n = 10;
    for (let k = 0; k < n; k++) {
      const a = (Math.PI * k) / n, b = (Math.PI * (k + 1)) / n;
      const pa = P.en(s + Math.cos(a) * R, y, Math.sin(a) * R), pb = P.en(s + Math.cos(b) * R, y, Math.sin(b) * R);
      m.tri(P.en(s, y, 0), pa, pb, SILLAR_CLARO, [0, 1, 0]);
      m.quad([pa[0], y - 0.6, pa[2]], [pb[0], y - 0.6, pb[2]], pb, pa, LOSA, [Math.cos((a + b) / 2) * P.ux + Math.sin((a + b) / 2) * P.nx, 0, Math.cos((a + b) / 2) * P.uz + Math.sin((a + b) / 2) * P.nz]);
    }
  }
  for (const d of [-1, 1]) P.caja(m, s + d * 3.1 - 0.3, s + d * 3.1 + 0.3, g - 0.2, g + 1.1, 0.6, 1.2, SILLAR);
}

function porton(m: Malla, P: Pared, s: number, g: number, w: number, h: number, c: Color, metal: boolean) {
  if (s - w / 2 < 0.2 || s + w / 2 > P.L - 0.2 || h < 1.5) return;
  const col = metal ? c : c.clone().lerp(new Color('#5b3f2a'), 0.3), oscuro = col.clone().multiplyScalar(0.72);
  P.plano(m, s - w / 2 - 0.12, s + w / 2 + 0.12, g, g + h + 0.18, 0.03, metal ? '#8a8a86' : MADERA);
  P.plano(m, s - w / 2, s + w / 2, g, g + h, 0.05, col);
  if (metal) for (let y = g + 0.3; y < g + h - 0.1; y += 0.32) P.plano(m, s - w / 2, s + w / 2, y, y + 0.04, 0.06, oscuro);
  else for (let x = s - w / 2 + 0.2; x < s + w / 2 - 0.1; x += 0.2) P.plano(m, x - 0.012, x + 0.012, g, g + h, 0.06, oscuro);
  P.plano(m, s - 0.02, s + 0.02, g, g + h, 0.065, oscuro);
}

function puertaEntornada(m: Malla, P: Pared, s: number, g: number, w: number, h: number, c: Ctx) {
  if (s - w / 2 < 0.3 || s + w / 2 > P.L - 0.3 || h < 1.9) return;
  const s0 = s - w / 2, s1 = s + w / 2, G = 0.35, hoja = c.carp.clone().lerp(new Color('#5b3f2a'), 0.5);
  c.hueco = { s0, s1, y: g + h };
  for (const [a, b] of [[s0 - 0.22, s0], [s1, s1 + 0.22]]) P.caja(m, a, b, g - 0.05, g + h, -G, 0.05, SILLAR_CLARO);
  P.caja(m, s0 - 0.3, s1 + 0.3, g + h, g + h + 0.22, -G, 0.08, '#5e4330');
  P.caja(m, s0 - 0.1, s1 + 0.1, g - 0.05, g + 0.04, -G, 0.12, SILLAR_CLARO);
  P.caja(m, s1 - 0.05, s1, g + 0.04, g + h - 0.03, -G - w + 0.05, -G, hoja);
  for (const [y0, y1] of [[0.25, 0.95], [1.15, h - 0.25]]) P.caja(m, s1 - 0.07, s1 - 0.05, g + y0, g + y1, -G - w + 0.2, -G - 0.15, '#3e2a1c');
}

function porche(m: Malla, P: Pared, s: number, g: number, w: number, h: number, c: Ctx) {
  if (s - w / 2 < 0.2 || s + w / 2 > P.L - 0.2 || h < 1.9) return;
  const s0 = s - w / 2, s1 = s + w / 2;
  c.hueco = { s0, s1, y: g + h };
  P.caja(m, s1, Math.min(P.L, s1 + 0.5), g - 0.2, g + h + 0.05, -0.02, 0.06, SILLAR_CLARO);
  P.caja(m, s0 - 0.1, s1 + 0.1, g + h, g + h + 0.22, -0.35, 0.05, '#6b4a32');
  P.caja(m, s0 + 0.05, s1 - 0.05, g - 0.2, g + 0.45, -1.45, -1.1, SILLAR_CLARO);
}

function puertaAbierta(m: Malla, P: Pared, s: number, g: number, w: number, h: number, c: Ctx) {
  if (s - w / 2 < 0.4 || s + w / 2 > P.L - 0.4 || h < 1.9) return;
  const s0 = s - w / 2, s1 = s + w / 2, G = 0.35, col = c.carp.clone().lerp(new Color('#5b3f2a'), 0.3);
  c.hueco = { s0, s1, y: g + h };
  P.caja(m, s0 - 0.18, s0, g, g + h + 0.2, -G, 0.06, SILLAR_CLARO);
  P.caja(m, s1, s1 + 0.18, g, g + h + 0.2, -G, 0.06, SILLAR_CLARO);
  P.caja(m, s0 - 0.18, s1 + 0.18, g + h, g + h + 0.25, -G, 0.06, SILLAR_CLARO);
  P.caja(m, s0, s1, g + h - 0.02, g + h, -G, 0, SILLAR_CLARO, true);
  P.caja(m, s0, s0 + 0.06, g, g + h - 0.05, -G - w / 2, -G, col);
  P.caja(m, s1 - 0.06, s1, g, g + h - 0.05, -G - w / 2, -G, col);
}

function balcon(m: Malla, P: Pared, s0: number, s1: number, y: number) {
  const v = 0.5, a = Math.max(0.1, s0 - 0.25), b = Math.min(P.L - 0.1, s1 + 0.25);
  P.caja(m, a, b, y - 0.13, y, 0, v, LOSA);
  for (const x of [a + 0.15, b - 0.15]) P.caja(m, x - 0.06, x + 0.06, y - 0.4, y - 0.13, 0, v * 0.7, LOSA, false);
  const ba = a + 0.03, bb = b - 0.03, d = v - 0.03, H = 1.0;
  for (const yy of [y + 0.08, y + H]) {
    P.caja(m, ba, bb, yy - 0.04, yy, d - 0.03, d, FORJA, false);
    for (const x of [ba, bb]) P.caja(m, x - 0.015, x + 0.015, yy - 0.04, yy, 0, d, FORJA, false);
  }
  for (let x = ba; x <= bb + 1e-3; x += 0.11) P.plano(m, x - 0.01, x + 0.01, y, y + H, d - 0.015, FORJA);
  for (const x of [ba, bb]) for (let dd = 0.1; dd < d; dd += 0.11) P.lamina(m, x, y, y + H, dd - 0.01, dd + 0.01, FORJA);
  const k = azar(P.x * 13 + P.z * 7 + s0 * 3 + y);
  if (k < 0.55) {
    const n = 1 + Math.floor(k * 5);
    for (let i = 0; i < n; i++) {
      const x = ba + 0.25 + ((i + 0.5) * (bb - ba - 0.5)) / n;
      P.caja(m, x - 0.11, x + 0.11, y, y + 0.2, 0.12, 0.34, '#a95f3d', false);
      P.caja(m, x - 0.15, x + 0.15, y + 0.2, y + 0.38, 0.09, 0.4, azar(x + y) < 0.5 ? '#c8384a' : '#4d7a35', false);
    }
  }
}

function mirador_(m: Malla, P: Pared, s: number, y: number, c: Ctx) {
  const w = 1.8, d = 0.6, h = 2.25;
  if (s - w / 2 < 0.2 || s + w / 2 > P.L - 0.2) return;
  P.caja(m, s - w / 2 - 0.1, s + w / 2 + 0.1, y - 0.2, y, 0, d + 0.1, LOSA);
  P.caja(m, s - w / 2, s + w / 2, y, y + h, 0, d, c.f.mp ? SILLAR_CLARO : ENCALADO, false);
  for (let i = 0; i < 3; i++) {
    const a = s - w / 2 + 0.08 + (i * (w - 0.16)) / 3, b = a + (w - 0.16) / 3 - 0.06;
    if (c.f.mp) P.plano(m, a - 0.04, b + 0.04, y + 0.81, y + h - 0.08, d + 0.005, c.carp);
    P.plano(m, a, b, y + 0.85, y + h - 0.12, d + 0.01, CRISTAL);
  }
  P.caja(m, s - w / 2 - 0.08, s + w / 2 + 0.08, y + h, y + h + 0.14, 0, d + 0.1, c.carp);
}

function cornisa(m: Malla, P: Pared, ale: number, tipo: string, vuelo: number, pendiente: number, t: number) {
  const L = P.L;
  if (tipo === 'madera') {
    const y = ale - pendiente * vuelo - 0.03;
    P.caja(m, 0, L, y - 0.035, y, 0, vuelo - 0.02, MADERA, true);
    for (let x = 0.3; x < L - 0.1; x += 0.55) P.caja(m, x - 0.055, x + 0.055, y - 0.2, y - 0.035, 0, vuelo - 0.08, MADERA, true);
  } else if (tipo === 'ladrillo') {
    const col = t < 0.3 ? ENCALADO : LADRILLO;
    for (let i = 0; i < 3; i++) P.caja(m, 0, L, ale - 0.42 + i * 0.13, ale - 0.3 + i * 0.13, 0, 0.06 * (i + 1), col, true);
    if (t > 0.5) for (let x = 0.12; x < L - 0.1; x += 0.24) P.caja(m, x - 0.06, x + 0.06, ale - 0.55, ale - 0.42, 0, 0.09, col, true);
  } else {
    P.caja(m, 0, L, ale - 0.32, ale - 0.04, 0, 0.26, ENCALADO, true);
  }
}

function chimenea(m: Malla, x: number, z: number, y: number, col: string) {
  const anillo = (r0: number, r1: number, y0: number, y1: number, n: number, a0: number, c: string) => {
    for (let k = 0; k < n; k++) {
      const a = a0 + (2 * Math.PI * k) / n, b = a0 + (2 * Math.PI * (k + 1)) / n, am = (a + b) / 2;
      m.quad([x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0], [x + Math.cos(b) * r0, y0, z + Math.sin(b) * r0],
        [x + Math.cos(b) * r1, y1, z + Math.sin(b) * r1], [x + Math.cos(a) * r1, y1, z + Math.sin(a) * r1], c, [Math.cos(am), 0, Math.sin(am)]);
    }
  };
  anillo(0.55, 0.55, y - 0.6, y + 0.45, 4, Math.PI / 4, col);
  anillo(0.55, 0.38, y + 0.45, y + 0.55, 4, Math.PI / 4, col);
  anillo(0.36, 0.2, y + 0.55, y + 1.6, 8, 0, col);
  anillo(0.3, 0.3, y + 1.6, y + 1.72, 6, 0, '#6e6a64');
  for (let k = 0; k < 6; k++) {
    const a = (2 * Math.PI * k) / 6, b = (2 * Math.PI * (k + 1)) / 6;
    m.tri([x, y + 1.85, z], [x + Math.cos(a) * 0.3, y + 1.72, z + Math.sin(a) * 0.3], [x + Math.cos(b) * 0.3, y + 1.72, z + Math.sin(b) * 0.3], '#6e6a64', [0, 1, 0]);
  }
}

function ensanchar(r: [number, number][], d: number): [number, number][] {
  return r.map((p, k) => {
    const a = r[(k + r.length - 1) % r.length], b = r[(k + 1) % r.length];
    const n1 = normal(a, p), n2 = normal(p, b);
    let nx = n1[0] + n2[0], nz = n1[1] + n2[1];
    const l = Math.hypot(nx, nz);
    if (l < 1e-6) return [p[0] + n1[0] * d, p[1] + n1[1] * d];
    nx /= l; nz /= l;
    const cos = nx * n1[0] + nz * n1[1];
    const f = Math.min(2, 1 / Math.max(cos, 0.3));
    return [p[0] + nx * d * f, p[1] + nz * d * f];
  });
}
function normal(a: [number, number], b: [number, number]): [number, number] {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
  return [dz / l, -dx / l];
}

function cortar(poli: Vector2[], f: (v: Vector2) => number): Vector2[] {
  const r: Vector2[] = [];
  for (let k = 0; k < poli.length; k++) {
    const a = poli[k], b = poli[(k + 1) % poli.length];
    const fa = f(a), fb = f(b);
    if (fa >= 0) r.push(a);
    if ((fa >= 0) !== (fb >= 0)) r.push(a.clone().lerp(b, fa / (fa - fb)));
  }
  return r;
}
