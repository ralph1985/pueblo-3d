import { crearAlmacen } from './almacen.ts';
import type { Recorte } from './calidad.ts';
import { readChristmasMode, type ChristmasMode } from './christmas/season.ts';
import { leerHora } from './mundo/hora.ts';
import { MEDIR, TACTIL, URL_ } from './parametros.ts';
import { borrarPreferencias, guardarPreferencias, leerPreferencias, type Preferencias } from './preferencias.ts';
import { readWeather, type WeatherSelection } from './weather/conditions.ts';

/** Efectos que se pueden quitar uno a uno. Con calidad baja no hay ninguno. */
export const EFECTOS = [
  'sombras',
  'oclusion',
  'hierba',
  'nubes',
  'relieve',
  'reflejos',
  'precipitacion',
  'superficies',
] as const;
export type Efecto = (typeof EFECTOS)[number];
/** `automatica` parte de la normal y recorta si el dispositivo va justo. */
export type Calidad = 'automatica' | 'normal' | 'baja';

export type Ajustes = {
  calidad: Calidad;
  /** Hora fija del día, o null para la real. */
  hora: number | null;
  /** Tiempo elegido, o null para la previsión. */
  tiempo: WeatherSelection;
  efectos: Readonly<Record<Efecto, boolean>>;
  /** Decoración de Navidad: en temporada, siempre o nunca. */
  navidad: ChristmasMode;
};

/**
 * Ajustes de partida: `?calidad=`, `?hora=`, `?tiempo=`, `?navidad=` y lo que se quita con `?sin=sombras,hierba,…`.
 * La dirección manda sobre lo recordado.
 */
export function leerAjustes(p: URLSearchParams, guardado: Preferencias = {}): Ajustes {
  const calidad = p.get('calidad'),
    sin = new Set(p.get('sin')?.split(','));
  return {
    calidad: calidad === 'baja' || calidad === 'normal' ? calidad : (guardado.calidad ?? 'automatica'),
    hora: leerHora(p.get('hora')),
    tiempo: readWeather(p.get('tiempo')),
    efectos: Object.fromEntries(
      EFECTOS.map((e) => [e, p.has('sin') ? !sin.has(e) : (guardado.efectos?.[e] ?? true)]),
    ) as Ajustes['efectos'],
    navidad: readChristmasMode(p.get('navidad')) ?? guardado.navidad ?? 'automatica',
  };
}

export const conEfecto = (a: Ajustes, e: Efecto) => a.calidad !== 'baja' && a.efectos[e];

/** Lo que piden los ajustes, antes de que la calidad automática recorte. */
export const recorteBase = (a: Ajustes, tactil: boolean): Recorte => ({
  dpr: a.calidad === 'baja' ? 1 : tactil ? 1.5 : 2,
  sombras: conEfecto(a, 'sombras'),
  oclusion: conEfecto(a, 'oclusion'),
  hierba: conEfecto(a, 'hierba'),
  precipitacion: conEfecto(a, 'precipitacion'),
});

// Al medir no cuenta lo recordado: dos mediciones con el mismo enlace deben ser comparables.
const iniciales = leerAjustes(URL_, MEDIR ? {} : leerPreferencias()),
  base = recorteBase(iniciales, TACTIL);
/** `base` es lo pedido y `recorte`, lo que se dibuja: solo difieren si la calidad automática ha recortado. */
const almacen = crearAlmacen({ ...iniciales, base, recorte: base });
export const getAjustes = almacen.leer,
  useAjustes = almacen.usar;

function aplicar(p: Partial<Ajustes>) {
  // Cambiar solo la hora, el tiempo o la Navidad no deshace lo que haya recortado la calidad automática ni rehace la escena.
  if (!p.calidad && !p.efectos) {
    almacen.poner(p);
    return;
  }
  const base = recorteBase({ ...getAjustes(), ...p }, TACTIL);
  almacen.poner({ ...p, base, recorte: base });
}
/** Cambia ajustes en marcha y recuerda solo lo cambiado. Se parte de lo pedido, sin los recortes que hubiera. */
export function setAjustes(p: Partial<Ajustes>) {
  const { efectos } = getAjustes();
  const cambiados = Object.fromEntries(
    EFECTOS.filter((e) => p.efectos && p.efectos[e] !== efectos[e]).map((e) => [e, p.efectos![e]]),
  );
  if (!MEDIR && (p.calidad || p.navidad || Object.keys(cambiados).length))
    guardarPreferencias({ calidad: p.calidad, efectos: cambiados, navidad: p.navidad });
  aplicar(p);
}
/** Borra lo recordado en este navegador y vuelve a los ajustes de partida. */
export function olvidar() {
  borrarPreferencias();
  aplicar(leerAjustes(URL_));
}
/** Recorte de la calidad automática. */
export const recortar = (recorte: Recorte) => almacen.poner({ recorte });

export const useEfecto = (e: Efecto) => useAjustes((a) => conEfecto(a, e));
export const useCalidadBaja = () => useAjustes((a) => a.calidad === 'baja');
