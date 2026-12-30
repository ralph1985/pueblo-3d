// Registro de los inmuebles modelados. El orden de `sinTapias` se conserva.
import type { ModeloMunicipal } from '../contrato';
import { consistorio } from './casa-consistorial';
import { ENTRE_VIVIENDAS } from './despejado';
import { iglesia } from './iglesia';
import { integrar, type Inmueble } from './pieza';
import { REFERENCIA } from './referencia';
import { viviendaBalaustrada } from './vivienda-balaustrada';
import { viviendaPatio } from './vivienda-patio';
import { viviendaPorche } from './vivienda-porche';

const inmuebles: Inmueble[] = [iglesia, consistorio, viviendaPorche, viviendaPatio, viviendaBalaustrada];

export const fichas = inmuebles.map((i) => i.ficha);

const despejado = [
  ...viviendaPorche.despejado!,
  ...viviendaPatio.despejado!,
  ...ENTRE_VIVIENDAS,
  ...viviendaBalaustrada.despejado!,
];

const modelo: ModeloMunicipal = {
  sinTapias: despejado.map((poligono) => ({ poligono, origen: REFERENCIA })),
  edificios: Object.fromEntries(
    inmuebles.flatMap(({ ficha, partes }) =>
      Object.entries(partes).map(([id, parte]) => [id, integrar(ficha.origen, parte)]),
    ),
  ),
};
export default modelo;
