import { alturaTerreno, caja, pares, type Datos, type Edificio } from '../../datos';
import { transformarEscena } from '../../geografia';
import type { Malla, V3 } from '../../mundo/malla';
import { segmentosDePlanta } from '../geometria';
import type { ModeloMunicipal } from '../modelo';
import { nave } from './nave';
import { local, vertice, type Planta } from './piezas';
import { portada } from './portada';
import { torre } from './torre';
import { PLAZA_TOROS, plazaToros } from './ruedo';
import { fachadaAyuntamiento, plazaCoso } from './coso';
import { AUXILIAR_PISCINA, NAVE_ESTE, auxiliarPiscina, entornoPlaza, naveEste } from './complejo';
import sinTapias from './sin-tapias.json';

const CUERPO = '4323502VK3242S_part1';
const ANEXO = '4323502VK3242S_part2';
const REFERENCIA = { lat: 39.945842, lon: -2.598374, alt: 884.5 };
// Cota aproximada de la envolvente ensayada con el MDSn, en metros sobre REFERENCIA.alt.
const CIMA = 23.842;
const LIMITES = {
  [CUERPO]: [-62.1, -251.5, -10.3, -204.6],
  [ANEXO]: [-47.1, -237.3, -36.9, -227.7],
};

function rectangulo(u: number, v: number, ancho: number, fondo: number): Planta[] {
  return [[u - ancho / 2, v - fondo / 2], [u + ancho / 2, v - fondo / 2],
    [u + ancho / 2, v + fondo / 2], [u - ancho / 2, v + fondo / 2]];
}

function dibujar(m: Malla, datos: Datos, edificio: Edificio, id: keyof typeof LIMITES) {
  const aReferencia = transformarEscena(datos.origen, REFERENCIA);
  const aEscena = transformarEscena(REFERENCIA, datos.origen);
  const puntos = pares(edificio.p).map(([x, z]) => aReferencia([x, 0, z]));
  const { x0, z0, x1, z1 } = caja(puntos.flatMap(([x, , z]) => [x, z]));
  if ([x0, z0, x1, z1].some((v, i) => Math.abs(v - LIMITES[id][i]) > .8)) return false as const;

  const planta = puntos.map(([x, , z]) => local(x, z));
  const desfase = aReferencia([0, 0, 0])[1];
  const base = edificio.h0 + desfase - 1.5;
  nave(m, planta, base, id === ANEXO);
  const volumenes: Planta[][] = [];
  if (id === CUERPO) {
    torre(m, base, edificio.h1 + desfase, CIMA);
    const v = portada(m, planta, (x, z) => {
      const [ex, , ez] = aEscena([x, 0, z]);
      return alturaTerreno(datos, ex, ez) + desfase;
    });
    for (const lado of [-1, 1]) volumenes.push(rectangulo(14 + lado * 3.62, v - .76, 1.31, 1.48));
    volumenes.push(rectangulo(6.45, -3.64 + .42, 1.18, 1.34), rectangulo(15.4, -2.72 + .42, 1.18, 1.34));
  }
  for (let i = 0; i < m.pos.length; i += 3) {
    const p: V3 = [m.pos[i], m.pos[i + 1], m.pos[i + 2]];
    const [x, y, z] = aEscena(p);
    m.pos[i] = x;
    m.pos[i + 1] = y;
    m.pos[i + 2] = z;
  }
  const plantas = volumenes.map(p => p.flatMap(q => {
    const [x, , z] = aEscena(vertice(q, 0));
    return [x, z];
  }));
  return { plantas, segmentos: plantas.flatMap(segmentosDePlanta) };
}

const modelo: ModeloMunicipal = {
  // Muros generados que no existen, señalados por Rafa en el modo campo (docs/municipios/palomares.md).
  sinTapias,
  elementos: (m, d) => { const colisiones = entornoPlaza(m, d); plazaCoso(m, d); fachadaAyuntamiento(m, d); return colisiones; },
  edificios: {
    [PLAZA_TOROS]: plazaToros,
    [AUXILIAR_PISCINA]: auxiliarPiscina,
    [NAVE_ESTE]: naveEste,
    [CUERPO]: (m, datos, edificio) => dibujar(m, datos, edificio, CUERPO),
    [ANEXO]: (m, datos, edificio) => dibujar(m, datos, edificio, ANEXO),
  },
};
export default modelo;
