import type { Datos, Edificio } from '../../../datos';
import type { Malla, V3 } from '../../../mundo/malla';
import { prisma } from '../../../mundo/piezas';
import {
  ARRIBA,
  cara,
  type Contexto,
  contexto,
  huellaModelada,
  lerp,
  longitud,
  normales,
  type Punto,
} from '../primitivas';
import { ficha } from './ficha';

const { tapia, aleroBajo, aleroAlto, chimenea, casetaAlero, casetaCumbrera, cipresMayor } = ficha.medidas;
const CASETA: Punto[] = [
  [-496.4, 133.9],
  [-496.1, 136.3],
  [-491.9, 136],
  [-492.2, 133.4],
];
const EDIFICIO: Punto[] = [
  [-484.2, 132.1],
  [-483, 138.1],
  [-478.5, 137.3],
  [-479.6, 131.5],
];
const RECINTO: Punto[] = [
  [-478.5, 137.3],
  [-483, 138.1],
  [-484.2, 132.1],
  [-492.2, 133.4],
  [-491.9, 136],
  [-496.1, 136.3],
  [-496.4, 133.9],
  [-594.8, 148.2],
  [-640, 171.9],
  [-632.9, 209.9],
  [-624.9, 241.2],
  [-594.9, 223.8],
  [-541.3, 192.1],
  [-499.2, 166.6],
  [-484.2, 154.4],
  [-474, 144],
  [-462.5, 129],
  [-479.6, 131.5],
];

const CAL = '#f4f1e8',
  ALBARDILLA = '#b8b0a0',
  LADRILLO = '#a8855f',
  TEJADO = '#5f5650',
  HUECO = '#39423f';

// Copas que la ortofoto y el modelo de vegetación sitúan en el borde norte: x, z, radio y alto.
const CIPRESES: [number, number, number, number][] = [
  [-516, 139.3, 1.4, cipresMayor.valor],
  [-518.6, 139.8, 2.8, 10],
  [-528.8, 141.5, 1.3, 10],
  [-532.5, 142.1, 1.2, 9],
  [-537.5, 140.5, 2.2, 9],
  [-547.1, 140.8, 1.1, 8],
];

const suelo = (c: Contexto, p: Punto[]) => Math.min(...p.map(c.suelo));
const comun = (p: Punto, huella: Punto[]) => huella.some((q) => longitud(p, q) < 0.5);

function cipres(m: Malla, c: Contexto, [x, z, radio, alto]: (typeof CIPRESES)[number]) {
  const base = c.suelo([x, z]),
    lados = 7;
  // Perfil ahusado: proporción del alto y del radio.
  const perfil = [
    [0.08, 0.6],
    [0.3, 1],
    [0.65, 0.7],
    [1, 0],
  ];
  const punto = (i: number, [y, r]: number[]): V3 => {
    const a = (i / lados) * Math.PI * 2;
    return c.vertice([x + Math.cos(a) * r * radio, z + Math.sin(a) * r * radio], base + y * alto);
  };
  for (let k = 0; k + 1 < perfil.length; k++)
    for (let i = 0; i < lados; i++) {
      const a = ((i + 0.5) / lados) * Math.PI * 2,
        hacia: V3 = [Math.cos(a), 0.3, Math.sin(a)],
        color = (i + k) % 2 ? '#2c3d29' : '#33462f';
      m.tri(punto(i, perfil[k]), punto(i + 1, perfil[k]), punto(i + 1, perfil[k + 1]), color, hacia);
      if (perfil[k + 1][1])
        m.tri(punto(i, perfil[k]), punto(i + 1, perfil[k + 1]), punto(i, perfil[k + 1]), color, hacia);
    }
  const [px, y, pz] = c.vertice([x, z], base);
  prisma(m, px, pz, 1, 0, 0.3, 0.3, y - 0.2, y + alto * 0.1, '#54483a');
}

// Frente de la entrada: la foto muestra el edificio entero, hasta el suelo, sin tapia por delante.
const ENTRADA: [Punto, Punto] = [
  [-462.5, 129],
  [-479.6, 131.5],
];

