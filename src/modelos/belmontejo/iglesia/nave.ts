import type { Pared } from '../../../mundo/pared';
import { marcoCubierta, type Malla, type V3 } from '../../../mundo/malla';
import { cota } from '../referencia';
import {
  ARRIBA,
  PIEDRA,
  SILLAR,
  TEJA,
  envolvente,
  fachada,
  faldon,
  interpolar,
  recorte,
  triangulos,
  vertice,
  type Altura,
  type Punto,
  type Vano,
} from '../primitivas';
import { plantaContrafuerte } from './colisiones';
import { ficha } from './ficha';
import { muro } from './muro';

const { medidas } = ficha;
const CUMBRERA = cota(medidas.cotaCumbreraNave.valor);
const u = ([x, z]: Punto) => 0.998 * (x + 105) - 0.06 * (z + 70);
const v = ([x, z]: Punto) => 0.06 * (x + 105) + 0.998 * (z + 70);
// Dos faldones longitudinales y lima hacia la cabecera este.
const planos: Altura[] = [
  (p) => CUMBRERA + medidas.pendienteFaldonNorte.valor * (v(p) - 1.8),
  (p) => CUMBRERA - medidas.pendienteFaldonSur.valor * (v(p) - 1.8),
  (p) => CUMBRERA - medidas.pendienteFaldonCabecera.valor * (u(p) - 7.5),
];
export const techo = envolvente(planos);

function cubierta(m: Malla, poligono: Punto[], altura: Altura) {
  const gx = altura([1, 0]) - altura([0, 0]);
  const gz = altura([0, 1]) - altura([0, 0]);
  marcoCubierta(m, -105, -70, gx, gz);
  for (let i = 1; i < poligono.length - 1; i++) {
    const [a, b, c] = [poligono[0], poligono[i], poligono[i + 1]];
    m.tri(vertice(a, altura(a)), vertice(b, altura(b)), vertice(c, altura(c)), TEJA, ARRIBA);
  }
  m.marco = null;
}

function quiebres(a: Punto, b: Punto) {
  const ts = [0, 1];
  planos.forEach((f, i) => {
    for (const g of planos.slice(i + 1)) {
      const inicio = f(a) - g(a),
        fin = f(b) - g(b);
      if (inicio * fin < 0) ts.push(inicio / (inicio - fin));
    }
  });
  return ts.sort((x, y) => x - y);
}

function tejado(m: Malla, planta: Punto[]) {
  const contorno = planta.filter((_, i) => i !== 3 && i !== 4);
  for (const indices of triangulos(contorno)) {
    const triangulo = indices.map((i) => contorno[i]);
    for (const f of planos) {
      const porFaldon = planos.reduce((p, g) => (f === g ? p : recorte(p, (q) => f(q) - g(q))), triangulo);
      cubierta(m, porFaldon, f);
    }
  }
  // Saliente norte. El faldón interior encuentra la pendiente de la nave
  // en el tramo que une los vértices 2 y 5.
  const [a, b, c, d] = [planta[2], planta[3], planta[4], planta[5]];
  const alero = cota(medidas.cotaAleroSaliente.valor);
  const cresta = vertice(
    interpolar(interpolar(b, c, 0.5), interpolar(a, d, 0.5), 0.55),
    cota(medidas.cotaCrestaSaliente.valor),
  );
  const bajoB = vertice(b, alero),
    bajoC = vertice(c, alero);
  const union = quiebres(a, d).map((t) => {
    const p = interpolar(a, d, t);
    return vertice(p, techo(p));
  });
  faldon(m, union[0], bajoB, cresta);
  faldon(m, bajoB, bajoC, cresta);
  faldon(m, bajoC, union[union.length - 1], cresta);
  for (let i = 1; i < union.length; i++) faldon(m, union[i - 1], union[i], cresta);
}

function contrafuerte(
  m: Malla,
  p: Pared,
  centro: number,
  ancho: number,
  salida: number,
  suelo: Altura,
  cima: number,
): V3[] {
  const s = [centro - ancho / 2, centro + ancho / 2];
  const planta = plantaContrafuerte(p, s, salida);
  const base = planta.map(([x, , z]) => vertice([x, z], suelo([x, z]) - 0.3));
  const alto = [
    p.en(s[0], cima, -0.05),
    p.en(s[1], cima, -0.05),
    p.en(s[1], cima - 0.15, 0.3),
    p.en(s[0], cima - 0.15, 0.3),
  ];
  const normales: V3[] = [
    [p.ux, 0, p.uz],
    [p.nx, 0, p.nz],
    [-p.ux, 0, -p.uz],
  ];
  for (const i of [1, 2, 3]) {
    const j = (i + 1) % 4;
    m.quad(base[i], base[j], alto[j], alto[i], i === 2 ? SILLAR : PIEDRA, normales[i - 1]);
  }
  m.quad(alto[0], alto[1], alto[2], alto[3], SILLAR, ARRIBA);
  return planta;
}

