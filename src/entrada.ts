import { Quaternion, Vector3 } from 'three';
import { crearAlmacen } from './almacen';
import { orientar } from './brujula/orientacion';
import { seguirOrientacion, type ErrorBrujula } from './brujula/seguimiento';
import type { Lectura, Situacion } from './gps/posicion';
import { seguirPosicion, type ErrorGps } from './gps/seguimiento';
import type { Mirada } from './notas';
import { CAMPO, MEDIR, NOTAS, TACTIL, URL_ } from './parametros';
import { recordarTutorial, tutorialVisto } from './preferencias';

export const EYE_HEIGHT = 1.65;

export const entrada = {
  yaw: 0,
  pitch: 0,
  teclas: new Set<string>(),
  joyX: 0,
  joyY: 0,
  /** Hay un dedo mirando, y si ya se ha usado alguna vez para mirar. */
  mirando: false,
  sabeMirar: false,
  /** Giro del dedo pendiente: el bucle 3D lo reparte en unos fotogramas para suavizarlo. */
  giroX: 0,
  giroY: 0,
  aereo: false,
  rapido: false,
  x: 0,
  z: 0,
  /** Metros sobre la altura normal de los ojos. */
  altura: 0,
  medirPaseo: false,
  metrosEstadisticas: 0,
  joy2X: 0,
  joy2Y: 0,
  ratonX: 0,
  ratonY: 0,
  reiniciar: false,
  /** Los pedales táctiles del coche, pisados. */
  gas: false,
  freno: false,
  lecturaGps: null as Lectura | null,
  /** Hacia dónde apunta el móvil, mientras la brújula está activa. */
  orientacion: null as Quaternion | null,
  /** Corrección a mano sobre el destino del GPS, en el modo campo. */
  corregir: null as ((gps: [number, number], dt: number) => [number, number]) | null,
  /** Capa que pinta el plano encima de los edificios: recibe la escala y el origen en pantalla, en metros de escena. */
  capa: null as ((g: CanvasRenderingContext2D, esc: number, ox: number, oz: number) => void) | null,
  /** Metros de ancho del plano grande cuando no enseña el pueblo entero. */
  planoAncho: null as number | null,
  /** Sin nombres de sitios en el plano grande, para que no tapen la capa. */
  planoSinNombres: false,
  /** Mientras se señala una casa, tocar el plano grande la elige en vez de solo cerrarlo. */
  alTocarPlano: null as ((x: number, z: number) => void) | null,
  alCambiarModo: () => alternarModoVuelo(),
};

export const INCLINACIONES = [0, 15, 25, 35, 45];

export type EstadoGps = Situacion | { estado: 'buscando' | ErrorGps };

export type EstadoBrujula = 'buscando' | 'activa' | 'sin-norte' | ErrorBrujula;

type Ui = {
  dentro: boolean;
  lugar: string;
  cargado: boolean;
  error: string | null;
  aereo: boolean;
  mapa: boolean;
  rapido: boolean;
  raton: boolean;
  dron: boolean;
  /** Conduciendo el coche radiocontrol. */
  coche: boolean;
  /** La vista del coche se elige aparte de la del dron: se empieza viéndolo desde fuera. */
  vistaCoche: 'dentro' | 'fuera';
  modoVuelo: 'acro' | 'nivelado';
  camara: number;
  /** Desde dónde se ve el vehículo que se maneja. No se recuerda entre visitas, como el resto del vuelo. */
  vista: 'dentro' | 'fuera';
  gps: EstadoGps | null;
  gpsUsado: boolean;
  guiado: boolean;
  brujula: EstadoBrujula | null;
  nota: boolean;
  panel: boolean;
  presencia: boolean;
  excluir: boolean;
  tutorial: boolean;
  perdido: boolean;
  avance: number;
};
const almacen = crearAlmacen<Ui>({
  dentro: URL_.has('go'),
  lugar: '',
  cargado: false,
  error: null,
  aereo: false,
  mapa: false,
  rapido: false,
  raton: false,
  dron: false,
  coche: false,
  vistaCoche: 'fuera',
  modoVuelo: TACTIL ? 'nivelado' : 'acro',
  camara: 25,
  vista: 'dentro',
  gps: null,
  gpsUsado: false,
  guiado: false,
  brujula: null,
  nota: false,
  panel: false,
  presencia: false,
  excluir: false,
  tutorial: false,
  perdido: false,
  avance: 0,
});
export const getUi = almacen.leer,
  setUi = almacen.poner,
  useUi = almacen.usar,
  subscribeUi = almacen.suscribir;

