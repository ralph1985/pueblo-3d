import { expect, test, type Page } from '@playwright/test';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

declare global {
  interface Window {
    framesMapa: number;
  }
}

async function contarMapa(page: Page) {
  return page.evaluate(async () => {
    const comienzo = window.framesMapa;
    for (let frame = 0; frame < 30; frame++) {
      await new Promise<void>((resolver) => requestAnimationFrame(() => resolver()));
    }
    return window.framesMapa - comienzo;
  });
}

test('el mapa ejecuta su bucle de dibujo solo mientras está montado', async ({ page }) => {
  test.setTimeout(240_000); // dibujando por software, una escena municipal puede pasar de dos minutos
  if (pending) await instalarFixture(page);
  await page.addInitScript(() => {
    window.framesMapa = 0;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => {
      // Identifica el dibujo del mapa sin contar el bucle WebGL ni el cielo.
      const cuerpo = Function.prototype.toString.call(callback);
      if (!cuerpo.includes('.clearRect(') || !cuerpo.includes('.drawImage(')) return raf(callback);
      return raf((t) => {
        window.framesMapa++;
        callback(t);
      });
    };
  });

  await page.goto(`${scene}/?calidad=baja`);
  const entrar = page.getByRole('button', { name: /^Bajar a la calle$/ });
  const mapa = page.getByRole('button', { name: 'Abrir plano' });
  await expect(entrar).toBeEnabled();
  await expect(mapa).toHaveCount(0);
  const oculto = await contarMapa(page);
  await entrar.click();
  await expect(mapa).toBeVisible();
  const visible = await contarMapa(page);
  await expect.poll(() => page.evaluate(() => !!document.pointerLockElement)).toBe(true);
  await page.evaluate(() => document.exitPointerLock());
  await expect(mapa).toHaveCount(0);
  const cerrado = await contarMapa(page);
  expect(visible).toBeGreaterThan(0);
  expect({ oculto, cerrado }).toEqual({ oculto: 0, cerrado: 0 });
});