function portada(m: Malla, p: Pared, vano: Vano) {
  const { centro, ancho, pie, cima } = vano;
  const a = centro - ancho / 2,
    b = centro + ancho / 2;
  for (const s of [a - 0.12, b + 0.12]) {
    p.caja(m, s - 0.11, s + 0.11, pie, cima + 0.18, 0, 0.055, SILLAR);
  }
  p.caja(m, a - 0.24, b + 0.24, cima, cima + 0.22, 0, 0.1, SILLAR);
  p.caja(m, a - 0.3, b + 0.3, cima + 0.48, cima + 0.58, 0, 0.13, SILLAR);
  const d = -(vano.fondo ?? 0.22) + 0.014;
  p.plano(m, centro - 0.022, centro + 0.022, pie, cima, d, '#29201a');
  for (const h of [0.2, 0.48, 0.77]) {
    const y = pie + h * (cima - pie);
    p.plano(m, a + 0.04, b - 0.04, y, y + 0.048, d, '#473226');
    for (let i = 1; i <= 8; i++) {
      const s = a + (i * ancho) / 9;
      p.plano(m, s - 0.022, s + 0.022, y + 0.1, y + 0.142, d + 0.004, '#241d19');
    }
  }
  p.caja(m, a - 0.12, b + 0.12, pie - 0.15, pie, -0.05, 0.27, SILLAR);
  p.caja(m, centro - 0.08, centro + 0.08, cima + 0.8, cima + 1.07, 0, 0.14, '#393733');
  p.plano(m, centro - 0.057, centro + 0.057, cima + 0.85, cima + 1.02, 0.142, '#d3c7ac');
}

export function nave(m: Malla, planta: Punto[], suelo: Altura) {
  tejado(m, planta);
  const salientes: V3[][] = [];
  planta.forEach((a, i) => {
    // Bordes interiores con la torre. Solo se ve la torre en estos tramos.
    if (i === 0 || i === 13) return;
    const b = planta[(i + 1) % planta.length],
      p = muro(a, b);
    const annex = i >= 2 && i <= 4;
    const base = Math.min(suelo(a), suelo(b)) - 1.4;
    const altura = annex
      ? (q: Punto) => (q === planta[2] || q === planta[5] ? techo(q) : cota(medidas.cotaAleroSaliente.valor))
      : techo;
    const perfil: Punto[] = annex
      ? [
          [0, altura(b)],
          [p.L, altura(a)],
        ]
      : quiebres(b, a).map((t) => [t * p.L, techo(interpolar(b, a, t))]);
    const centro = p.L * (i === 9 ? 0.7 : 0.5);
    const [xVano, , zVano] = p.en(centro, 0, 0);
    const nivel = suelo([xVano, zVano]);
    const vanos: Vano[] = [];
    if (i === 9)
      vanos.push({
        centro,
        ancho: medidas.anchoPortada.valor,
        pie: nivel + 0.24,
        cima: nivel + medidas.altoCimaPortada.valor,
        fondo: 0.24,
        cierre: '#624534',
      });
    if (i === 6 || i === 8 || i === 11) {
      vanos.push({ centro, ancho: Math.min(0.85, p.L * 0.3), pie: nivel + 2.85, cima: nivel + 3.65 });
    }
    fachada(m, p, base, perfil, vanos);
    if (i === 9) portada(m, p, vanos[0]);
    for (let j = 1; j < perfil.length; j++) {
      const [s, y] = perfil[j - 1],
        [t, z] = perfil[j];
      if (t - s < 0.001) continue;
      const normal: V3 = [p.nx, 0, p.nz];
      m.quad(p.en(s, y - 0.17, 0.11), p.en(t, z - 0.17, 0.11), p.en(t, z, 0.11), p.en(s, y, 0.11), '#9a7958', normal);
      m.quad(p.en(s, y, 0), p.en(s, y, 0.11), p.en(t, z, 0.11), p.en(t, z, 0), SILLAR, ARRIBA);
    }

    // Los contrafuertes del lado de la portada y de la esquina de cabecera
    // se leen en las vistas diurna y aérea. Sus proporciones son aproximadas.
    const centros =
      i === 9 ? [p.L * 0.22, p.L * 0.46] : i === 11 ? [p.L * 0.21, p.L * 0.72] : i === 12 ? [p.L * 0.79] : [];
    for (const s of centros) {
      const [x, , z] = p.en(s, 0, 0);
      salientes.push(
        contrafuerte(
          m,
          p,
          s,
          i === 12 ? medidas.anchoContrafuerteEsquina.valor : medidas.anchoContrafuerte.valor,
          i === 12 ? medidas.salidaContrafuerteEsquina.valor : medidas.salidaContrafuerte.valor,
          suelo,
          techo([x, z]) - medidas.bajoAleroContrafuerte.valor,
        ),
      );
    }
  });
  return salientes;
}
