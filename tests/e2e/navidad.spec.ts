import { expect, test, type Page } from '@playwright/test';
import type { Scene } from 'three';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

test.skip(!pending, 'usa la escena mínima');

const decorated = (page: Page) =>
  page.evaluate(() => !!(window as Window & { __escena?: Scene }).__escena?.getObjectByName('christmas'));

async function open(page: Page, mode: string) {
  await instalarFixture(page);
  await page.goto(`${scene}/?go&calidad=normal&perf&navidad=${mode}`);
  await page.waitForFunction(
    () => ((window as Window & { __perf?: { triangulos: number } }).__perf?.triangulos ?? 0) > 0,
    null,
    { timeout: 30_000 },
  );
}

test('con navidad=siempre hay decoración y en Ajustes se quita y se pone', async ({ page }) => {
  await open(page, 'siempre');
  await expect.poll(() => decorated(page)).toBe(true);
  await page.locator('.boton-ajustes').click();
  const options = page.getByRole('group', { name: 'Decoración de Navidad' });
  await options.getByRole('button', { name: 'Nunca' }).click();
  await expect.poll(() => decorated(page)).toBe(false);
  await options.getByRole('button', { name: 'Siempre' }).click();
  await expect.poll(() => decorated(page)).toBe(true);
});

test('con navidad=nunca no hay decoración', async ({ page }) => {
  await open(page, 'nunca');
  expect(await decorated(page)).toBe(false);
});

test('en automática sale en temporada y no fuera de ella', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  const visit = async (date: string) => {
    asked.length = 0;
    await page.clock.setFixedTime(new Date(date));
    await instalarFixture(page);
    await page.goto(`${scene}/?go&calidad=baja&navidad=automatica`);
    await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
  };
  const downloaded = () => asked.some((url) => /\/Christmas-[^/]*\.js/.test(url));
  await visit('2027-12-08T12:00:00+01:00');
  await expect.poll(downloaded).toBe(true);
  await visit('2027-07-01T12:00:00+02:00');
  await page.waitForTimeout(1500);
  expect(downloaded()).toBe(false);
});
