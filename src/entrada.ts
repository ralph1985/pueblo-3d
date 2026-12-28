import { useSyncExternalStore } from 'react';
import { Quaternion, Vector3 } from 'three';
import { orientar } from './brujula/orientacion';
import { seguirOrientacion, type ErrorBrujula } from './brujula/seguimiento';
import type { Lectura, Situacion } from './gps/posicion';
import { seguirPosicion, type ErrorGps } from './gps/seguimiento';
import type { Recorte } from './calidad';
import type { Mirada } from './notas';

export const URL_ = new URLSearchParams(location.search);

export const TACTIL = typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
export const CALIDAD_BAJA = URL_.get('calidad') === 'baja';
/** Con `?calidad=normal` o `?calidad=baja` no se ajusta sola. */
export const CALIDAD_AUTOMATICA = !CALIDAD_BAJA && URL_.get('calidad') !== 'normal';
/** Lo que se quita con `?sin=sombras,hierba,…`, para medir cuánto cuesta cada cosa. */
export const SIN = new Set(URL_.get('sin')?.split(','));
export const SOMBRAS = !CALIDAD_BAJA && !SIN.has('sombras');
export const RECORTE_INICIAL: Recorte = { dpr: CALIDAD_BAJA ? 1 : TACTIL ? 1.5 : 2, sombras: SOMBRAS, oclusion: !CALIDAD_BAJA && !SIN.has('oclusion'), hierba: !CALIDAD_BAJA && !SIN.has('hierba') };
/** Notas de corrección, solo con `?notas`. */
export const NOTAS = URL_.has('notas');

export const entrada = {
  yaw: 0, pitch: 0,
  teclas: new Set<string>(),
  joyX: 0, joyY: 0,
  /** Hay un dedo mirando, y si ya se ha usado alguna vez para mirar. */
  mirando: false, sabeMirar: false,
  /** Giro del dedo pendiente: el bucle 3D lo reparte en unos fotogramas para suavizarlo. */
  giroX: 0, giroY: 0,
  aereo: false,
  rapido: false,
  x: 0, z: 0,
  /** Metros sobre la altura normal de los ojos. */
  altura: 0,
  joy2X: 0, joy2Y: 0,
  ratonX: 0, ratonY: 0,
  reiniciar: false,
  lecturaGps: null as Lectura | null,
  /** Hacia dónde apunta el móvil, mientras la brújula está activa. */
  orientacion: null as Quaternion | null,
  alCambiarModo: () => alternarModoVuelo(),
};

const INCLINACIONES = [0, 15, 25, 35, 45];

export type EstadoGps = Situacion | { estado: 'buscando' | ErrorGps };

export type EstadoBrujula = 'buscando' | 'activa' | 'sin-norte' | ErrorBrujula;

type Ui = { dentro: boolean; lugar: string; cargado: boolean; error: string | null; aereo: boolean; mapa: boolean; rapido: boolean; raton: boolean; dron: boolean; modoVuelo: 'acro' | 'nivelado'; camara: number; gps: EstadoGps | null; guiado: boolean; brujula: EstadoBrujula | null; recorte: Recorte; nota: boolean; perdido: boolean; avance: number };
let ui: Ui = { dentro: URL_.has('go'), lugar: '', cargado: false, error: null, aereo: false, mapa: false, rapido: false, raton: false, dron: false, modoVuelo: TACTIL ? 'nivelado' : 'acro', camara: 25, gps: null, guiado: false, brujula: null, recorte: RECORTE_INICIAL, nota: false, perdido: false, avance: 0 };
const oyentes = new Set<() => void>();
export const getUi = () => ui;
export function setUi(p: Partial<Ui>) {
  const n = { ...ui, ...p };
  if ((Object.keys(p) as (keyof Ui)[]).every((k) => n[k] === ui[k])) return;
  ui = n;
  oyentes.forEach((f) => f());
}
export function useUi<T>(sel: (u: Ui) => T): T {
  return useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f); }, () => sel(ui));
}

const MOVIMIENTO = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight']);
addEventListener('keydown', (e) => {
  const t = e.target as HTMLElement | null;
  // En los campos de formulario las teclas son suyas: las flechas cambian la opción del selector.
  if (t?.tagName === 'TEXTAREA' || t?.tagName === 'INPUT' || t?.tagName === 'SELECT') return;
  if (NOTAS && ui.dentro && e.code === 'KeyN' && !e.repeat && !e.ctrlKey && !e.metaKey) { e.preventDefault(); abrirNota(); return; }
  if (ui.nota) return;
  if (MOVIMIENTO.has(e.code)) { entrada.teclas.add(e.code); e.preventDefault(); }
  if (e.code === 'KeyV' && !e.repeat) alternarAereo();
  if (e.code === 'KeyM' && !e.repeat) setUi({ mapa: !ui.mapa });
  if (e.code === 'KeyR' && !e.repeat) { if (ui.dron) entrada.reiniciar = true; else alternarRapido(); }
  if (e.code === 'KeyG' && !e.repeat && !e.ctrlKey && !e.metaKey) alternarGps();
  if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey) alternarDron();
  if (e.code === 'KeyT' && !e.repeat && ui.dron) alternarModoVuelo();
  if (e.code === 'KeyC' && !e.repeat && ui.dron) cambiarCamara();
});
export function capturarRaton() {
  if (TACTIL || document.pointerLockElement) return;
  const c = document.querySelector('canvas');
  try {
    const r = c?.requestPointerLock() as Promise<void> | undefined;
    r?.catch?.(() => {});
  } catch { }
}
/** Con una nota abierta el ratón se suelta a propósito y no se vuelve a la portada. */
export const ventanaAbierta = () => ui.nota;
/** Punto y edificio que se están mirando. Lo pone la escena. */
export const mirada: { leer: (() => Mirada) | null } = { leer: null };
export function abrirNota() {
  entrada.teclas.clear();
  setUi({ nota: true });
  if (document.pointerLockElement) document.exitPointerLock();
}

