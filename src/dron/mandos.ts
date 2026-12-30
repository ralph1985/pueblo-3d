import { entrada } from '../entrada';
import type { ModoVuelo, Palancas } from './fisica';

const MUERTA = 0.08;
const zona = (v: number) => (Math.abs(v) < MUERTA ? 0 : (v - Math.sign(v) * MUERTA) / (1 - MUERTA));
/** Suaviza el centro de la palanca; `lineal` es la parte proporcional de la respuesta. */
const curva = (v: number, lineal = 0.35) => v * lineal + v * v * v * (1 - lineal);
/** En acro el stick derecho manda velocidad de giro: se recorta el máximo y se suaviza más el centro. */
const ACRO_TOPE = 0.6,
  ACRO_LINEAL = 0.25;
const tope = (v: number) => Math.max(-1, Math.min(1, v));

const teclado: Palancas = { gas: 0, guinada: 0, cabeceo: 0, alabeo: 0 };
let botones: boolean[] = [];

/** Mando conectado con reparto estándar (Mode 2): izquierda gas y guiñada, derecha cabeceo y alabeo. */
export function leerMando() {
  const mando = navigator.getGamepads?.().find((g) => g?.connected && g.axes.length >= 4);
  if (!mando) {
    botones = [];
    return null;
  }
  const antes = botones;
  botones = mando.buttons.map((b) => b.pressed);
  const pulsado = (i: number) => botones[i] && !antes[i];
  return {
    gas: zona(-mando.axes[1]),
    guinada: zona(mando.axes[0]),
    cabeceo: zona(-mando.axes[3]),
    alabeo: zona(mando.axes[2]),
    reiniciar: pulsado(0),
    /** Solo lo usa el coche radiocontrol: botón B o gatillo izquierdo. */
    freno: !!(botones[1] || botones[6]),
    cambiarModo: pulsado(3),
  };
}

export function leerPalancas(dt: number, modo: ModoVuelo) {
  const t = entrada.teclas;
  const eje = (mas: string, menos: string) => (t.has(mas) ? 1 : 0) - (t.has(menos) ? 1 : 0);
  const prisa = t.has('ShiftLeft') || t.has('ShiftRight');
  // Una tecla es todo o nada: se recorta el recorrido y se entra en rampa.
  const meta: Palancas = {
    gas: eje('KeyW', 'KeyS') * (t.has('KeyW') && !prisa ? 0.45 : 1),
    guinada: eje('KeyD', 'KeyA') * 0.55,
    cabeceo: eje('ArrowUp', 'ArrowDown') * (prisa ? 0.8 : 0.45),
    alabeo: eje('ArrowRight', 'ArrowLeft') * (prisa ? 0.8 : 0.45),
  };
  const rampa = Math.min(1, dt * 10);
  for (const k of Object.keys(meta) as (keyof Palancas)[]) teclado[k] += (meta[k] - teclado[k]) * rampa;

  const mando = leerMando();
  // Sticks táctiles: en pantalla, arriba es negativo.
  const suma = (k: keyof Palancas, tactil: number, max = 1, lineal?: number) =>
    tope(teclado[k] + max * curva(tope((mando?.[k] ?? 0) + tactil), lineal));
  const derecho = modo === 'acro' ? ([ACRO_TOPE, ACRO_LINEAL] as const) : ([] as const);
  const palancas: Palancas = {
    gas: suma('gas', -entrada.joyY),
    guinada: suma('guinada', entrada.joyX),
    cabeceo: suma('cabeceo', -entrada.joy2Y, ...derecho),
    alabeo: suma('alabeo', entrada.joy2X, ...derecho),
  };
  const r = {
    palancas,
    ratonX: entrada.ratonX,
    ratonY: entrada.ratonY,
    reiniciar: entrada.reiniciar || !!mando?.reiniciar,
  };
  entrada.ratonX = entrada.ratonY = 0;
  entrada.reiniciar = false;
  if (mando?.cambiarModo) entrada.alCambiarModo();
  leerPalancas.ultimoGas = palancas.gas;
  return r;
}
leerPalancas.ultimoGas = 0;

export function soltarMandos() {
  teclado.gas = teclado.guinada = teclado.cabeceo = teclado.alabeo = 0;
  entrada.joyX = entrada.joyY = entrada.joy2X = entrada.joy2Y = entrada.ratonX = entrada.ratonY = 0;
  entrada.reiniciar = false;
  leerPalancas.ultimoGas = 0;
}
