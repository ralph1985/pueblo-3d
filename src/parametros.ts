/** Parámetros de la dirección y tipo de dispositivo: no cambian durante la visita. */
export const URL_ = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);

export const TACTIL = typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
/** Notas de corrección, solo con `?notas`. */
export const NOTAS = URL_.has('notas');
/** Modo campo, para fotografiar fachadas, solo con `?campo`. */
export const CAMPO = URL_.has('campo');
/** `?campo=equipo`: los cuatro estados, para quien aprueba las casas. */
export const EQUIPO = URL_.get('campo') === 'equipo';
/** Mediciones para `?perf`. */
export const MEDIR = URL_.has('perf');
