import { expect, test } from '@playwright/test';
import { casco, entorno, escenaPrueba, fin } from './fixture';
import { hardware, pending, scene } from './settings';

// Escena sintética con pendiente, patio, calles, tapias y árboles. No representa ningún municipio.
const cota = (x: number, z: number) => 0.06 * x - 0.04 * z;
const alturas = (p: [number, number][]) => p.flatMap(([x, z]) => [x, cota(x, z), z]);
const casa = (id: string, x: number, z: number, ancho: number, fondo: number, mas = {}) => ({
  id,
  p: [x, z, x, z + fondo, x + ancho, z + fondo, x + ancho, z],
  plantas: 2,
  uso: 'residencial',
  h0: Math.min(cota(x, z), cota(x, z + fondo)),
  h1: Math.max(cota(x + ancho, z), cota(x + ancho, z + fondo)),
  color: '#b0764f',
  ...mas,
});
const escena = {
  ...escenaPrueba,
  inicio: { x: 0, z: 4, rumbo: 0 },
  edificios: [
    casa('casa-baja', -22, -12, 9, 8, { plantas: 1, color: '#a9866a' }),
    casa('casa', -10, -14, 10, 9),
    casa('patio', 4, -18, 16, 14, { huecos: [[9, -14, 15, -14, 15, -9, 9, -9]] }),
    casa('nave', 8, 9, 14, 9, { plantas: 1, uso: 'industrial', color: '#9aa0a0' }),
  ],
  calles: [
    {
      id: 1,
      tipo: 'residential',
      nombre: 'Calle de prueba',
      ancho: 5,
      p: alturas([
        [-28, 0],
        [28, 0],
      ]),
    },
    {
      id: 2,
      tipo: 'primary',
      ancho: 6,
      p: alturas([
        [1, 0],
        [1, 28],
      ]),
    },
  ],
  zonas: [{ tipo: 'cultivo', p: [-28, 8, -28, 28, -8, 28, -8, 8] }],
  arboles: [
    [-14, 7, 1.6, 0],
    [-22, 6, 1.8, 1],
    [24, 5, 1.5, 2],
  ],
};

function terreno() {
  const bin = Buffer.alloc(fin);
  for (const r of [casco, entorno])
    for (let j = 0; j < r.nz; j++)
      for (let i = 0; i < r.nx; i++) {
        bin.writeInt16LE(Math.round(cota(r.x0 + i * r.paso, r.z0 + j * r.paso) * 10), r.offset + 2 * (j * r.nx + i));
      }
  return bin;
}

// Cámara e instante: el sol depende de la fecha, además de la hora.
const DIA = '2026-04-12T14:25Z';
const VISTAS = {
  calle: ['pos=-18,3&yaw=-65&pitch=4', DIA],
  patio: ['pos=26,-22,22&yaw=128&pitch=-48', DIA],
  conjunto: ['pos=-34,34,30&yaw=-45&pitch=-30', DIA],
  // Hacia el oeste, con el sol a punto de ponerse.
  atardecer: ['pos=26,12&yaw=62&pitch=8', '2026-06-21T19:25Z'],
  noche: ['pos=-34,34,30&yaw=-45&pitch=-10', '2026-06-21T23:00Z'],
  // A la hora de cenar, con ventanas encendidas.
  farola: ['pos=-6,4&yaw=0&pitch=8', '2026-12-21T20:00Z'],
};

test.describe('regresión visual', () => {
  test.skip(!pending || hardware, 'referencias de la escena sintética con SwiftShader');
  // Con movimiento reducido, nubes y vegetación quedan quietas.
  test.use({
    viewport: { width: 640, height: 400 },
    deviceScaleFactor: 1,
    contextOptions: { reducedMotion: 'reduce' },
  });

  for (const [nombre, [camara, instante]] of Object.entries(VISTAS)) {
    test(`la vista ${nombre} coincide con su referencia`, async ({ page }) => {
      await page.clock.setFixedTime(instante);
      await page.route('**/data/pueblo.json', (route) => route.fulfill({ json: escena }));
      await page.route('**/data/terreno.bin', (route) =>
        route.fulfill({ contentType: 'application/octet-stream', body: terreno() }),
      );
      await page.goto(`${scene}/?perf&go&calidad=normal&${camara}`);
      await page.waitForFunction(() => (window as any).__perf?.triangulos > 0, null, { timeout: 30_000 });
      // Sin interfaz: las fuentes del sistema cambian entre equipos.
      await page.addStyleTag({ content: '#root > :not(:has(canvas[data-engine])) { visibility: hidden !important; }' });
      await expect(page).toHaveScreenshot(`${nombre}.png`, {
        threshold: 0.012,
        maxDiffPixelRatio: 0.002,
        timeout: 40_000,
      });
    });
  }
});
