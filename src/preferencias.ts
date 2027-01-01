import type { Ajustes, Calidad, Efecto } from './ajustes.ts';
import { readChristmasMode, type ChristmasMode } from './christmas/season.ts';

/** Lo que se recuerda en este navegador. La hora no: al volver siempre es la real. */
export type Preferencias = { calidad?: Calidad; efectos?: Partial<Ajustes['efectos']>; navidad?: ChristmasMode };
type Almacen = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const AJUSTES = 'pueblo-ajustes',
  TUTORIAL = 'pueblo-tutorial',
  MIRA = 'pueblo-mira',
  ENVIO = 'pueblo-campo-envio',
  CAMPO_TUTORIAL = 'pueblo-campo-tutorial',
  COLABORADOR = 'pueblo-campo-colaborador',
  RESIDENT_PRESENCE = 'pueblo-presencia',
  SHARED_POSITION = 'pueblo-posicion-compartida',
  VIEWER_ANALYTICS = 'pueblo-estadisticas';

export const remembersPresence = () => probar((storage) => storage.getItem(RESIDENT_PRESENCE) === '1', false);
export const rememberPresence = (active: boolean) =>
  probar(
    (storage) => (active ? storage.setItem(RESIDENT_PRESENCE, '1') : storage.removeItem(RESIDENT_PRESENCE)),
    undefined,
  );

export const remembersSharedPosition = () => probar((storage) => storage.getItem(SHARED_POSITION) === '1', false);
export const rememberSharedPosition = (active: boolean) =>
  probar(
    (storage) => (active ? storage.setItem(SHARED_POSITION, '1') : storage.removeItem(SHARED_POSITION)),
    undefined,
  );

export const remembersAnalytics = () => probar((storage) => storage.getItem(VIEWER_ANALYTICS) === '1', false);
export const rememberAnalytics = (active: boolean) =>
  probar(
    (storage) => (active ? storage.setItem(VIEWER_ANALYTICS, '1') : storage.removeItem(VIEWER_ANALYTICS)),
    undefined,
  );

/** Con el almacenamiento bloqueado o en navegación privada, el visor funciona igual pero no recuerda. */
const probar = <T>(f: (a: Almacen) => T, siFalla: T, almacen?: Almacen): T => {
  try {
    return f(almacen ?? localStorage);
  } catch {
    return siFalla;
  }
};

export const leerPreferencias = (almacen?: Almacen): Preferencias =>
  probar<Preferencias>(
    (a) => {
      const p = JSON.parse(a.getItem(AJUSTES) ?? '{}');
      const navidad = readChristmasMode(p?.navidad);
      return {
        calidad: ['automatica', 'normal', 'baja'].includes(p?.calidad) ? p.calidad : undefined,
        efectos: Object.fromEntries(
          Object.entries(p?.efectos ?? {}).filter(([, v]) => typeof v === 'boolean'),
        ) as Partial<Record<Efecto, boolean>>,
        ...(navidad && { navidad }),
      };
    },
    {},
    almacen,
  );

/** Añade lo cambiado a lo que ya se recordaba. */
export const guardarPreferencias = (p: Preferencias, almacen?: Almacen) => {
  const previas = leerPreferencias(almacen);
  probar(
    (a) =>
      a.setItem(
        AJUSTES,
        JSON.stringify({
          calidad: p.calidad ?? previas.calidad,
          efectos: { ...previas.efectos, ...p.efectos },
          navidad: p.navidad ?? previas.navidad,
        }),
      ),
    undefined,
    almacen,
  );
};

export const tutorialVisto = (almacen?: Almacen) => probar((a) => a.getItem(TUTORIAL) === '1', false, almacen);
export const recordarTutorial = (almacen?: Almacen) => probar((a) => a.setItem(TUTORIAL, '1'), undefined, almacen);

/** Los dos tutoriales del modo campo: con cámara y solo de muros. Cada uno se recuerda por separado. */
export type Recorrido = 'camara' | 'muros';
const recorridos = (a: Almacen) => (a.getItem(CAMPO_TUTORIAL) ?? '').split(' ').filter(Boolean);
export const recorridoVisto = (r: Recorrido, almacen?: Almacen) =>
  probar((a) => recorridos(a).includes(r), false, almacen);
export const recordarRecorrido = (r: Recorrido, almacen?: Almacen) =>
  probar((a) => a.setItem(CAMPO_TUTORIAL, [...new Set([...recorridos(a), r])].join(' ')), undefined, almacen);

/** Ya se ha mirado alguna vez con el otro dedo: sobra la ayuda de un solo pulgar. */
export const sabeMirar = (almacen?: Almacen) => probar((a) => a.getItem(MIRA) === '1', false, almacen);
export const recordarMira = (almacen?: Almacen) => probar((a) => a.setItem(MIRA, '1'), undefined, almacen);

/**
 * Ya se han aceptado las condiciones para enviar fotos. El valor es su versión: al cambiarlas se sube y vuelven
 * a verse. La 2 es la de los mayores de 18 años.
 */
const CONDICIONES = '2';
export const envioAceptado = (almacen?: Almacen) => probar((a) => a.getItem(ENVIO) === CONDICIONES, false, almacen);
export const aceptarEnvio = (almacen?: Almacen) => probar((a) => a.setItem(ENVIO, CONDICIONES), undefined, almacen);

/** El nombre para los créditos. Que haya algo guardado, aunque sea vacío, es que la casilla está marcada; `null`, que no. */
export const leerColaborador = (almacen?: Almacen) => probar((a) => a.getItem(COLABORADOR), null, almacen);
export const guardarColaborador = (nombre: string | null, almacen?: Almacen) =>
  probar((a) => (nombre === null ? a.removeItem(COLABORADOR) : a.setItem(COLABORADOR, nombre)), undefined, almacen);

/** Olvida todo lo anterior. Las notas de corrección son trabajo de quien las escribe y no se tocan. */
export const borrarPreferencias = (almacen?: Almacen) =>
  probar(
    (a) =>
      [
        AJUSTES,
        TUTORIAL,
        MIRA,
        ENVIO,
        CAMPO_TUTORIAL,
        COLABORADOR,
        RESIDENT_PRESENCE,
        SHARED_POSITION,
        VIEWER_ANALYTICS,
      ].forEach((k) => a.removeItem(k)),
    undefined,
    almacen,
  );
