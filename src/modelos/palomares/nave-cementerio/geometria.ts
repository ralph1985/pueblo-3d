import type { Datos, Edificio } from '../../../datos';
import type { Malla } from '../../../mundo/malla';
import { prisma } from '../../../mundo/piezas';
import { ARRIBA, cara, contexto, cota, huellaModelada, lerp, longitud, normales, type Punto } from '../primitivas';
import { ficha } from './ficha';

// Esquina sureste, quiebro del hastial, noreste, noroeste y suroeste.
const HUELLA: Punto[] = [
  [-436.3, 70],
  [-433.1, 59.4],
  [-433.7, 55.8],
  [-492.6, 64.2],
  [-490.9, 81.2],
];

const CHAPA_AZUL = '#3d70ad',
  GRECA_AZUL = '#355f94',
  CHAPA_CLARA = '#93b0b6',
  GRECA_CLARA = '#557487',
  HORMIGON = '#b9b09c',
  HORMIGON_ALTO = '#a69c86',
  JUNTA = '#8f8776',
  OXIDO = '#9d8a69',
  BASAMENTO = '#8b8475',
  PORTON = '#2b5597',
  GRECA_PORTON = '#244a85',
  REMATE = '#dcdfdc',
  BAJANTE = '#959ca1',
  CUBIERTA = '#8d9a9e';

