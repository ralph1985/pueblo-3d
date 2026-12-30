import { expect, test, type Page } from '@playwright/test';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

test.use({ viewport: { width: 480, height: 320 }, contextOptions: { reducedMotion: 'reduce' } });

type Sonda = {
  __perf?: { triangulos: number };
  __escena: { traverse: (f: (o: { name: string }) => void) => void };
};

const piezas = (page: Page) =>
  page.evaluate(() => {
    const nombres: string[] = [];
    (window as unknown as Sonda).__escena.traverse((o) => {
      if (o.name.startsWith('drone')) nombres.push(o.name);
    });
    return nombres.sort();
  });

test('el dron se puede ver desde fuera y volver a la cámara de a bordo', async ({ page }) => {
  // Dibujando por software hay pocos fotogramas por segundo.
  test.setTimeout(240_000);
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  if (pending) await instalarFixture(page);
  await page.goto(`${scene}/?perf&go&calidad=baja`);
  await page.waitForFunction(() => ((window as unknown as Sonda).__perf?.triangulos ?? 0) > 0, null, {
    timeout: 60_000,
  });
  await page.keyboard.press('f');
  const reiniciar = page.getByRole('button', { name: 'Reiniciar (R)' });
  await expect(reiniciar).toBeVisible();
  expect(await piezas(page)).toEqual([]);
  const mira = page.locator('.osd-mira');
  await expect(mira).toBeVisible();

  await page.keyboard.press('x');
  await expect.poll(() => piezas(page), { timeout: 30_000 }).toEqual(['drone', 'drone-spot']);
  await expect(mira).toBeHidden();

  await page.keyboard.press('o');
  const ajustes = page.getByRole('dialog', { name: 'Ajustes' });
  const vista = ajustes.getByRole('group', { name: 'Vista' });
  await expect(vista.getByRole('button', { name: 'Desde fuera' })).toHaveAttribute('aria-pressed', 'true');
  await expect(ajustes.getByRole('group', { name: 'Inclinación de la cámara' })).toHaveCount(0);
  await vista.getByRole('button', { name: 'Desde el dron' }).click();
  await expect(ajustes.getByRole('group', { name: 'Inclinación de la cámara' })).toBeVisible();
  await expect.poll(() => piezas(page), { timeout: 30_000 }).toEqual([]);
  await expect(mira).toBeVisible();

  // Al dejar de volar no queda nada, y el siguiente vuelo empieza en la vista elegida.
  await vista.getByRole('button', { name: 'Desde fuera' }).click();
  await page.keyboard.press('Escape');
  await expect.poll(() => piezas(page), { timeout: 30_000 }).toEqual(['drone', 'drone-spot']);
  await page.keyboard.press('f');
  await expect.poll(() => piezas(page), { timeout: 30_000 }).toEqual([]);
  await page.keyboard.press('f');
  await expect.poll(() => piezas(page), { timeout: 30_000 }).toEqual(['drone', 'drone-spot']);
  expect(errores).toEqual([]);
});
