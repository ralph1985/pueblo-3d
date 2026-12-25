import { alturaTerreno, pares, type Datos, type Edificio } from '../../datos';
import { transformarEscena } from '../../geografia';
import type { Malla } from '../../mundo/malla';
import { segmentosDePlanta } from '../geometria';
import { ayuntamiento } from './ayuntamiento';
import { CASAS, DESPEJADO } from './casas';
import type { ModeloMunicipal } from '../modelo';
import type { Punto } from './geometria';
import { nave } from './nave';
import { REFERENCIA } from './referencia';
import { torre } from './torre';

const CUERPO = '6185602WK5068N_part1';
const CAMPANARIO = '6185602WK5068N_part2';
const CONSISTORIO = '6183022WK5068S_part1';

// Anillos de pueblo.json. Se cotejan por geometría porque el WFS puede
// renumerar las partes según el recorte de la consulta.
const HUELLAS: Record<string, number[]> = {
  [CUERPO]: [-97.4, -73.2, -97.8, -79.7, -103.1, -79.7, -103.6, -85.2, -114.6, -84.9,
    -114.1, -78.4, -117.4, -78.1, -114.9, -59.7, -108.6, -60, -108.8, -63.4, -96.7, -64.1,
    -96.6, -65.3, -91.1, -65.8, -91.4, -73.6],
  [CAMPANARIO]: [-91.8, -79.8, -97.8, -79.7, -97.4, -73.2, -91.4, -73.6],
  // Esquinas: trasera, portada izquierda, portada derecha, fondo y chaflán.
  [CONSISTORIO]: [-6.2, 99.7, -24.3, 83.9, -31.6, 91.8, -13.3, 108.6, -9.2, 104],
};

function ordenar(contorno: Punto[], ref: Punto[]) {
  if (contorno.length !== ref.length) return;
  const n = contorno.length;
  for (const sentido of [1, -1]) {
    for (let k = 0; k < n; k++) {
      const r = ref.map((_, i) => contorno[(k + n + sentido * i) % n]);
      if (r.every(([x, z], i) => Math.hypot(x - ref[i][0], z - ref[i][1]) < .45)) return r;
    }
  }
}

function dibujar(m: Malla, datos: Datos, edificio: Edificio) {
  if (edificio.huecos?.length) return false as const;
  const aReferencia = transformarEscena(datos.origen, REFERENCIA);
  const aEscena = transformarEscena(REFERENCIA, datos.origen);
  const contorno = pares(edificio.p).map(([x, z]): Punto => {
    const [u, , v] = aReferencia([x, 0, z]);
    return [u, v];
  });
  const coincide = (id: string) => edificio.id === id ? ordenar(contorno, pares(HUELLAS[id])) : undefined;
  const casa = CASAS[edificio.id];
  const vivienda = casa && ordenar(contorno, pares(casa.huella));
  if (casa && !vivienda) return false as const;
  const consistorio = coincide(CONSISTORIO);
  const cuerpo = ordenar(contorno, pares(HUELLAS[CUERPO]));
  const planta = vivienda ?? consistorio ?? cuerpo ?? ordenar(contorno, pares(HUELLAS[CAMPANARIO]));
  if (!planta) return false as const;
  const suelo = ([x, z]: Punto) => {
    const [ex, y, ez] = aEscena([x, 0, z]);
    return alturaTerreno(datos, ex, ez) - y;
  };
  const salientes = vivienda ? casa.dibujar(m, vivienda, suelo) : consistorio ? ayuntamiento(m, planta, suelo) : cuerpo ? nave(m, planta, suelo) : [];
  if (!vivienda && !consistorio && !cuerpo) torre(m, planta, suelo);

  for (let i = 0; i < m.pos.length; i += 3) {
    const [x, y, z] = aEscena([m.pos[i], m.pos[i + 1], m.pos[i + 2]]);
    m.pos[i] = x;
    m.pos[i + 1] = y;
    m.pos[i + 2] = z;
  }
  const plantas = salientes.map(poligono => pares(poligono).flatMap(([x, z]) => {
    const [ex, , ez] = aEscena([x, 0, z]);
    return [ex, ez];
  }));
  return { plantas, segmentos: plantas.flatMap(segmentosDePlanta) };
}

const modelo: ModeloMunicipal = { sinTapias: DESPEJADO, edificios: { [CUERPO]: dibujar, [CAMPANARIO]: dibujar, [CONSISTORIO]: dibujar,
  ...Object.fromEntries(Object.keys(CASAS).map(id => [id, dibujar])) } };
export default modelo;
