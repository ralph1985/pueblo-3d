import type { ModeloMunicipal } from '../modelo';
import { ayuntamiento as casaConsistorial } from './ayuntamiento/geometria';
import { ficha as ayuntamiento } from './ayuntamiento/ficha';
import { auxiliarPiscina } from './auxiliar-piscina/geometria';
import { ficha as auxiliar } from './auxiliar-piscina/ficha';
import { casetaCementerio, edificioEntrada, recintoCementerio } from './cementerio/geometria';
import { ficha as cementerio } from './cementerio/ficha';
import { entornoPlaza } from './complejo/geometria';
import { ficha as complejo } from './complejo/ficha';
import type { FichaModelo } from './ficha';
import { entornoErmita, ermita } from './ermita/geometria';
import { ficha as fichaErmita } from './ermita/ficha';
import { plazaCoso } from './fuente/geometria';
import { ficha as fuente } from './fuente/ficha';
import { ANEXO, CUERPO, dibujar } from './iglesia/geometria';
import { ficha as iglesia } from './iglesia/ficha';
import { naveCementerio } from './nave-cementerio/geometria';
import { ficha as naveOeste } from './nave-cementerio/ficha';
import { naveEste } from './nave-este/geometria';
import { ficha as nave } from './nave-este/ficha';
import { cerramientoNaves, naveBoveda, naveDosAguas, naveGris, siloEste, siloOeste } from './naves-silos/geometria';
import { ficha as naves } from './naves-silos/ficha';
import { alamedaIglesia, jardinIglesia, parqueArena, parqueNorte, plazaParada } from './parques/geometria';
import { ficha as parques } from './parques/ficha';
import { plazaToros } from './plaza-toros/geometria';
import { ficha as toros } from './plaza-toros/ficha';
import { edificioArcos } from './edificio-arcos/geometria';
import { ficha as fichaEdificioArcos } from './edificio-arcos/ficha';
import { bloqueAmarillo } from './bloque-amarillo/geometria';
import { ficha as fichaBloqueAmarillo } from './bloque-amarillo/ficha';
import { esquinaFarmacia } from './esquina-farmacia/geometria';
import { ficha as fichaEsquinaFarmacia } from './esquina-farmacia/ficha';
import { bloqueBlanco } from './bloque-blanco/geometria';
import { ficha as fichaBloqueBlanco } from './bloque-blanco/ficha';
import { REFERENCIA } from './primitivas';
import sinTapias from './sin-tapias.json';

const [AYUNTAMIENTO] = ayuntamiento.partes;
const [ARCOS_SUR, ARCOS_NORTE] = fichaEdificioArcos.partes;
const [AMARILLO_OESTE, AMARILLO_ESTE, AMARILLO_ALA] = fichaBloqueAmarillo.partes;
const [FARMACIA_CHAFLAN, FARMACIA_SUR] = fichaEsquinaFarmacia.partes;
const [BLOQUE_BLANCO] = fichaBloqueBlanco.partes;
const [PLAZA_TOROS] = toros.partes;
const [AUXILIAR_PISCINA] = auxiliar.partes;
const [NAVE_ESTE] = nave.partes;
const [ERMITA] = fichaErmita.partes;
const [DOS_AGUAS, BOVEDA, GRIS, SILO_OESTE, SILO_ESTE] = naves.partes;
const [NAVE_CEMENTERIO] = naveOeste.partes;
const [CASETA, ENTRADA, RECINTO] = cementerio.partes;

// Tramo de tapia generada que cruza el acceso al portón: el hastial se fotografió desde encima de su línea.
const ACCESO_NAVE = [-421, 68, -417, 72, -406, 57, -410, 54];

// Tramo de tapia generada ante la esquina del reloj del ayuntamiento, que las fotos muestran despejada.
const ESQUINA_AYUNTAMIENTO = [-22, -69.6, -20, -69.6, -19.5, -65.5, -21.5, -65.5];

// Malla generada en el lado de la verja de la ermita.
const VERJA_ERMITA = [-377, 47, -333, 41, -333, 45, -377, 53];

// Tramo generado ante el hastial de la nave de bóveda, que las fotos muestran despejado.
const FRENTE_BOVEDA = [-146, -219.3, -132.2, -227.9, -130.8, -226, -144.6, -217];