export function alternarRapido() {
  entrada.rapido = !entrada.rapido;
  setUi({ rapido: entrada.rapido });
}
export function alternarDron() {
  if (!ui.dron && entrada.aereo) alternarAereo();
  if (!ui.dron) { apagarGps(); apagarBrujula(); }
  setUi({ dron: !ui.dron });
}
let detenerGps: (() => void) | null = null;
function apagarGps() {
  detenerGps?.();
  detenerGps = null;
  entrada.lecturaGps = null;
  setUi({ gps: null, guiado: false });
}
export function alternarGps() {
  if (detenerGps) { apagarGps(); return; }
  if (ui.dron) setUi({ dron: false });
  setUi({ gps: { estado: 'buscando' } });
  let fallo = false;
  const detener = seguirPosicion(
    (l) => { entrada.lecturaGps = l; },
    (estado) => { fallo = true; apagarGps(); setUi({ gps: { estado } }); },
  );
  if (fallo) detener(); else detenerGps = detener;
}
let detenerBrujula: (() => void) | null = null;
// Giro horizontal que se suma al sensor: lo corrige el dedo, porque las brújulas se desvían.
let ajuste = 0;
const VERTICAL = new Vector3(0, 1, 0);
function apagarBrujula() {
  detenerBrujula?.();
  detenerBrujula = null;
  entrada.orientacion = null;
  setUi({ brujula: null });
}
export function alternarBrujula() {
  if (detenerBrujula) { apagarBrujula(); return; }
  if (ui.dron) setUi({ dron: false });
  setUi({ brujula: 'buscando' });
  ajuste = 0;
  let fallo = false, conNorte: boolean | undefined;
  const giro = new Quaternion(), movil = new Quaternion();
  const detener = seguirOrientacion(
    (l) => {
      orientar(l.alpha, l.beta, l.gamma, screen.orientation?.angle ?? 0, movil);
      if (conNorte !== l.norte) {
        conNorte = l.norte;
        // Sin norte se parte de donde se estaba mirando.
        const frente = new Vector3(0, 0, -1).applyQuaternion(movil);
        ajuste = l.norte ? 0 : entrada.yaw - Math.atan2(-frente.x, -frente.z);
        setUi({ brujula: l.norte ? 'activa' : 'sin-norte' });
      }
      entrada.orientacion = (entrada.orientacion ?? new Quaternion()).copy(giro.setFromAxisAngle(VERTICAL, ajuste)).multiply(movil);
    },
    (estado) => { fallo = true; apagarBrujula(); setUi({ brujula: estado }); },
  );
  if (fallo) detener(); else detenerBrujula = detener;
}
export function alternarModoVuelo() {
  setUi({ modoVuelo: ui.modoVuelo === 'acro' ? 'nivelado' : 'acro' });
}
export function cambiarCamara() {
  setUi({ camara: INCLINACIONES[(INCLINACIONES.indexOf(ui.camara) + 1) % INCLINACIONES.length] });
}
export function alternarAereo() {
  if (ui.dron) setUi({ dron: false });
  entrada.aereo = !entrada.aereo;
  if (entrada.aereo) entrada.pitch = Math.min(entrada.pitch, -0.55);
  else entrada.pitch = Math.max(entrada.pitch, -0.2);
  setUi({ aereo: entrada.aereo });
}
addEventListener('keyup', (e) => entrada.teclas.delete(e.code));
addEventListener('blur', () => entrada.teclas.clear());

export const SENS_RATON = 0.0022, SENS_DEDO = 0.0055;
export function girar(dx: number, dy: number, sens: number) {
  if (ui.dron) { entrada.ratonX += dx; entrada.ratonY += dy; return; }
  if (entrada.orientacion) { ajuste -= dx * sens; return; }
  entrada.yaw -= dx * sens;
  entrada.pitch = Math.max(-1.35, Math.min(1.35, entrada.pitch - dy * sens));
}
/** Giro con el dedo, algo menor en vertical. Lo aplica `aplicarGiro`. */
export function girarDedo(dx: number, dy: number) { entrada.giroX += dx; entrada.giroY += dy * 0.75; }
export function aplicarGiro(dt: number) {
  if (Math.abs(entrada.giroX) + Math.abs(entrada.giroY) < 0.01) return;
  const k = 1 - Math.exp(-dt * 32), dx = entrada.giroX * k, dy = entrada.giroY * k;
  entrada.giroX -= dx; entrada.giroY -= dy;
  girar(dx, dy, SENS_DEDO);
}
