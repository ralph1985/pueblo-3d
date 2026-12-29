// Capturas con cámara y condiciones fijas, para comparar un inmueble antes y después de cambiarlo.
import type { Page } from '@playwright/test';
import type { Camara } from '../capturas/vistas.mjs';

export type Condiciones = {
  /** Día del calendario (fija el sol y las nubes) y hora peninsular, como `?hora=`. */
  fecha: string;
  hora: string;
  calidad: 'normal' | 'baja';
  modelo: 'original' | 'lidar' | 'personalizado';
  ancho: number;
  alto: number;
};
export const CONDICIONES: Condiciones = {
  fecha: '2026-05-15',
  hora: '13:00',
  calidad: 'normal',
  modelo: 'personalizado',
  ancho: 960,
  alto: 640,
};

export function urlVista(base: string, { pos, yaw, pitch }: Camara, c: Condiciones) {
  return `${base}/?perf&go&calidad=${c.calidad}&hora=${c.hora}&modelo=${c.modelo}&pos=${pos.join(',')}&yaw=${yaw}&pitch=${pitch}`;
}

/** Fotogramas que se dejan dibujar tras montar la escena, para que árboles, matas y hierba sigan a la cámara. */
const ASENTAR = 3;

type Sonda = {
  __perf?: { triangulos: number };
  __jugador: { x: number; z: number };
  __fotogramas: { n: number; hasta: number };
  __escena: { traverse: (f: (o: { isDirectionalLight?: boolean; shadow?: { needsUpdate: boolean } }) => void) => void };
};

/** Cuenta los fotogramas y deja de pedirlos al llegar a `hasta`: la imagen queda quieta y la captura no compite con el dibujo. */
function contarFotogramas() {
  const cuenta = { n: 0, hasta: Infinity };
  const pedir = window.requestAnimationFrame.bind(window);
  Object.assign(window, { __fotogramas: cuenta });
  window.requestAnimationFrame = (f) =>
    pedir((t) => {
      if (cuenta.n >= cuenta.hasta) return;
      cuenta.n++;
      f(t);
    });
}

/**
 * Carga la escena entera desde esa cámara y devuelve el PNG, sin interfaz.
 * La página se crea con la ventana de `c`, escala 1 y movimiento reducido (sin viento, nubes ni vuelo de entrada).
 */
export async function capturar(page: Page, base: string, vista: Camara, c: Condiciones, espera = 120_000) {
  await page.clock.setFixedTime(`${c.fecha}T12:00Z`);
  await page.addInitScript(contarFotogramas);
  await page.goto(urlVista(base, vista, c));
  // La sonda de `?perf` sale tras dos segundos dibujando la escena ya montada y compilada.
  await page.waitForFunction(() => ((window as unknown as Sonda).__perf?.triangulos ?? 0) > 0, null, {
    timeout: espera,
    polling: 250,
  });
  const jugador = await page.evaluate(() => (window as unknown as Sonda).__jugador);
  if (Math.hypot(jugador.x - vista.pos[0], jugador.z - vista.pos[1]) > 0.05) {
    throw new Error(
      `Vista ${vista.nombre}: el visor ha apartado la cámara a ${jugador.x.toFixed(2)},${jugador.z.toFixed(2)}; la pedida cae dentro de una huella`,
    );
  }
  await page.addStyleTag({ content: '#root > :not(:has(canvas[data-engine])) { visibility: hidden !important; }' });
  const hasta = await page.evaluate((mas) => {
    const { __fotogramas: f, __escena } = window as unknown as Sonda;
    // El visor rehace las sombras según el reloj real, así que dependerían de lo que tarde cada fotograma.
    // Se piden de nuevo, ya con árboles y matas en su sitio.
    __escena.traverse((o) => {
      if (o.isDirectionalLight && o.shadow) o.shadow.needsUpdate = true;
    });
    return (f.hasta = f.n + mas);
  }, ASENTAR);
  await page.waitForFunction((n) => (window as unknown as Sonda).__fotogramas.n >= n, hasta, {
    timeout: espera,
    polling: 250,
  });
  return page.screenshot({ timeout: espera });
}

/** Diferencia de canal, de 0 a 255, a partir de la cual un píxel cuenta como distinto. */
export const UMBRAL = 3;

/** Compara dos PNG en el propio navegador. `mapa` es la segunda imagen atenuada, con lo cambiado en magenta. */
export async function diferencia(page: Page, a: Buffer, b: Buffer) {
  const r = await page.evaluate(
    async ({ a, b, umbral }) => {
      const leer = async (datos: string) => {
        const img = new Image();
        img.src = `data:image/png;base64,${datos}`;
        await img.decode();
        const lienzo = document.createElement('canvas');
        lienzo.width = img.width;
        lienzo.height = img.height;
        const g = lienzo.getContext('2d', { willReadFrequently: true })!;
        g.drawImage(img, 0, 0);
        return { lienzo, g, pixeles: g.getImageData(0, 0, img.width, img.height) };
      };
      const x = await leer(a),
        y = await leer(b);
      if (x.lienzo.width !== y.lienzo.width || x.lienzo.height !== y.lienzo.height)
        throw new Error('Las imágenes no miden lo mismo');
      const p = x.pixeles.data,
        q = y.pixeles.data;
      let distintos = 0,
        maximo = 0;
      for (let i = 0; i < p.length; i += 4) {
        const d = Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]));
        maximo = Math.max(maximo, d);
        if (d > umbral) {
          distintos++;
          q.set([255, 0, 255], i);
        } else for (let k = 0; k < 3; k++) q[i + k] = 160 + q[i + k] * 0.35;
      }
      y.g.putImageData(y.pixeles, 0, 0);
      return { distintos, total: p.length / 4, maximo, mapa: y.lienzo.toDataURL('image/png').split(',')[1] };
    },
    { a: a.toString('base64'), b: b.toString('base64'), umbral: UMBRAL },
  );
  return { ...r, parte: r.distintos / r.total, mapa: Buffer.from(r.mapa, 'base64') };
}