// Tapia alta que el generador levanta donde las fotos muestran un murete de piedra.
const CERCA_PARQUE = [
  -157, -14, -147, 2, -148, 7, -160, 16.5, -186, 21, -192.5, 6.5, -190, 6, -184.5, 18, -161, 13.5, -150, 4.5, -149.6, 1,
  -155.5, -13.5,
];

/** Qué ficha responde de cada pieza de `edificios` y de cada elemento. */
export const inmuebles: { ficha: FichaModelo; piezas: string[] }[] = [
  { ficha: fichaEdificioArcos, piezas: [ARCOS_SUR, ARCOS_NORTE] },
  { ficha: fichaBloqueAmarillo, piezas: [AMARILLO_OESTE, AMARILLO_ESTE, AMARILLO_ALA] },
  { ficha: fichaEsquinaFarmacia, piezas: [FARMACIA_CHAFLAN, FARMACIA_SUR] },
  { ficha: fichaBloqueBlanco, piezas: [BLOQUE_BLANCO] },
  { ficha: iglesia, piezas: [CUERPO, ANEXO] },
  { ficha: toros, piezas: [PLAZA_TOROS] },
  { ficha: auxiliar, piezas: [AUXILIAR_PISCINA] },
  { ficha: nave, piezas: [NAVE_ESTE] },
  { ficha: naveOeste, piezas: [NAVE_CEMENTERIO] },
  { ficha: cementerio, piezas: [CASETA, ENTRADA, RECINTO] },
  { ficha: complejo, piezas: ['complejo'] },
  { ficha: fuente, piezas: ['plazaCoso'] },
  { ficha: ayuntamiento, piezas: [AYUNTAMIENTO] },
  { ficha: fichaErmita, piezas: [ERMITA, 'entornoErmita'] },
  { ficha: naves, piezas: [...naves.partes, 'cerramientoNaves'] },
  { ficha: parques, piezas: ['plazaParada', 'parqueArena', 'parqueNorte', 'jardinIglesia', 'alamedaIglesia'] },
];

const modelo: ModeloMunicipal = {
  // Muros generados que no existen, señalados por Rafa en el modo campo (docs/municipios/palomares.md).
  sinTapias: [
    ...sinTapias.map((poligono) => ({ poligono, origen: REFERENCIA })),
    { poligono: ESQUINA_AYUNTAMIENTO, origen: REFERENCIA, pieza: AYUNTAMIENTO },
    { poligono: ACCESO_NAVE, origen: REFERENCIA, pieza: NAVE_CEMENTERIO },
    { poligono: VERJA_ERMITA, origen: REFERENCIA, pieza: 'entornoErmita' },
    { poligono: FRENTE_BOVEDA, origen: REFERENCIA, pieza: BOVEDA },
    { poligono: CERCA_PARQUE, origen: REFERENCIA, pieza: 'parqueArena' },
  ],
  elementos: {
    complejo: entornoPlaza,
    plazaCoso,
    entornoErmita,
    cerramientoNaves,
    plazaParada,
    parqueArena,
    parqueNorte,
    jardinIglesia,
    alamedaIglesia,
  },
  edificios: {
    [ARCOS_SUR]: edificioArcos,
    [ARCOS_NORTE]: edificioArcos,
    [AMARILLO_OESTE]: bloqueAmarillo,
    [AMARILLO_ESTE]: bloqueAmarillo,
    [AMARILLO_ALA]: bloqueAmarillo,
    [FARMACIA_CHAFLAN]: esquinaFarmacia,
    [FARMACIA_SUR]: esquinaFarmacia,
    [BLOQUE_BLANCO]: bloqueBlanco,
    [AYUNTAMIENTO]: casaConsistorial,
    [PLAZA_TOROS]: plazaToros,
    [AUXILIAR_PISCINA]: auxiliarPiscina,
    [NAVE_ESTE]: naveEste,
    [ERMITA]: ermita,
    [DOS_AGUAS]: naveDosAguas,
    [BOVEDA]: naveBoveda,
    [GRIS]: naveGris,
    [SILO_OESTE]: siloOeste,
    [SILO_ESTE]: siloEste,
    [NAVE_CEMENTERIO]: naveCementerio,
    [CASETA]: casetaCementerio,
    [ENTRADA]: edificioEntrada,
    [RECINTO]: recintoCementerio,
    [CUERPO]: (m, datos, edificio) => dibujar(m, datos, edificio, CUERPO),
    [ANEXO]: (m, datos, edificio) => dibujar(m, datos, edificio, ANEXO),
  },
};
export default modelo;
