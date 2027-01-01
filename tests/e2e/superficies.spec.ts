import { expect, test, type Page } from '@playwright/test';
import type { Material, Scene } from 'three';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

test.skip(!pending, 'usa la escena mínima');

type Rendimiento = { grupos: Record<string, number> };

async function abrir(page: Page, extra = '') {
  await instalarFixture(page);
  await page.goto(`${scene}/?go&calidad=normal&tiempo=lluvia&perf=panel${extra}`);
  await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
  await page.waitForFunction(
    () => ((window as Window & { __perf?: Rendimiento }).__perf?.grupos.precipitation ?? 0) > 0,
    null,
    {
      timeout: 30_000,
    },
  );
}

const clavesMeteorologicas = (page: Page) =>
  page.evaluate(() => {
    const claves = new Set<string>();
    const { __escena } = window as Window & { __escena?: Scene };
    __escena?.traverse((obj) => {
      const malla = obj as typeof obj & { material?: Material | Material[] };
      const materiales = malla.material ? (Array.isArray(malla.material) ? malla.material : [malla.material]) : [];
      for (const material of materiales) claves.add(material.customProgramCacheKey());
    });
    return [...claves];
  });

test('Superficies del tiempo es independiente de Precipitación', async ({ page }) => {
  await abrir(page);
  const activas = await clavesMeteorologicas(page);
  expect(activas.some((clave) => clave.includes('+weather-surface'))).toBe(true);

  await abrir(page, '&sin=superficies');
  const desactivadas = await clavesMeteorologicas(page);
  expect(desactivadas.some((clave) => clave.includes('+weather-surface'))).toBe(false);
});
