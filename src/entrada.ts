import { useSyncExternalStore } from 'react';

export const URL_ = new URLSearchParams(location.search);

export const TACTIL = typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches;
export const CALIDAD_BAJA = URL_.get('calidad') === 'baja';
export const SOMBRAS = !TACTIL && !CALIDAD_BAJA;

export const entrada = {
  yaw: 0, pitch: 0,
  teclas: new Set<string>(),
  joyX: 0, joyY: 0,
  aereo: false,
  rapido: false,
  x: 0, z: 0,
  joy2X: 0, joy2Y: 0,
  ratonX: 0, ratonY: 0,
  reiniciar: false,
  alCambiarModo: () => alternarModoVuelo(),
};

const INCLINACIONES = [0, 15, 25, 35, 45];

type Ui = { dentro: boolean; lugar: string; cargado: boolean; error: string | null; aereo: boolean; mapa: boolean; rapido: boolean; raton: boolean; dron: boolean; modoVuelo: 'acro' | 'nivelado'; camara: number };
let ui: Ui = { dentro: URL_.has('go'), lugar: '', cargado: false, error: null, aereo: false, mapa: false, rapido: false, raton: false, dron: false, modoVuelo: TACTIL ? 'nivelado' : 'acro', camara: 25 };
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
  if (t?.tagName === 'TEXTAREA' || t?.tagName === 'INPUT') return;
  if (MOVIMIENTO.has(e.code)) { entrada.teclas.add(e.code); e.preventDefault(); }
  if (e.code === 'KeyV' && !e.repeat) alternarAereo();
  if (e.code === 'KeyM' && !e.repeat) setUi({ mapa: !ui.mapa });
  if (e.code === 'KeyR' && !e.repeat) { if (ui.dron) entrada.reiniciar = true; else alternarRapido(); }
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
export const ventanaAbierta = () => false;

export function alternarRapido() {
  entrada.rapido = !entrada.rapido;
  setUi({ rapido: entrada.rapido });
}
export function alternarDron() {
  if (!ui.dron && entrada.aereo) alternarAereo();
  setUi({ dron: !ui.dron });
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
  entrada.yaw -= dx * sens;
  entrada.pitch = Math.max(-1.35, Math.min(1.35, entrada.pitch - dy * sens));
}
