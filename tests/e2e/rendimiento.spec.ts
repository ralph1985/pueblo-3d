import { devices, expect, test } from '@playwright/test';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

test('el panel de rendimiento mide en el móvil y solo aparece al pedirlo', async ({ browser }) => {
  const context = await browser.newContext(devices['iPhone 13']);
  try {
    const page = await context.newPage();
    if (pending) await instalarFixture(page);
    await page.goto(`${scene}/?calidad=baja&go&perf`);
    await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
    await expect(page.getByRole('complementary', { name: 'Medición de rendimiento' })).toHaveCount(0);

    await page.goto(`${scene}/?calidad=baja&go&perf=panel`);
    const panel = page.getByRole('complementary', { name: 'Medición de rendimiento' });
    await panel.getByRole('button', { name: 'Medir 20 s' }).tap();
    await expect(panel.getByRole('button', { name: /Midiendo/ })).toBeDisabled();
    await expect(panel.getByRole('button', { name: 'Copiar resultado' })).toBeVisible({ timeout: 60_000 });
    const informe = JSON.parse(await panel.locator('pre').innerText());
    expect(informe).toMatchObject({ calidad: 'baja', tactil: true, interrumpida: false, contextoPerdido: false });
    for (const clave of ['frames', 'fps', 'p50', 'p95', 'triangulos']) expect(informe[clave]).toBeGreaterThan(0);
    expect(informe.p95).toBeGreaterThanOrEqual(informe.p50);
    await page.screenshot({ path: test.info().outputPath('panel.png') });
  } finally {
    await context.close();
  }
});
