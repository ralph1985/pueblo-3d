import { Color, ShapeUtils, Vector2 } from 'three';
import { alturaSuelo, azar, dentro, pares, type Datos, type Edificio, type Fachada } from '../datos.ts';
import { elementosDe, evaluarPieza, incorporarPieza, resolverPieza, segmentosDePlanta } from '../modelos/geometria.ts';
import type { ModeloMunicipal } from '../modelos/contrato';
import { CHAPA, Malla, TEJA_T, marcoCubierta, matiz, type V3 } from './malla.ts';
import { abrirSala, cortePaso, interior, pasosDeSalas, puertasEntre, type AbrirSala, type CortePaso, type Sala } from './interiores.ts';
import type { Segmento } from './colision.ts';
import { Pared } from './pared.ts';
import { fachada, type ContextoFachada } from './fachadas.ts';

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

const SILLAR = '#bfa172', SILLAR_CLARO = '#cdb791';
const MADERA = '#5a3d2b', LADRILLO = '#a85b3f', ENCALADO = '#f1ede6';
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
    const personalizado = dibujar && incorporarPieza(m, resolverPieza(datos.piezas, e.id, dibujar, e.p,
      () => evaluarPieza(e.id, pieza => dibujar(pieza, datos, e))));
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

    const ctx: ContextoFachada = {
      baja: BAJA, planta: PLANTA,
      e, f, ale, vuelo, rnd, suelo, carp: new Color(f.k), puerta: new Color(f.k),
      piedra: f.m === 's' || f.m === 'm' || (f.m === 'x' && f.pb !== 2), alfeizar: '', hueco: null,
      // Muchas casas de pueblo están vacías buena parte del año.
      habitada: !nave && !ruina && /^residen/.test(e.uso ?? '') && rnd('habitada') < 0.6,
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
    // Teja árabe (o chapa en las naves grises) bajando desde la cumbrera; a cuatro aguas, según la
    // pendiente de cada paño.
    const chapa = nave && cTeja.getHSL(hsl).s < 0.12, lado0 = rnd('teja') * 3, rx = -k.tz, rz = k.tx;
    const marcoTejado = { ox: k.tx * k.centro - rx * lado0, oz: k.tz * k.centro - rz * lado0, ux: rx, uz: rz,
      tipo: chapa ? CHAPA : TEJA_T, L: 1, enPlanta: true };
    for (const [i0, i1, i2] of ShapeUtils.triangulateShape(contorno, agujeros)) {
      const tri = [todos[i0], todos[i1], todos[i2]];
      const faldones = rasgos?.cuatroAguas
        ? planos.map(f => planos.reduce((p,g) => f === g ? p : cortar(p,v => g(v.x,v.y) - f(v.x,v.y)), tri))
        : [1, -1].map(lado => cortar(tri, v => lado * dist(v.x,v.y)));
      for (const poli of faldones) {
        for (let n = 1; n + 1 < poli.length; n++) {
          const [a, b, c] = [poli[0], poli[n], poli[n + 1]].map((v): V3 => [v.x, alto(v.x, v.y), v.y]);
          if (rasgos?.cuatroAguas) {
            const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
            const det = ux * vz - uz * vx || 1;
            marcoCubierta(m, 0, 0, (uy * vz - uz * vy) / det, (ux * vy - uy * vx) / det);
          } else m.marco = marcoTejado;
          m.tri(a, b, c, cTeja, [0, 1, 0]);
        }
      }
    }
    m.marco = null;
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
  for (const { clave, id, dibujar } of modelo ? elementosDe(modelo) : []) {
    const extras = incorporarPieza(m, resolverPieza(datos.piezas, clave, dibujar, undefined,
      () => evaluarPieza(id, pieza => dibujar(pieza, datos))));
    if (extras) {
      segmentos.push(...extras.segmentos);
      plantasExtra.push(...extras.plantas);
    }
  }
  return { malla: m, segmentos, plantasExtra, detalles: [...trozos.values()], salas, suelo };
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
