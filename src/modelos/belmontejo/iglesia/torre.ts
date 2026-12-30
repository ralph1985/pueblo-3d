import { prisma, revolucion } from '../../../mundo/piezas';
import type { Malla, V3 } from '../../../mundo/malla';
import type { Pared } from '../../../mundo/pared';
import { cota } from '../referencia';
import { SILLAR, fachada, faldon, interpolar, vertice, type Altura, type Punto, type Vano } from '../primitivas';
import { ficha } from './ficha';
import { muro } from './muro';

const { medidas } = ficha;
const ALERO = cota(medidas.cotaAleroTorre.valor);
const CIMA = cota(medidas.cotaCumbreraTorre.valor);
const METAL = '#413e36';

function dovelas(m: Malla, p: Pared, v: Vano) {
  const radio = v.ancho / 2,
    arranque = v.cima - radio;
  const en = (a: number, r: number) => p.en(v.centro + Math.cos(a) * r, arranque + Math.sin(a) * r, 0.013);
  const normal: V3 = [p.nx, 0, p.nz];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 8,
      b = ((i + 1) * Math.PI) / 8;
    m.quad(
      en(a, radio),
      en(b, radio),
      en(b, radio + 0.15),
      en(a, radio + 0.15),
      i === 3 || i === 4 ? SILLAR : '#b4a38c',
      normal,
    );
  }
}

function campana(m: Malla, p: Pared, v: Vano, bronce: string) {
  const [x, , z] = p.en(v.centro, 0, -0.38);
  const y = v.pie + 0.2;
  const r = v.ancho * 0.34;
  revolucion(
    m,
    x,
    z,
    [
      [y, r],
      [y + 0.1, r * 0.98],
      [y + 0.28, r * 0.68],
      [y + 0.54, r * 0.55],
      [y + 0.65, r * 0.37],
      [y + 0.69, 0.07],
    ],
    bronce,
    10,
  );
  // Sombra en la boca, visible desde el camino bajo la iglesia.
  revolucion(
    m,
    x,
    z,
    [
      [y + 0.07, 0],
      [y, r],
    ],
    '#2b2621',
    10,
  );
  p.caja(m, v.centro - v.ancho * 0.46, v.centro + v.ancho * 0.46, y + 0.69, y + 0.81, -0.48, -0.28, '#514238');
}

export function torre(m: Malla, planta: Punto[], suelo: Altura) {
  const centro = interpolar(interpolar(planta[0], planta[2], 0.5), interpolar(planta[1], planta[3], 0.5), 0.5);
  const exterior = planta.map((p) => interpolar(centro, p, 1.06));
  const vanoArco = (centro: number): Vano => ({
    centro,
    ancho: medidas.anchoArcoCampanas.valor,
    pie: ALERO - 2.85,
    cima: ALERO - 0.63,
    arco: true,
    fondo: 0.83,
  });
  const cumbrera = [
    vertice(interpolar(centro, interpolar(exterior[0], exterior[1], 0.5), 0.18), CIMA),
    vertice(interpolar(centro, interpolar(exterior[2], exterior[3], 0.5), 0.18), CIMA),
  ];
  planta.forEach((a, i) => {
    const j = (i + 1) % 4,
      b = planta[j],
      p = muro(a, b);
    const [x, , z] = p.en(p.L * 0.54, 0, 0);
    const nivel = suelo([x, z]);
    const arcos = i === 3 ? [vanoArco(p.L * 0.3), vanoArco(p.L * 0.69)] : [];
    const lateral: Vano[] =
      i === 2
        ? [
            {
              centro: p.L * 0.52,
              ancho: 0.56,
              pie: ALERO - 2.15,
              cima: ALERO - 1.23,
              arco: true,
              fondo: 0.37,
            },
          ]
        : [];
    const ventana: Vano = { centro: p.L * 0.57, ancho: 0.76, pie: nivel + 2.1, cima: nivel + 3.04, fondo: 0.26 };
    const saetera: Vano = {
      centro: p.L * 0.5,
      ancho: 0.26,
      pie: ALERO - 4.93,
      cima: ALERO - 4.28,
      arco: true,
    };
    const vanos = i === 3 ? [ventana, saetera, ...arcos] : lateral;
    fachada(
      m,
      p,
      Math.min(suelo(a), suelo(b)) - 2,
      [
        [0, ALERO],
        [p.L, ALERO],
      ],
      vanos,
      '#ac9b83',
    );

    if (i === 3) {
      const { centro, pie, cima, ancho } = ventana;
      p.caja(m, centro - ancho * 0.64, centro + ancho * 0.64, pie - 0.09, pie + 0.03, -0.25, 0.085, SILLAR);
      for (const offset of [-0.25, -0.125, 0, 0.125, 0.25]) {
        p.plano(m, centro + offset - 0.015, centro + offset + 0.015, pie, cima, -0.06, METAL);
      }
      p.plano(m, centro - ancho / 2, centro + ancho / 2, pie + 0.43, pie + 0.46, -0.05, METAL);
      arcos.forEach((v, k) => {
        dovelas(m, p, v);
        campana(m, p, v, k === 0 ? '#646057' : '#77543a');
      });
    }

    // Cornisa corrida estrecha y cubierta de teja a cuatro aguas.
    const da = vertice(exterior[i], ALERO),
      db = vertice(exterior[j], ALERO);
    const normal: V3 = [p.nx, 0, p.nz];
    m.quad(vertice(exterior[i], ALERO - 0.14), vertice(exterior[j], ALERO - 0.14), db, da, SILLAR, normal);
    m.quad(
      vertice(a, ALERO - 0.14),
      vertice(b, ALERO - 0.14),
      vertice(exterior[j], ALERO - 0.14),
      vertice(exterior[i], ALERO - 0.14),
      '#947f67',
      [0, -1, 0],
    );
    if (i % 2 === 0) faldon(m, da, db, cumbrera[i / 2]);
    else {
      faldon(m, da, db, cumbrera[((i + 1) % 4) / 2]);
      faldon(m, da, cumbrera[((i + 1) % 4) / 2], cumbrera[(i - 1) / 2]);
    }
  });
  // Varilla que sobresale en la silueta diurna. El remate no se distingue.
  prisma(m, centro[0], centro[1], 1, 0, 0.045, 0.045, CIMA, CIMA + medidas.altoVarilla.valor, METAL);
}