const MOVIMIENTO = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
]);
addEventListener('keydown', (e) => {
  if (getUi().presencia) return;
  const t = e.target as HTMLElement | null;
  // En los campos de formulario las teclas son suyas: las flechas cambian la opción del selector.
  if (t?.tagName === 'TEXTAREA' || t?.tagName === 'INPUT' || t?.tagName === 'SELECT') return;
  if (NOTAS && getUi().dentro && e.code === 'KeyN' && !e.repeat && !e.ctrlKey && !e.metaKey) {
    e.preventDefault();
    abrirNota();
    return;
  }
  if (getUi().nota) return;
  if (e.code === 'KeyO' && getUi().dentro && !e.repeat && !e.ctrlKey && !e.metaKey) {
    if (getUi().panel) cerrarPanel();
    else abrirPanel();
    return;
  }
  if (getUi().panel && MOVIMIENTO.has(e.code)) return;
  // El freno del coche. En un botón enfocado con el teclado, el espacio sigue siendo suyo.
  if (e.code === 'Space' && getUi().coche && !getUi().panel && !t?.matches?.('button:focus-visible, a:focus-visible')) {
    entrada.teclas.add(e.code);
    e.preventDefault();
  }
  if (MOVIMIENTO.has(e.code)) {
    entrada.teclas.add(e.code);
    e.preventDefault();
  }
  if (e.code === 'KeyV' && !e.repeat) alternarAereo();
  if (e.code === 'KeyM' && !e.repeat) setUi({ mapa: !getUi().mapa, panel: false });
  if (e.code === 'KeyR' && !e.repeat) {
    if (getUi().dron || getUi().coche) entrada.reiniciar = true;
    else alternarRapido();
  }
  if (e.code === 'KeyG' && !e.repeat && !e.ctrlKey && !e.metaKey) alternarGps();
  if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey) alternarDron();
  if (e.code === 'KeyK' && !e.repeat && !e.ctrlKey && !e.metaKey && getUi().dentro) alternarCoche();
  if (e.code === 'KeyT' && !e.repeat && getUi().dron) alternarModoVuelo();
  if (e.code === 'KeyC' && !e.repeat && getUi().dron) cambiarCamara();
  if (e.code === 'KeyX' && !e.repeat && !e.ctrlKey && !e.metaKey && (getUi().dron || getUi().coche)) alternarVista();
});
export function capturarRaton() {
  if (TACTIL || document.pointerLockElement) return;
  const c = document.querySelector('canvas');
  try {
    const r = c?.requestPointerLock() as Promise<void> | undefined;
    r?.catch?.(() => {});
  } catch {
    /* Sin captura del ratón se sigue igual. */
  }
}
/** Con una nota o los ajustes abiertos, el ratón se suelta a propósito y no se vuelve a la portada. */
export const ventanaAbierta = () => {
  const { nota, panel, presencia, excluir } = getUi();
  return nota || panel || presencia || excluir;
};
/** Punto y edificio que se están mirando. Lo pone la escena. */
export const mirada: { leer: ((x?: number, y?: number) => Mirada) | null } = { leer: null };
export function abrirNota() {
  entrada.teclas.clear();
  setUi({ nota: true });
  if (document.pointerLockElement) document.exitPointerLock();
}

export function abrirPanel() {
  entrada.teclas.clear();
  setUi({ panel: true, mapa: false, excluir: false });
  if (document.pointerLockElement) document.exitPointerLock();
}
export const cerrarPanel = () => setUi({ panel: false });

