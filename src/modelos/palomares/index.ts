import type { ModeloMunicipal } from '../modelo';
import { fachadaAyuntamiento } from './ayuntamiento/geometria';
import { ficha as ayuntamiento } from './ayuntamiento/ficha';
import { auxiliarPiscina } from './auxiliar-piscina/geometria';
import { ficha as auxiliar } from './auxiliar-piscina/ficha';
import { casetaCementerio, edificioEntrada, recintoCementerio } from './cementerio/geometria';
import { ficha as cementerio } from './cementerio/ficha';
import { entornoPlaza } from './complejo/geometria';
import { ficha as complejo } from './complejo/ficha';
import type { FichaModelo } from './ficha';
import { plazaCoso } from './fuente/geometria';
import { ficha as fuente } from './fuente/ficha';
import { ANEXO, CUERPO, dibujar } from './iglesia/geometria';
import { ficha as iglesia } from './iglesia/ficha';
import { naveCementerio } from './nave-cementerio/geometria';
import { ficha as naveOeste } from './nave-cementerio/ficha';
import { naveEste } from './nave-este/geometria';
import { ficha as nave } from './nave-este/ficha';
import { plazaToros } from './plaza-toros/geometria';
import { ficha as toros } from './plaza-toros/ficha';
import { REFERENCIA } from './primitivas';
import sinTapias from './sin-tapias.json';

const [PLAZA_TOROS] = toros.partes;
const [AUXILIAR_PISCINA] = auxiliar.partes;
const [NAVE_ESTE] = nave.partes;
const [NAVE_CEMENTERIO] = naveOeste.partes;
const [CASETA, ENTRADA, RECINTO] = cementerio.partes;

// Tramo de tapia generada que cruza el acceso al portón: el hastial se fotografió desde encima de su línea.
const ACCESO_NAVE = [-421, 68, -417, 72, -406, 57, -410, 54];

/** Qué ficha responde de cada pieza de `edificios` y de cada elemento. */
export const inmuebles: { ficha: FichaModelo; piezas: string[] }[] = [
  { ficha: iglesia, piezas: [CUERPO, ANEXO] },
  { ficha: toros, piezas: [PLAZA_TOROS] },
  { ficha: auxiliar, piezas: [AUXILIAR_PISCINA] },
  { ficha: nave, piezas: [NAVE_ESTE] },
  { ficha: naveOeste, piezas: [NAVE_CEMENTERIO] },
  { ficha: cementerio, piezas: [CASETA, ENTRADA, RECINTO] },
  { ficha: complejo, piezas: ['complejo'] },
  { ficha: fuente, piezas: ['plazaCoso'] },
  { ficha: ayuntamiento, piezas: ['ayuntamiento'] },
];

const modelo: ModeloMunicipal = {
  // Muros generados que no existen, señalados por Rafa en el modo campo (docs/municipios/palomares.md).
  sinTapias: [
    ...sinTapias.map((poligono) => ({ poligono, origen: REFERENCIA })),
    { poligono: ACCESO_NAVE, origen: REFERENCIA, pieza: NAVE_CEMENTERIO },
  ],
  elementos: { complejo: entornoPlaza, plazaCoso, ayuntamiento: fachadaAyuntamiento },
  edificios: {
    [PLAZA_TOROS]: plazaToros,
    [AUXILIAR_PISCINA]: auxiliarPiscina,
    [NAVE_ESTE]: naveEste,
    [NAVE_CEMENTERIO]: naveCementerio,
    [CASETA]: casetaCementerio,
    [ENTRADA]: edificioEntrada,
    [RECINTO]: recintoCementerio,
    [CUERPO]: (m, datos, edificio) => dibujar(m, datos, edificio, CUERPO),
    [ANEXO]: (m, datos, edificio) => dibujar(m, datos, edificio, ANEXO),
  },
};
export default modelo;
