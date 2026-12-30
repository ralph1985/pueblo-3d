export type ResumenFrames = { frames: number; fps: number; p50: number; p95: number; peor: number; lentos: number };

/** Resume las duraciones de los fotogramas en milisegundos. `lentos` es el porcentaje por debajo de 30 FPS. */
export function resumirFrames(duraciones: readonly number[]): ResumenFrames | null {
  if (!duraciones.length) return null;
  const orden = [...duraciones].sort((a, b) => a - b);
  const total = orden.reduce((s, v) => s + v, 0);
  const percentil = (q: number) => orden[Math.ceil(q * orden.length) - 1];
  const redondear = (v: number) => Math.round(v * 10) / 10;
  return {
    frames: orden.length,
    fps: redondear((orden.length * 1000) / total),
    p50: redondear(percentil(0.5)),
    p95: redondear(percentil(0.95)),
    peor: redondear(orden[orden.length - 1]),
    lentos: redondear((orden.filter((v) => v > 1000 / 30 + 1).length * 100) / orden.length),
  };
}
