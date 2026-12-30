import { alturaTerreno } from '../../../datos';
import { transformarEscena } from '../../../geografia';
import type { Malla, V3 } from '../../../mundo/malla';
import { ficha } from './ficha';

// Representación esquemática de la fuente central observada en las fotos.
export function plazaCoso(m: Malla, datos: Parameters<typeof alturaTerreno>[0]) {
  const referencia = { lat: ficha.origen.lat, lon: ficha.origen.lon, alt: datos.origen.alt };
  const [cx, , cz] = transformarEscena(referencia, datos.origen)([0, 0, 0]);
  const base = alturaTerreno(datos, cx, cz) + 0.18;
  const punto = (radio: number, angulo: number, y: number): V3 => [
    cx + radio * Math.cos(angulo),
    y,
    cz + radio * Math.sin(angulo),
  ];
  const n = 32;
  const anillo = (rInterior: number, rExterior: number, y: number, color: string) => {
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n,
        b = ((i + 1) * Math.PI * 2) / n;
      m.quad(
        punto(rInterior, a, y),
        punto(rExterior, a, y),
        punto(rExterior, b, y),
        punto(rInterior, b, y),
        color,
        [0, 1, 0],
      );
    }
  };
  const pared = (radio: number, y0: number, y1: number, color: string) => {
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n,
        b = ((i + 1) * Math.PI * 2) / n;
      m.quad(punto(radio, a, y0), punto(radio, b, y0), punto(radio, b, y1), punto(radio, a, y1), color, [
        Math.cos(a),
        0,
        Math.sin(a),
      ]);
    }
  };
  const { radio, altoVaso, altoPilar } = ficha.medidas;
  anillo(1.45, radio.valor, base, '#c2b9a7');
  pared(radio.valor, base - 0.1, base + altoVaso.valor, '#b7ad9b');
  anillo(1.45, radio.valor, base + altoVaso.valor, '#d4ccbb');
  // La fotografía aérea muestra un dibujo claro en forma de estrella.
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    m.tri(
      punto(0.38, a - 0.22, base + 0.39),
      punto(1.25, a, base + 0.39),
      punto(0.38, a + 0.22, base + 0.39),
      '#e6e1d5',
      [0, 1, 0],
    );
  }
  anillo(0.35, 0.7, base + 0.4, '#c8c0af');
  pared(0.42, base + altoVaso.valor, base + altoPilar.valor, '#bdb4a3');
  anillo(0.24, 0.42, base + altoPilar.valor, '#d4ccbb');
}