export function abrirPresencia() {
  entrada.teclas.clear();
  setUi({ presencia: true, panel: false });
  if (document.pointerLockElement) document.exitPointerLock();
}
export const cerrarPresencia = () => setUi({ presencia: false });
/** Abre «No quiero que salga mi casa», con la maqueta a la vista para señalarla. */
export function abrirExcluir() {
  entrada.teclas.clear();
  setUi({ panel: false, mapa: false, excluir: true });
}

/** Repite el tutorial, que se explica andando: el dron, el GPS y la brújula moverían la vista por su cuenta. */
export function verTutorial() {
  volverALaCalle();
  apagarGps();
  apagarBrujula();
  setUi({ panel: false, excluir: false, tutorial: true });
}
/** Al terminarlo o saltarlo no vuelve a salir solo. */
export function cerrarTutorial() {
  recordarTutorial();
  setUi({ tutorial: false });
}
/** Entra desde la portada, con el tutorial la primera vez o si quedó a medias. No al medir, corregir o venir de un enlace directo. */
export const entrar = () =>
  setUi({ dentro: true, tutorial: getUi().tutorial || !(tutorialVisto() || MEDIR || NOTAS || URL_.has('go')) });

/** Deja la vista aérea, el dron o el coche. */
export function volverALaCalle() {
  if (getUi().coche) alternarCoche();
  else if (getUi().dron) alternarDron();
  else if (entrada.aereo) alternarAereo();
}
export function alternarRapido() {
  entrada.rapido = !entrada.rapido;
  setUi({ rapido: entrada.rapido });
}
export function alternarDron() {
  if (!getUi().dron && entrada.aereo) alternarAereo();
  if (!getUi().dron) {
    apagarGps();
    apagarBrujula();
  }
  setUi({ dron: !getUi().dron, coche: false });
}
/** El coche no convive con el dron, la vista aérea, la ubicación, la brújula ni el modo campo. */
export function alternarCoche() {
  if (CAMPO) return;
  if (!getUi().coche) {
    volverALaCalle();
    apagarGps();
    apagarBrujula();
  }
  // Lo que se estuviera pulsando era de otro modo.
  entrada.joyX = entrada.joyY = entrada.joy2X = entrada.joy2Y = 0;
  entrada.reiniciar = entrada.gas = entrada.freno = false;
  setUi({ coche: !getUi().coche });
}
let detenerGps: (() => void) | null = null;
function apagarGps() {
  detenerGps?.();
  detenerGps = null;
  entrada.lecturaGps = null;
  setUi({ gps: null, guiado: false });
}
export function alternarGps() {
  if (detenerGps) {
    apagarGps();
    return;
  }
  if (getUi().dron || getUi().coche) setUi({ dron: false, coche: false });
  setUi({ gps: { estado: 'buscando' }, gpsUsado: true });
  let fallo = false;
  const detener = seguirPosicion(
    (l) => {
      entrada.lecturaGps = l;
    },
    (estado) => {
      fallo = true;
      apagarGps();
      setUi({ gps: { estado } });
    },
  );
  if (fallo) detener();
  else detenerGps = detener;
}
let detenerBrujula: (() => void) | null = null;
// Giro horizontal que se suma al sensor: lo corrige el dedo, porque las brújulas se desvían.
let ajuste = 0,
  ajusteInicial = 0;
/** Lo que se le está sumando a la brújula, en radianes. */
export const ajusteBrujula = () => ajuste;
/**
 * La maqueta sigue al móvil y sabe dónde está el norte. Sin eso, lo que hay en el centro de la vista no es lo que
 * enfoca la cámara. Un giro con el dedo no basta: la persona puede girar después sin que la vista se entere.
 */
