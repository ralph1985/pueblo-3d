import type { OrigenEscena } from '../../geografia';

/** De dónde sale una medida. `verificada`: medida en una fuente. `estimada`: interpretada o proporcionada a ojo. */
export type Medida = { valor: number; condicion: 'verificada' | 'estimada'; fuente: string };

/** Identidad y evidencia de un inmueble modelado a mano. La geometría vive en los demás archivos de su carpeta. */
export type FichaModelo = {
  id: string; // estable, en minúsculas y con guiones
  nombre: string;
  partes: string[]; // referencias catastrales con su parte; vacío si no tiene
  origen: OrigenEscena; // origen de las coordenadas del modelo
  estado: 'validado' | 'experimental';
  fuentes: Record<string, string>; // clave usada en `Medida.fuente` y descripción pública
  medidas: Record<string, Medida>;
  maxTriangulos: number;
};
