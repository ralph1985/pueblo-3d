import { expect, test } from '@playwright/test';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

test.use({ viewport: { width: 300, height: 200 }, deviceScaleFactor: 2 });

for (const [calidad, final] of [['', 375], ['&calidad=normal', 600]] as const) {
  test(`un dispositivo lento ${calidad ? 'conserva la resolución fijada' : 'baja la resolución y la mantiene'}`, async ({ page }) => {
    test.skip(!pending, 'necesita la escena mínima para que el coste dependa de la resolución');
    await instalarFixture(page);
    // GPU simulada: a resolución completa cada fotograma tarda bastante más.
    // Pasa siempre por el navegador, que espera al fotograma anterior: si no, se acumulan y se bloquea.
    await page.addInitScript(() => {
      const original = requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (f) => {
        const ancho = document.querySelector<HTMLCanvasElement>('canvas[data-engine]')?.width ?? 0;
        return ancho > 375 ? setTimeout(() => original(f), 100) as unknown as number : original(f);
      };
    });
    await page.goto(`${scene}/?go${calidad}`);
    const ancho = () => page.locator('canvas[data-engine]').evaluate((c: HTMLCanvasElement) => c.width);
    await expect.poll(ancho, { timeout: 30_000 }).toBe(600);
    await page.waitForTimeout(calidad ? 10_000 : 0);
    await expect.poll(ancho, { timeout: 30_000 }).toBe(final);
    // Pasado el tramo de comprobación sigue igual.
    await page.waitForTimeout(calidad ? 0 : 7_000);
    expect(await ancho()).toBe(final);
  });
}
