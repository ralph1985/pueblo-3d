/** Punto del plano, en píxeles, con el ancho medido de su texto. */
export type PuntoRotulo = { x: number; y: number; ancho: number };
/** Centro horizontal y línea base del texto. */
export type Rotulo = { x: number; y: number };
type Caja = [x0: number, y0: number, x1: number, y1: number];

const MARGEN = 4,
  SUBE = 11,
  BAJA = 4,
  RADIO = 4,
  PASO = 3;

const seCruzan = (a: Caja, b: Caja) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const entre = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/**
 * Coloca cada rótulo en el hueco libre más cercano a su punto, sin salir del plano ni tapar
 * otros rótulos o puntos. A igual distancia prefiere encima y centrado. Como el primero en
 * colocarse elige mejor, repite adelantando al peor situado y conserva el mejor reparto.
 */
export function colocarRotulos(puntos: PuntoRotulo[], ancho: number, alto: number): Rotulo[] {
  let orden = puntos.map((_, i) => i),
    mejor: Rotulo[] = [],
    minimo = Infinity;
  for (let intento = 0; intento <= puntos.length; intento++) {
    const { rotulos, costes } = repartir(puntos, orden, ancho, alto);
    // Al cuadrado, para que un rótulo muy alejado pese más que varios desvíos pequeños.
    const total = costes.reduce((suma, c) => suma + c * c, 0);
    if (total < minimo || !mejor.length) {
      minimo = total;
      mejor = rotulos;
    }
    const peor = costes.indexOf(Math.max(...costes));
    if (orden[0] === peor) break;
    orden = [peor, ...orden.filter((i) => i !== peor)];
  }
  return mejor;
}

function repartir(puntos: PuntoRotulo[], orden: number[], ancho: number, alto: number) {
  const marcas = puntos.map(({ x, y }): Caja => [x - RADIO, y - RADIO, x + RADIO, y + RADIO]);
  const puestos: Caja[] = [],
    rotulos: Rotulo[] = [],
    costes: number[] = [];
  for (const i of orden) {
    const p = puntos[i],
      medio = p.ancho / 2;
    const ajustarX = (x: number) => entre(x, MARGEN + medio, Math.max(MARGEN + medio, ancho - MARGEN - medio));
    const ajustarY = (y: number) => entre(y, MARGEN + SUBE, Math.max(MARGEN + SUBE, alto - MARGEN - BAJA));
    const caja = (x: number, y: number): Caja => [x - medio - 1.5, y - SUBE, x + medio + 1.5, y + BAJA];
    const lado = medio + RADIO + 2;
    const columnas = [0, lado / 2, -lado / 2, lado, -lado].map((dx) => ajustarX(p.x + dx));
    let mejor: Rotulo = { x: columnas[0], y: ajustarY(p.y - RADIO - BAJA) },
      minimo = Infinity;
    const probar = (x: number, y: number) => {
      const c = caja(x, y);
      const hueco = Math.hypot(Math.max(c[0] - p.x, 0, p.x - c[2]), Math.max(c[1] - p.y, 0, p.y - c[3]));
      // El desvío lateral y quedar debajo solo desempatan entre huecos parecidos.
      const coste = hueco + Math.abs(x - p.x) * 0.02 + (y > p.y ? 1 : 0);
      if (coste >= minimo || marcas.some((m) => seCruzan(c, m)) || puestos.some((o) => seCruzan(c, o))) return;
      minimo = coste;
      mejor = { x, y };
    };
    // A partir de `minimo` ninguna fila más alejada puede mejorar el hueco encontrado.
    for (let d = 0; d <= alto && d < minimo; d += PASO) {
      for (const x of columnas) {
        probar(x, ajustarY(p.y - RADIO - BAJA - d));
        probar(x, ajustarY(p.y + RADIO + SUBE + d));
      }
    }
    for (const x of columnas.slice(3)) for (const dy of [4, 0, 8, -4, 12]) probar(x, ajustarY(p.y + dy));
    puestos.push(caja(mejor.x, mejor.y));
    rotulos[i] = mejor;
    // Sin hueco libre se acepta el solape, con un coste mayor que el de cualquier hueco.
    costes[i] = Number.isFinite(minimo) ? minimo : ancho + alto;
  }
  return { rotulos, costes };
}
