import { ShapeUtils, Vector2 } from 'three';
import { type Malla } from '../../../mundo/malla';
import {
  bloque,
  colorCubierta,
  MORTERO,
  pared,
  PIEDRA,
  type Plano,
  type Planta,
  SILLAR,
  TEJA,
  vertice,
} from './piezas';
import { TORRE } from './torre';
import { ficha } from './ficha';

type Cubierta = Plano[][];
const ALERO = ficha.medidas.alero.valor;
const CASCO: Cubierta = [
  [{ u: 0, v: 0, y: ALERO }],
  [
    { u: 0, v: 0.47, y: ALERO + 15.58 * 0.47 },
    { u: 0, v: -0.47, y: ALERO - 2.73 * 0.47 },
    { u: 0.46, v: 0, y: ALERO + 4.7 * 0.46 },
  ],
  [
    { u: 0.42, v: 0, y: ALERO - 25.3 * 0.42 },
    { u: -0.42, v: 0, y: ALERO + 42.2 * 0.42 },
    { u: 0, v: 0.42, y: ALERO + 16.49 * 0.42 },
    { u: 0, v: -0.42, y: ALERO + 7.37 * 0.42 },
  ],
];
const ANEXO_BAJO: Cubierta = [[{ u: 0, v: 0.38, y: 13.35 }]];
const MACHON: Cubierta = [[{ u: 0, v: -0.43, y: 13.23 }]];
const CAPILLA: Cubierta = [
  [
    { u: 0.53, v: 0, y: -4.25 },
    { u: -0.53, v: 0, y: 18.0 },
    { u: 0, v: -0.56, y: 6.35 },
  ],
];

const valor = ({ u, v, y }: Plano, p: Planta) => u * p[0] + v * p[1] + y;
const resta = (a: Plano, b: Plano): Plano => ({ u: a.u - b.u, v: a.v - b.v, y: a.y - b.y });
const horizontal = (u: number, v: number, y: number): Plano => ({ u, v, y });