/** La nave junto al cementerio. Solo el hastial este y la fachada sur tienen detalle: son los fotografiados. */
export function naveCementerio(m: Malla, datos: Datos, parte: Edificio) {
  const c = contexto(datos);
  const p = huellaModelada(c, parte, HUELLA);
  if (!p) return false as const;
  const v = Object.fromEntries(Object.entries(ficha.medidas).map(([k, x]) => [k, x.valor])) as Record<
    keyof typeof ficha.medidas,
    number
  >;
  const [se, quiebro, ne, no, so] = p;
  const fuera = normales(p);
  const zocalo = cota(v.zocalo),
    sur = cota(v.aleroSur),
    norte = cota(v.aleroNorte),
    pico = cota(v.cumbrera);

  const primerTramo = longitud(se, quiebro);
  const cumbre = lerp(se, quiebro, v.posicionCumbrera / primerTramo);
  const faldonNorte = longitud(cumbre, quiebro);
  const enQuiebro = pico + ((norte - pico) * faldonNorte) / (faldonNorte + longitud(quiebro, ne));
  const fondo = lerp(no, so, 0.5);

  // Muros: zócalo de hormigón y franja de chapa. `alto` es la cota superior en cada extremo.
  const muro = (i: number, a: Punto, b: Punto, alto: [number, number], chapa: string) => {
    const f = cara(m, c, a, b, fuera[i]);
    f.pano(0, f.largo, [c.suelo(a) - 0.3, c.suelo(b) - 0.3], zocalo, HORMIGON);
    f.pano(0, f.largo, zocalo, alto, chapa);
    return { ...f, cima: (s: number) => alto[0] + ((alto[1] - alto[0]) * s) / f.largo };
  };
  const este = muro(0, se, cumbre, [sur, pico], CHAPA_AZUL);
  const esteNorte = muro(0, cumbre, quiebro, [pico, enQuiebro], CHAPA_AZUL);
  const quebrado = muro(1, quiebro, ne, [enQuiebro, norte], CHAPA_AZUL);
  muro(2, ne, no, [norte, norte], CHAPA_CLARA);
  muro(3, no, fondo, [norte, pico], CHAPA_AZUL);
  muro(3, fondo, so, [pico, sur], CHAPA_AZUL);
  const fachada = muro(4, so, se, [sur, sur], CHAPA_CLARA);

  // Cubierta a dos aguas, con la cumbrera a lo largo de la nave.
  const t = (q: Punto, y: number) => c.vertice(q, y);
  m.quad(t(se, sur), t(so, sur), t(fondo, pico), t(cumbre, pico), CUBIERTA, ARRIBA);
  m.tri(t(cumbre, pico), t(quiebro, enQuiebro), t(ne, norte), CUBIERTA, ARRIBA);
  m.quad(t(cumbre, pico), t(ne, norte), t(no, norte), t(fondo, pico), CUBIERTA, ARRIBA);

  // Greca: franjas verticales sobre las dos caras fotografiadas.
  const greca = (f: ReturnType<typeof muro>, paso: number, color: string, hueco?: [number, number, number]) => {
    for (let s = paso / 2; s + 0.12 < f.largo; s += paso) {
      const desde = hueco && s + 0.12 > hueco[0] && s < hueco[1] ? hueco[2] : zocalo;
      f.pano(s, s + 0.12, desde, [f.cima(s), f.cima(s + 0.12)], color, 0.02);
    }
  };
  const inicio = v.portonInicio,
    fin = inicio + v.portonAncho,
    dintel = cota(v.portonDintel);
  // El portón queda bajo la cumbrera, así que se sitúa sobre el primer tramo entero del hastial.
  const frente = cara(m, c, se, quiebro, fuera[0]);
  greca(este, 0.45, GRECA_AZUL, [inicio, fin, dintel]);
  greca(esteNorte, 0.45, GRECA_AZUL);
  greca(quebrado, 0.45, GRECA_AZUL);
  greca(fachada, 0.6, GRECA_CLARA);

  // Portón, con su junta horizontal, la puerta peatonal y el marco claro.
  const umbral = c.suelo(frente.punto((inicio + fin) / 2)) - 0.05;
  frente.pano(inicio, fin, umbral, dintel, PORTON, 0.04);
  for (let s = inicio + 0.3; s < fin - 0.1; s += 0.4) frente.pano(s, s + 0.08, umbral, dintel, GRECA_PORTON, 0.05);
  const junta = dintel - 1.7;
  frente.pano(inicio, fin, junta, junta + 0.08, REMATE, 0.07);
  for (const s of [3, 3.9]) frente.pano(inicio + s, inicio + s + 0.05, umbral, umbral + 2.05, BAJANTE, 0.06);
  frente.pano(inicio + 3, inicio + 3.95, umbral + 2, umbral + 2.05, BAJANTE, 0.06);
  frente.pano(inicio - 0.15, inicio, umbral, dintel + 0.15, REMATE, 0.08);
  frente.pano(fin, fin + 0.15, umbral, dintel + 0.15, REMATE, 0.08);
  frente.pano(inicio, fin, dintel, dintel + 0.15, REMATE, 0.08);

  // Cartel en blanco, sin rótulo, y el foco a su lado.
  const cartel = cota(v.cartelBase);
  frente.pano(v.cartelInicio, v.cartelInicio + v.cartelAncho, cartel, cartel + v.cartelAlto, '#ecebe4', 0.07);
  const [fx, , fz] = frente.v(v.cartelInicio - 0.35, 0, 0.12);
  const [, fy] = frente.v(0, cartel + 0.1);
  prisma(m, fx, fz, 1, 0, 0.25, 0.25, fy, fy + 0.2, '#3c4043');

  // Zócalo del hastial: basamento, junta de encofrado y remate con la chapa.
  for (const [s0, s1] of [
    [0, inicio - 0.15],
    [fin + 0.15, primerTramo],
  ]) {
    frente.pano(s0, s1, zocalo - 0.08, zocalo + 0.04, REMATE, 0.05);
    frente.pano(s0, s1, zocalo - 1.95, zocalo - 1.9, JUNTA, 0.02);
    frente.pano(s0, s1, c.suelo(frente.punto(s0)) - 0.3, cota(v.basamento), BASAMENTO, 0.03);
  }
  frente.pano(1.15, 1.35, zocalo - 2.6, zocalo - 0.3, OXIDO, 0.015);

  // Fachada sur: paños de encofrado, hilada alta más oscura, chorretones y basamento.
  const { largo } = fachada;
  fachada.pano(0, largo, zocalo - 1.1, zocalo, HORMIGON_ALTO, 0.015);
  for (let s = 1.25; s < largo; s += 1.25) fachada.pano(s, s + 0.05, cota(v.basamento), zocalo - 1.1, JUNTA, 0.02);
  for (let s = 2.2; s < largo - 1; s += 5.3)
    fachada.pano(s, s + 0.3, zocalo - 2.1 - (s % 1), zocalo - 0.05, OXIDO, 0.025);
  fachada.pano(0, largo, zocalo - 0.08, zocalo + 0.04, REMATE, 0.05);
  fachada.pano(0, largo, [c.suelo(so) - 0.3, c.suelo(se) - 0.3], cota(v.basamento), BASAMENTO, 0.03);

  // Remates blancos del alero, el hastial y las esquinas vistas.
  fachada.pano(0, largo, sur - 0.14, sur + 0.04, REMATE, 0.05);
  for (const f of [este, esteNorte, quebrado])
    f.pano(
      0,
      f.largo,
      [f.cima(0) - 0.14, f.cima(f.largo) - 0.14],
      [f.cima(0) + 0.04, f.cima(f.largo) + 0.04],
      REMATE,
      0.06,
    );
  frente.pano(0, 0.18, zocalo, sur, REMATE, 0.06);
  fachada.pano(largo - 0.18, largo, zocalo, sur, REMATE, 0.06);
  quebrado.pano(quebrado.largo - 0.15, quebrado.largo, zocalo, norte, REMATE, 0.06);

  // Bajantes de las dos esquinas del hastial.
  const bajante = (f: ReturnType<typeof cara>, s: number, abajo: number, arriba: number) => {
    const [x, y0, z] = f.v(s, abajo, 0.14);
    const [, y1] = f.v(s, arriba);
    prisma(m, x, z, 1, 0, 0.16, 0.16, y0, y1, BAJANTE);
  };
  bajante(frente, 0.75, cota(v.basamento) + 1, sur);
  bajante(quebrado, quebrado.largo - 0.3, c.suelo(ne), norte);
}