/** Tapia encalada sobre el perímetro del recinto, salvo en la entrada y donde lo cierran las construcciones. */
export function recintoCementerio(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  const p = huellaModelada(c, parte, RECINTO);
  if (!p) return false as const;
  const fuera = normales(p);
  const GRUESO = 0.35;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    if ([CASETA, EDIFICIO, ENTRADA].some((h) => comun(a, h) && comun(b, h))) return;
    const exterior = cara(m, c, a, b, fuera[i]);
    const trozos = Math.ceil(exterior.largo / 6);
    for (let k = 0; k < trozos; k++) {
      const s0 = (exterior.largo * k) / trozos,
        s1 = (exterior.largo * (k + 1)) / trozos;
      const y0 = c.suelo(exterior.punto(s0)),
        y1 = c.suelo(exterior.punto(s1));
      const base: [number, number] = [y0 - 0.3, y1 - 0.3],
        cima: [number, number] = [y0 + tapia.valor, y1 + tapia.valor];
      exterior.pano(s0, s1, base, cima, CAL);
      const [x, z] = fuera[i];
      const interior = cara(m, c, exterior.punto(s0, -GRUESO), exterior.punto(s1, -GRUESO), [-x, -z]);
      interior.pano(0, interior.largo, base, cima, CAL);
      m.quad(
        exterior.v(s0, cima[0]),
        exterior.v(s1, cima[1]),
        exterior.v(s1, cima[1], -GRUESO),
        exterior.v(s0, cima[0], -GRUESO),
        ALBARDILLA,
        ARRIBA,
      );
    }
  });
  for (const arbol of CIPRESES) cipres(m, c, arbol);
}

/** Edificio blanco de la entrada: cubierta de un agua que baja al este, dos huecos y chimenea. */
export function edificioEntrada(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  const p = huellaModelada(c, parte, EDIFICIO);
  if (!p) return false as const;
  const base = suelo(c, p),
    bajo = base + aleroBajo.valor,
    alto = base + aleroAlto.valor;
  // Vértices 0 y 1: lado oeste, el alto. Vértices 2 y 3: lado este, el de los huecos.
  const cimas = [alto, alto, bajo, bajo];
  const fuera = normales(p);
  p.forEach((a, i) => {
    const j = (i + 1) % 4,
      f = cara(m, c, a, p[j], fuera[i]);
    f.pano(0, f.largo, base - 0.3, [cimas[i], cimas[j]], CAL);
    if (i === 2) for (const t of [0.25, 0.62]) f.pano(f.largo * t, f.largo * (t + 0.13), base, base + 2, HUECO, 0.03);
  });
  const [a, b, d, e] = p.map((q, i) => c.vertice(q, cimas[i] + 0.05));
  m.quad(a, b, d, e, TEJADO, ARRIBA);
  const [x, y, z] = c.vertice(lerp(lerp(p[0], p[1], 0.25), lerp(p[3], p[2], 0.25), 0.5), base);
  prisma(m, x, z, 1, 0, 0.55, 0.55, y + 2.8, y + chimenea.valor, CAL);
}

/** Construcción pequeña de ladrillo, a dos aguas, encalada hasta la altura de la tapia por fuera. */
export function casetaCementerio(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  const p = huellaModelada(c, parte, CASETA);
  if (!p) return false as const;
  const base = suelo(c, p),
    alero = base + casetaAlero.valor,
    pico = base + casetaCumbrera.valor;
  const fuera = normales(p);
  p.forEach((a, i) => {
    const b = p[(i + 1) % 4],
      f = cara(m, c, a, b, fuera[i]);
    f.pano(0, f.largo, base - 0.3, alero, LADRILLO);
    // El lado norte (del vértice 3 al 0) continúa la tapia.
    if (i === 3) f.pano(0, f.largo, base - 0.3, base + tapia.valor, CAL, 0.03);
  });
  // Cumbrera de norte a sur, por el centro de los lados 1 (sur) y 3 (norte).
  const sur = lerp(p[1], p[2], 0.5),
    norte = lerp(p[3], p[0], 0.5);
  const v = (q: Punto) => c.vertice(q, alero);
  const cs = c.vertice(sur, pico),
    cn = c.vertice(norte, pico);
  m.quad(v(p[0]), v(p[1]), cs, cn, TEJADO, ARRIBA);
  m.quad(v(p[2]), v(p[3]), cn, cs, TEJADO, ARRIBA);
  for (const [i, q, cima] of [
    [1, p[1], cs],
    [3, p[3], cn],
  ] as const)
    m.tri(v(q), v(p[(i + 1) % 4]), cima, LADRILLO, [fuera[i][0], 0, fuera[i][1]]);
}
