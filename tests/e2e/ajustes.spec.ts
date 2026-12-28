import { expect, test, type Page } from '@playwright/test';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

test.use({ viewport: { width: 480, height: 320 }, contextOptions: { reducedMotion: 'reduce' } });

const ajustar = (page: Page, p: object) => page.evaluate((a) => (window as any).__ajustar(a), p);
const escena = (page: Page) => page.evaluate(() => {
  const nombres = new Set<string>();
  let sombra = false;
  (window as any).__escena.traverse((o: any) => {
    nombres.add(o.name);
    if (o.isDirectionalLight) sombra = o.castShadow;
  });
  return { sombra, matas: nombres.has('matas'), ancho: document.querySelector<HTMLCanvasElement>('canvas[data-engine]')!.width };
});

test('los ajustes cambian en marcha y al volver la imagen es la misma', async ({ page }) => {
  test.skip(!pending, 'usa la escena mínima');
  test.setTimeout(240_000);
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
  await page.clock.setFixedTime('2026-04-12T14:25Z');
  await instalarFixture(page);
  await page.goto(`${scene}/?perf&go&calidad=normal&hora=17&pos=0,8`);
  await page.waitForFunction(() => (window as any).__perf?.triangulos > 0, null, { timeout: 30_000 });
  const inicial = await escena(page);
  expect(inicial).toMatchObject({ sombra: true, matas: true });
  await expect(page).toHaveScreenshot('ajustes.png', { threshold: 0.012, maxDiffPixelRatio: 0.002, timeout: 40_000 });

  await ajustar(page, { calidad: 'baja', hora: 23 });
  await expect.poll(() => escena(page), { timeout: 40_000 }).toMatchObject({ sombra: false, matas: false });
  await ajustar(page, { calidad: 'normal', hora: 17 });
  await expect.poll(() => escena(page), { timeout: 40_000 }).toEqual(inicial);
  await expect(page).toHaveScreenshot('ajustes.png', { threshold: 0.012, maxDiffPixelRatio: 0.002, timeout: 40_000 });
  expect(errores).toEqual([]);
});
