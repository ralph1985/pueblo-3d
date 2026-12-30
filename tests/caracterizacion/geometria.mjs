// Resúmenes deterministas de una malla y de sus colisiones.
import { createHash } from 'node:crypto';
import { Color } from 'three';

// Cuantización de 0,0001 (0,1 mm en posiciones; color lineal por debajo de un paso de sRGB).
// El ruido en coma flotante entre versiones de Node ronda 1e-12, así que casi nunca cruza un
// escalón, y los valores escritos con cuatro decimales o menos caen en su centro.
const ESCALA = 1e4;
export const redondear = (v) => Math.round(v * ESCALA) / ESCALA || 0;
export const huella = (valor) => createHash('sha256').update(JSON.stringify(valor)).digest('hex').slice(0, 16);

export function caja(pos) {
  if (!pos.length) return null;
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pos.length; i++) {
    min[i % 3] = Math.min(min[i % 3], pos[i]);
    max[i % 3] = Math.max(max[i % 3], pos[i]);
  }
  return { min: min.map(redondear), max: max.map(redondear) };
}

/** Une varias mallas (la principal y sus detalles) sin tocarlas. */
export function unir(mallas) {
  return Object.fromEntries(['pos', 'col', 'asp'].map((k) => [k, mallas.flatMap((m) => m[k])]));
}

// Triángulos independientes del orden de emisión; se respeta el sentido de cada cara.
function sinOrden({ pos, col, asp }) {
  const triangulos = [];
  for (let t = 0; t < pos.length / 9; t++) {
    const v = [0, 1, 2].map((k) => {
      const n = t * 3 + k;
      return JSON.stringify(
        [pos.slice(n * 3, n * 3 + 3), col.slice(n * 3, n * 3 + 3), asp.slice(n * 4, n * 4 + 4)].map((a) =>
          a.map(redondear),
        ),
      );
    });
    triangulos.push([0, 1, 2].map((k) => v[k] + v[(k + 1) % 3] + v[(k + 2) % 3]).sort()[0]);
  }
  return triangulos.sort();
}

export function resumirMalla(malla) {
  const { pos, col, asp } = malla;
  // Materiales por triángulo (primer vértice): color en sRGB y tipo de aspecto (aparejo.ts).
  const colores = {},
    aspectos = {},
    color = new Color();
  for (let t = 0; t < Math.floor(pos.length / 9); t++) {
    const hex = `#${color.setRGB(col[t * 9], col[t * 9 + 1], col[t * 9 + 2]).getHexString()}`;
    colores[hex] = (colores[hex] ?? 0) + 1;
    const tipo = asp[t * 12 + 2] ?? 0;
    aspectos[tipo] = (aspectos[tipo] ?? 0) + 1;
  }
  return {
    triangulos: pos.length / 9,
    caja: caja(pos),
    huellas: {
      posiciones: huella(pos.map(redondear)),
      colores: huella(col.map(redondear)),
      aspecto: huella(asp.map(redondear)),
      sinOrden: huella(sinOrden(malla)),
    },
    materiales: { colores: Object.fromEntries(Object.entries(colores).sort()), aspectos },
  };
}

export const resumirColisiones = ({ segmentos = [], plantas = [] } = {}) => ({
  segmentos: segmentos.map((s) => s.map(redondear)),
  plantas: plantas.map((p) => p.map(redondear)),
});
