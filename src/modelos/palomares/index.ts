import type { ModeloMunicipal } from '../modelo';
import { fachadaAyuntamiento } from './ayuntamiento/geometria';
import { ficha as ayuntamiento } from './ayuntamiento/ficha';
import { auxiliarPiscina } from './auxiliar-piscina/geometria';
import { ficha as auxiliar } from './auxiliar-piscina/ficha';
import { entornoPlaza } from './complejo/geometria';
import { ficha as complejo } from './complejo/ficha';
import type { FichaModelo } from './ficha';
import { plazaCoso } from './fuente/geometria';
import { ficha as fuente } from './fuente/ficha';
import { ANEXO, CUERPO, dibujar } from './iglesia/geometria';
import { ficha as iglesia } from './iglesia/ficha';
import { naveEste } from './nave-este/geometria';
import { ficha as nave } from './nave-este/ficha';
import { plazaToros } from './plaza-toros/geometria';
import { ficha as toros } from './plaza-toros/ficha';
import { REFERENCIA } from './primitivas';
import sinTapias from './sin-tapias.json';

const [PLAZA_TOROS] = toros.partes;
const [AUXILIAR_PISCINA] = auxiliar.partes;
const [NAVE_ESTE] = nave.partes;

/** Qué ficha responde de cada pieza de `edificios` y de cada elemento. */
export const inmuebles: { ficha: FichaModelo; piezas: string[] }[] = [
  { ficha: iglesia, piezas: [CUERPO, ANEXO] },
  { ficha: toros, piezas: [PLAZA_TOROS] },
  { ficha: auxiliar, piezas: [AUXILIAR_PISCINA] },
  { ficha: nave, piezas: [NAVE_ESTE] },
  { ficha: complejo, piezas: ['complejo'] },
  { ficha: fuente, piezas: ['plazaCoso'] },
  { ficha: ayuntamiento, piezas: ['ayuntamiento'] },
];

const modelo: ModeloMunicipal = {
  // Muros generados que no existen, señalados por Rafa en el modo campo (docs/municipios/palomares.md).
  sinTapias: sinTapias.map((poligono) => ({ poligono, origen: REFERENCIA })),
  elementos: { complejo: entornoPlaza, plazaCoso, ayuntamiento: fachadaAyuntamiento },
  edificios: {
    [PLAZA_TOROS]: plazaToros,
    [AUXILIAR_PISCINA]: auxiliarPiscina,
    [NAVE_ESTE]: naveEste,
    [CUERPO]: (m, datos, edificio) => dibujar(m, datos, edificio, CUERPO),
    [ANEXO]: (m, datos, edificio) => dibujar(m, datos, edificio, ANEXO),
  },
};
export default modelo;
