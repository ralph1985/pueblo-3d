import { expect, test } from '@playwright/test';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

test.use({ viewport: { width: 300, height: 200 }, deviceScaleFactor: 2 });

for (const [calidad, final] of [
  ['', 375],
  ['&calidad=normal', 600],
] as const) {
  test(`un dispositivo lento ${calidad ? 'conserva la resolución fijada' : 'baja la resolución y la mantiene'}`, async ({
    page,
  }) => {
    test.skip(!pending, 'necesita la escena mínima para que el coste dependa de la resolución');
    test.setTimeout(240_000); // cuenta fotogramas: en una máquina lenta tarda más, pero mide lo mismo
    await instalarFixture(page);
    // GPU y reloj simulados: cada fotograma dura siempre lo mismo para el visor, 300 ms a resolución
    // completa y 24 ms por debajo, tarde lo que tarde la máquina en dibujarlo.
    await page.addInitScript(() => {
      const original = requestAnimationFrame.bind(window);
      let ahora = performance.now();
      performance.now = () => ahora;
      const avanzar = () => {
        const ancho = document.querySelector<HTMLCanvasElement>('canvas[data-engine]')?.width ?? 0;
        if (ancho > 375) (window as any).__anchoInicial ??= ancho;
        ahora += ancho > 375 ? 300 : 24;
        original(avanzar);
      };
      original(avanzar);
      window.requestAnimationFrame = (f) => original(() => f(ahora));
    });
    await page.goto(`${scene}/?go${calidad}`);
    const ancho = () => page.locator('canvas[data-engine]').evaluate((c: HTMLCanvasElement) => c.width);
    // Lo anota la página: en un equipo rápido el tramo inicial dura muy poco.
    await expect.poll(() => page.evaluate(() => (window as any).__anchoInicial), { timeout: 30_000 }).toBe(600);
    const reloj = () => page.evaluate(() => performance.now());
    const pasan = async (segundos: number) => {
      const hasta = (await reloj()) + segundos * 1000;
      await expect.poll(reloj, { timeout: 120_000 }).toBeGreaterThan(hasta);
    };
    if (calidad) await pasan(20);
    await expect.poll(ancho, { timeout: 60_000 }).toBe(final);
    // Pasado el tramo de comprobación sigue igual.
    if (!calidad) await pasan(6);
    expect(await ancho()).toBe(final);
  });
}
