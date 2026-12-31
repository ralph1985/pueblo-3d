import { expect, test, type Page } from '@playwright/test';
import type { Scene } from 'three';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

test.skip(!pending, 'usa la escena mínima');

type Rendimiento = {
  triangulos: number;
  grupos: Record<string, number>;
};

async function abrir(page: Page, tiempo: 'lluvia' | 'nieve', extra = '') {
  await instalarFixture(page);
  await page.goto(`${scene}/?go&calidad=normal&tiempo=${tiempo}&perf=panel${extra}`);
  await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
  await page.waitForFunction(() => ((window as Window & { __perf?: Rendimiento }).__perf?.triangulos ?? 0) > 0, null, {
    timeout: 30_000,
  });
}

const botonAjustes = (page: Page) => page.getByRole('button', { name: /^Ajustes/ });
const panelAjustes = (page: Page) => page.getByRole('dialog', { name: 'Ajustes' });
const precipitacion = (page: Page) => panelAjustes(page).getByRole('switch', { name: 'Precipitación' });
const rendimiento = (page: Page) => page.evaluate(() => (window as Window & { __perf?: Rendimiento }).__perf);

/** Mide solo lo que dibuja el objeto en un mismo fotograma. */
const llamadasDePrecipitacion = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve, reject) => {
        const { __escena } = window as Window & { __escena?: Scene };
        const particulas = __escena?.getObjectByName('precipitation');
        if (!particulas) throw new Error('Las partículas no están montadas');
        const { onBeforeRender, onAfterRender } = particulas;
        const restaurar = () => {
          particulas.onBeforeRender = onBeforeRender;
          particulas.onAfterRender = onAfterRender;
        };
        const espera = setTimeout(() => {
          restaurar();
          reject(new Error('Las partículas no se dibujaron'));
        }, 20_000);
        let antes = 0;
        particulas.onBeforeRender = (renderer) => {
          antes = renderer.info.render.calls;
        };
        particulas.onAfterRender = (renderer) => {
          clearTimeout(espera);
          restaurar();
          resolve(renderer.info.render.calls - antes);
        };
      }),
  );

for (const tiempo of ['lluvia', 'nieve'] as const) {
  test(`?tiempo=${tiempo} activa partículas y Precipitación las desactiva`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await abrir(page, tiempo);
    await expect
      .poll(async () => (await rendimiento(page))?.grupos.precipitation ?? 0, { timeout: 30_000 })
      .toBeGreaterThan(0);

    const conParticulas = await rendimiento(page);
    const cantidadEsperada = await page.evaluate(() =>
      matchMedia('(hover: none) and (pointer: coarse)').matches ? 3_000 : 8_000,
    );
    expect(conParticulas?.grupos.precipitation).toBe(cantidadEsperada);
    expect(await llamadasDePrecipitacion(page)).toBe(1);

    await botonAjustes(page).click();
    await panelAjustes(page).getByText('Efectos', { exact: true }).click();
    const efecto = precipitacion(page);
    await expect(efecto).toHaveAttribute('aria-checked', 'true');
    await efecto.click();
    await expect(efecto).toHaveAttribute('aria-checked', 'false');
    await page.keyboard.press('Escape');
    await expect.poll(async () => (await rendimiento(page))?.grupos.precipitation ?? 0, { timeout: 30_000 }).toBe(0);
  });
}

test('la calidad ligera y prefers-reduced-motion eliminan las partículas', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await abrir(page, 'nieve');
  await expect
    .poll(async () => (await rendimiento(page))?.grupos.precipitation ?? 0, { timeout: 30_000 })
    .toBeGreaterThan(0);

  await botonAjustes(page).click();
  await panelAjustes(page).getByRole('button', { name: 'Ligera', exact: true }).click();
  await expect.poll(async () => (await rendimiento(page))?.grupos.precipitation ?? 0, { timeout: 30_000 }).toBe(0);

  await panelAjustes(page).getByRole('button', { name: 'Alta', exact: true }).click();
  await expect.poll(async () => (await rendimiento(page))?.grupos.precipitation ?? 0).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => (await rendimiento(page))?.grupos.precipitation ?? 0, { timeout: 30_000 }).toBe(0);
});

test.describe('en pantalla táctil estrecha', () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });
  test('el selector cabe y la lluvia dibuja 1500 partículas', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await abrir(page, 'nieve', '&sin=sombras,oclusion,hierba');
    await botonAjustes(page).tap();
    const cielo = panelAjustes(page).getByRole('group', { name: 'Cielo' });
    const lluvia = cielo.getByRole('button', { name: 'Lluvia' });
    await lluvia.tap();
    await expect(lluvia).toHaveAttribute('aria-pressed', 'true');
    const caja = await cielo.boundingBox();
    expect(caja!.x + caja!.width).toBeLessThanOrEqual(320);
    const filaUno = await cielo.getByRole('button', { name: 'Decorativo' }).boundingBox();
    const filaDos = await lluvia.boundingBox();
    expect(filaDos!.y).toBeGreaterThan(filaUno!.y);
    expect(filaDos!.height).toBeGreaterThanOrEqual(44);
    await expect.poll(async () => (await rendimiento(page))?.grupos.precipitation ?? 0).toBe(3000);
  });
});