function recorte(poli: Planta[], plano: Plano): Planta[] {
  const salida: Planta[] = [];
  for (let i = 0; i < poli.length; i++) {
    const a = poli[i],
      b = poli[(i + 1) % poli.length],
      fa = valor(plano, a),
      fb = valor(plano, b);
    if (fa >= 0) salida.push(a);
    if ((fa > 0 && fb < 0) || (fa < 0 && fb > 0)) {
      const t = fa / (fa - fb);
      salida.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return salida;
}

function altura(cubierta: Cubierta, p: Planta) {
  return Math.max(...cubierta.map((grupo) => Math.min(...grupo.map((plano) => valor(plano, p)))));
}

function caraCubierta(m: Malla, poli: Planta[], plano: Plano) {
  if (poli.length < 3) return;
  colorCubierta(m, plano);
  const a = vertice(poli[0], valor(plano, poli[0]));
  for (let i = 1; i < poli.length - 1; i++) {
    const p = poli[i],
      q = poli[i + 1];
    const area = (p[0] - poli[0][0]) * (q[1] - poli[0][1]) - (p[1] - poli[0][1]) * (q[0] - poli[0][0]);
    if (Math.abs(area) > 1e-6) m.tri(a, vertice(p, valor(plano, p)), vertice(q, valor(plano, q)), TEJA, [0, 1, 0]);
  }
  m.marco = null;
}

function tejar(m: Malla, poli: Planta[], cubierta: Cubierta, activos: Plano[] = []) {
  if (poli.length < 3) return;
  const grupo = cubierta[activos.length];
  if (grupo) {
    for (const plano of grupo) {
      const sector = grupo.reduce((q, otro) => (plano === otro ? q : recorte(q, resta(otro, plano))), poli);
      tejar(m, sector, cubierta, [...activos, plano]);
    }
    return;
  }
  for (const plano of activos) {
    const sector = activos.reduce((q, otro) => (plano === otro ? q : recorte(q, resta(plano, otro))), poli);
    caraCubierta(m, sector, plano);
  }
}

const SUR = -16.49,
  NORTE = 7.37;
const cortes = [
  horizontal(0, 1, -SUR),
  horizontal(0, -1, NORTE),
  horizontal(1, 0, -TORRE.u1),
  horizontal(0, -1, TORRE.v0),
];
const [sobreSur, bajoNorte, despuesTorre, ladoTorre] = cortes;
const inverso = (plano: Plano) => ({ u: -plano.u, v: -plano.v, y: -plano.y });

function superficies(m: Malla, planta: Planta[], lateral: boolean) {
  const triangulos = ShapeUtils.triangulateShape(
    planta.map((p) => new Vector2(...p)),
    [],
  );
  for (const indices of triangulos) {
    const poligono = indices.map((i) => planta[i]);
    if (lateral) {
      tejar(m, poligono, CAPILLA);
      continue;
    }
    const casco = recorte(recorte(poligono, sobreSur), bajoNorte);
    tejar(m, recorte(casco, despuesTorre), CASCO);
    tejar(m, recorte(recorte(casco, inverso(despuesTorre)), ladoTorre), CASCO);
    tejar(m, recorte(poligono, inverso(sobreSur)), ANEXO_BAJO);
    tejar(m, recorte(poligono, inverso(bajoNorte)), MACHON);
  }
}

function tramos(a: Planta, b: Planta, lineas: Plano[]) {
  const t = [0, 1];
  for (const plano of lineas) {
    const f = valor(plano, a),
      g = valor(plano, b);
    if (f * g < 0) t.push(f / (f - g));
  }
  return [...new Set(t)]
    .sort((x, y) => x - y)
    .map((q) => [a[0] + q * (b[0] - a[0]), a[1] + q * (b[1] - a[1])] as Planta);
}

function lineasCubierta(cubierta: Cubierta) {
  const planos = cubierta.flat();
  return planos.flatMap((p, i) => planos.slice(i + 1).map((q) => resta(p, q)));
}

function muros(m: Malla, planta: Planta[], base: number, lateral: boolean) {
  const lineas = lateral ? lineasCubierta(CAPILLA) : [...cortes, ...lineasCubierta(CASCO)];
  for (const [i, a] of planta.entries()) {
    const b = planta[(i + 1) % planta.length],
      puntos = tramos(a, b, lineas);
    for (let j = 1; j < puntos.length; j++) {
      const p = puntos[j - 1],
        q = puntos[j];
      const u = (p[0] + q[0]) / 2,
        v = (p[1] + q[1]) / 2;
      if (!lateral && u <= TORRE.u1 + 0.03 && v > TORRE.v0 + 0.03) {
        // La fábrica de la torre cierra el perímetro aquí. Conserva el pequeño paño oblicuo de la unión.
        const ambosSobreTorre = Math.min(p[1], q[1]) > TORRE.v0 + 0.03;
        if (ambosSobreTorre) continue;
      }
      const cubierta = lateral ? CAPILLA : v < SUR ? ANEXO_BAJO : v > NORTE ? MACHON : CASCO;
      const hp = altura(cubierta, p),
        hq = altura(cubierta, q);
      pared(m, p, q, base, hp - 0.24, hq - 0.24, PIEDRA);
      m.quad(vertice(p, hp - 0.24), vertice(q, hq - 0.24), vertice(q, hq), vertice(p, hp), SILLAR);
    }
  }
}

function contrafuerte(m: Malla, u: number, v: number, base: number, alto: number) {
  bloque(m, [u, v + 0.42], 1.18, 1.34, base, alto - 3.8, PIEDRA);
  bloque(m, [u, v + 0.18], 0.94, 1.02, alto - 4.1, alto - 0.48, SILLAR);
  bloque(m, [u, v + 0.35], 1.25, 1.42, alto - 3.9, alto - 3.73, SILLAR);
  const a: Planta = [u - 0.61, v - 0.49],
    b: Planta = [u + 0.61, v - 0.49];
  caraCubierta(m, [a, b, [u + 0.61, v + 0.76], [u - 0.61, v + 0.76]], { u: 0, v: -0.58, y: alto - 0.29 + 0.58 * v });
}

function buhardilla(m: Malla) {
  // El pequeño hueco con tejadillo se ve en el faldón hacia la plaza.
  const [u, v] = [18.4, -5.2];
  const a: Planta = [u - 0.53, v],
    b: Planta = [u + 0.53, v];
  const c: Planta = [u + 0.53, v - 1.65],
    d: Planta = [u - 0.53, v - 1.65];
  const pie = altura(CASCO, [u, v]) - 0.1,
    alto = pie + 1.05;
  pared(m, a, b, pie, alto, alto, SILLAR, 1);
  pared(m, a, d, pie, alto, alto, PIEDRA);
  pared(m, c, b, pie, alto, alto, PIEDRA);
  pared(m, [u - 0.3, v + 0.014], [u + 0.3, v + 0.014], pie + 0.25, alto - 0.18, alto - 0.18, '#514539', 0);
  const frente: Planta = [u, v + 0.08],
    trasera: Planta = [u, v - 1.65];
  caraCubierta(m, [a, frente, trasera, d], { u: 0.53, v: 0, y: alto + 0.28 - 0.53 * u });
  caraCubierta(m, [frente, b, c, trasera], { u: -0.53, v: 0, y: alto + 0.28 + 0.53 * u });
  m.tri(vertice(a, alto), vertice(b, alto), vertice(frente, alto + 0.28), SILLAR);
}

function oculo(m: Malla, p: Planta, q: Planta, h: number) {
  const centro: Planta = [p[0] * 0.38 + q[0] * 0.62, p[1] * 0.38 + q[1] * 0.62];
  const du = q[0] - p[0],
    dv = q[1] - p[1],
    largo = Math.hypot(du, dv);
  const arco = (ang: number, radio: number, d: number) =>
    vertice(
      [
        centro[0] + (Math.cos(ang) * radio * du - d * dv) / largo,
        centro[1] + (Math.cos(ang) * radio * dv + d * du) / largo,
      ],
      h + Math.sin(ang) * radio,
    );
  // El borde exterior del anexo mira al norte en el sistema de la iglesia.
  const signo = Math.sign(du);
  for (let i = 0; i < 16; i++) {
    const t = (2 * Math.PI * i) / 16,
      s = t + Math.PI / 8;
    m.tri(arco(0, 0, signo * 0.029), arco(t, 0.35, signo * 0.029), arco(s, 0.35, signo * 0.029), '#453d34');
    m.quad(
      arco(t, 0.35, signo * 0.04),
      arco(s, 0.35, signo * 0.04),
      arco(s, 0.57, signo * 0.095),
      arco(t, 0.57, signo * 0.095),
      i % 2 ? SILLAR : MORTERO,
    );
  }
}

export function nave(m: Malla, planta: Planta[], base: number, lateral: boolean) {
  superficies(m, planta, lateral);
  muros(m, planta, base, lateral);
  if (lateral) {
    const borde = planta
      .map((p, i) => [p, planta[(i + 1) % planta.length]] as const)
      .find(([p, q]) => p[1] > 2.8 && q[1] > 2.8);
    if (borde) oculo(m, ...borde, 2.4);
    return;
  }
  // Encuentros entre el cuerpo alto y las cubiertas más bajas del mismo polígono.
  pared(m, [35.55, SUR], [42.15, SUR], altura(ANEXO_BAJO, [40, SUR]) - 0.06, ALERO, ALERO, PIEDRA);
  pared(m, [34.68, NORTE], [37.92, NORTE], altura(MACHON, [36, NORTE]) - 0.06, ALERO, ALERO, PIEDRA);
  contrafuerte(m, 6.45, -3.64, base, 10.5);
  contrafuerte(m, 15.4, -2.72, base, 10.65);
  buhardilla(m);
}
