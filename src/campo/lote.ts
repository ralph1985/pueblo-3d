/** Metadatos de cada foto del modo campo y del lote que se exporta. */
import { posicionEnEscena, type OrigenEscena } from '../geografia.ts';
import { rumbo, type Punto } from './desvio.ts';
import { FORMATO_RESPUESTAS, type Respuesta } from './respuestas.ts';

export const VERSION_LOTE = 1;

export type Ficha = {
  id: string;
  municipio: string;
  fecha: string;
  referencia: string | null;
  parte: string | null;
  seleccion: 'automatica' | 'tocada' | null;
  ancho: number;
  alto: number;
  nota: string;
  /** Lectura del GPS sin corregir, con su posición en la escena. */
  gps: { lat: number; lon: number; precision: number; x: number; z: number } | null;
  /** Desde dónde se miraba la maqueta, ya con la corrección. */
  posicion: { lat: number; lon: number; x: number; z: number };
  /** Grados desde el norte. `original` es la brújula sin corregir; null si no la había o no daba el norte. */
  rumbo: { original: number | null; corregido: number };
  /** Metros de los ojos sobre el suelo y grados hacia arriba. */
  vista: { altura: number; inclinacion: number };
  /** Cuándo se compartió por correo desde este móvil. No sale en el lote; no consta que llegara. */
  compartida?: string;
  /** La respuesta sobre un muro u otro sitio a la que acompaña. */
  respuesta?: string;
  /** Solo en el lote de un correo que lleva una copia reducida: cómo es la que se queda en el móvil. */
  original?: { ancho: number; alto: number; bytes: number };
};

export const referenciaDe = (parte: string) => parte.split('_part')[0];

/** Metros de la escena a coordenadas: lo contrario de `posicionEnEscena`. */
export function coordenadas(origen: OrigenEscena, x: number, z: number) {
  const [ex, ez] = posicionEnEscena(origen, origen.lat + 1, origen.lon + 1);
  const grados = (n: number) => Math.round(n * 1e7) / 1e7;
  return { lat: grados(origen.lat + z / ez), lon: grados(origen.lon + x / ex) };
}

export type Toma = {
  municipio: string;
  origen: OrigenEscena;
  ancho: number;
  alto: number;
  nota: string;
  parte?: string;
  tocada: boolean;
  respuesta?: string;
  gps: { lat: number; lon: number; precision: number } | null;
  posicion: Punto;
  /** Giro de la cámara y lo que se le ha sumado a la brújula, en radianes; null sin norte. */
  yaw: number;
  ajuste: number | null;
  inclinacion: number;
  altura: number;
};

const dos = (n: number) => Math.round(n * 100) / 100;

export function crearFicha(t: Toma, fecha = new Date(), azar = Math.random()): Ficha {
  const sello = fecha.toISOString().replace(/\D/g, '').slice(0, 17);
  const [x, z] = t.posicion;
  const lectura = t.gps && posicionEnEscena(t.origen, t.gps.lat, t.gps.lon);
  return {
    id: `${sello}-${Math.floor(azar * 0x10000)
      .toString(16)
      .padStart(4, '0')}`,
    municipio: t.municipio,
    fecha: fecha.toISOString(),
    referencia: t.parte ? referenciaDe(t.parte) : null,
    parte: t.parte ?? null,
    seleccion: t.parte ? (t.tocada ? 'tocada' : 'automatica') : null,
    ancho: t.ancho,
    alto: t.alto,
    nota: t.nota.trim(),
    ...(t.respuesta && { respuesta: t.respuesta }),
    gps: t.gps && lectura ? { ...t.gps, x: dos(lectura[0]), z: dos(lectura[1]) } : null,
    posicion: { ...coordenadas(t.origen, x, z), x: dos(x), z: dos(z) },
    rumbo: { original: t.ajuste === null ? null : rumbo(t.yaw - t.ajuste), corregido: rumbo(t.yaw) },
    vista: { altura: dos(t.altura), inclinacion: Math.round((t.inclinacion * 1800) / Math.PI) / 10 },
  };
}

export const archivoDe = (f: Ficha) => `fotos/${f.id}${f.parte ? `-${f.parte.replace(/[^\w-]/g, '_')}` : ''}.jpg`;

/** `sueltas`: las fotos van como adjuntos sueltos, sin carpeta. `colaborador`: quien ha pedido salir en los créditos. */
export function documentoLote(
  municipio: string,
  origen: OrigenEscena,
  fichas: Ficha[],
  fecha = new Date(),
  sueltas = false,
  respuestas: Respuesta[] = [],
  colaborador = '',
) {
  return {
    version: VERSION_LOTE,
    tipo: 'pueblo-3d/lote-campo',
    municipio,
    exportado: fecha.toISOString(),
    origen: { lat: origen.lat, lon: origen.lon, alt: origen.alt },
    ...(colaborador && { colaborador: { nombre: colaborador, permiso: true, fecha: fecha.toISOString() } }),
    ...(respuestas.length && {
      formatoRespuestas: FORMATO_RESPUESTAS,
      respuestas: respuestas.map(({ compartida: _, ...r }) => r),
    }),
    fotos: fichas.map(({ compartida: _, ...f }) => ({
      archivo: sueltas ? archivoDe(f).slice('fotos/'.length) : archivoDe(f),
      ...f,
    })),
  };
}