export const rumboFiable = () => !!entrada.orientacion && getUi().brujula === 'activa';
/** Deshace la corrección hecha con el dedo. */
export const centrarBrujula = () => {
  ajuste = ajusteInicial;
};
const VERTICAL = new Vector3(0, 1, 0);
function apagarBrujula() {
  detenerBrujula?.();
  detenerBrujula = null;
  entrada.orientacion = null;
  setUi({ brujula: null });
}
export function alternarBrujula() {
  if (detenerBrujula) {
    apagarBrujula();
    return;
  }
  if (getUi().dron || getUi().coche) setUi({ dron: false, coche: false });
  setUi({ brujula: 'buscando' });
  ajuste = 0;
  let fallo = false,
    conNorte: boolean | undefined;
  const giro = new Quaternion(),
    movil = new Quaternion();
  const detener = seguirOrientacion(
    (l) => {
      orientar(l.alpha, l.beta, l.gamma, screen.orientation?.angle ?? 0, movil);
      if (conNorte !== l.norte) {
        conNorte = l.norte;
        // Sin norte se parte de donde se estaba mirando.
        const frente = new Vector3(0, 0, -1).applyQuaternion(movil);
        ajuste = ajusteInicial = l.norte ? 0 : entrada.yaw - Math.atan2(-frente.x, -frente.z);
        setUi({ brujula: l.norte ? 'activa' : 'sin-norte' });
      }
      entrada.orientacion = (entrada.orientacion ?? new Quaternion())
        .copy(giro.setFromAxisAngle(VERTICAL, ajuste))
        .multiply(movil);
    },
    (estado) => {
      fallo = true;
      apagarBrujula();
      setUi({ brujula: estado });
    },
  );
  if (fallo) detener();
  else detenerBrujula = detener;
}
export function alternarModoVuelo() {
  setUi({ modoVuelo: getUi().modoVuelo === 'acro' ? 'nivelado' : 'acro' });
}
export function cambiarCamara() {
  setUi({ camara: INCLINACIONES[(INCLINACIONES.indexOf(getUi().camara) + 1) % INCLINACIONES.length] });
}
export function alternarVista() {
  const otra = (v: 'dentro' | 'fuera') => (v === 'dentro' ? 'fuera' : 'dentro');
  if (getUi().coche) setUi({ vistaCoche: otra(getUi().vistaCoche) });
  else setUi({ vista: otra(getUi().vista) });
}
export function alternarAereo() {
  if (getUi().dron || getUi().coche) setUi({ dron: false, coche: false });
  entrada.aereo = !entrada.aereo;
  if (entrada.aereo) entrada.pitch = Math.min(entrada.pitch, -0.55);
  else entrada.pitch = Math.max(entrada.pitch, -0.2);
  setUi({ aereo: entrada.aereo });
}
addEventListener('keyup', (e) => {
  // Si no, al soltar el freno se pulsaría el botón que tuviera el foco.
  if (e.code === 'Space' && entrada.teclas.has(e.code)) e.preventDefault();
  entrada.teclas.delete(e.code);
});
addEventListener('blur', () => entrada.teclas.clear());

export const SENS_RATON = 0.0022,
  SENS_DEDO = 0.0055;
export function girar(dx: number, dy: number, sens: number) {
  // En el coche la cámara va con él.
  if (getUi().coche) return;
  if (getUi().dron) {
    entrada.ratonX += dx;
    entrada.ratonY += dy;
    return;
  }
  if (entrada.orientacion) {
    ajuste -= dx * sens;
    return;
  }
  entrada.yaw -= dx * sens;
  entrada.pitch = Math.max(-1.35, Math.min(1.35, entrada.pitch - dy * sens));
}
/** Giro con el dedo, algo menor en vertical. Lo aplica `aplicarGiro`. */
export function girarDedo(dx: number, dy: number) {
  entrada.giroX += dx;
  entrada.giroY += dy * 0.75;
}
export function aplicarGiro(dt: number) {
  if (Math.abs(entrada.giroX) + Math.abs(entrada.giroY) < 0.01) return;
  const k = 1 - Math.exp(-dt * 32),
    dx = entrada.giroX * k,
    dy = entrada.giroY * k;
  entrada.giroX -= dx;
  entrada.giroY -= dy;
  girar(dx, dy, SENS_DEDO);
}
