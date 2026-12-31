import { expect, test, type Page } from '@playwright/test';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

// Sin lo recordado: el tutorial sale como en la primera visita.
test.use({ storageState: { cookies: [], origins: [] }, contextOptions: { reducedMotion: 'reduce' } });
test.beforeEach(async ({ page }) => {
  test.skip(!pending, 'usa la escena mínima');
  test.setTimeout(300_000);
  await instalarFixture(page);
});

const tutorial = (page: Page) => page.getByRole('region', { name: 'Tutorial' });
const paso = (page: Page, titulo: string) =>
  expect(tutorial(page).getByRole('heading', { name: titulo })).toBeVisible();

async function cargar(page: Page, params = '') {
  await page.goto(`${scene}/?calidad=baja&tiempo=decorativo&${params}`);
  await expect(page.locator('canvas[data-engine]')).toBeVisible();
}
async function entrar(page: Page, nombre = 'Bajar a la calle') {
  await page.getByRole('button', { name: nombre, exact: true }).click({ timeout: 60_000 });
}

test.describe('en ordenador', () => {
  test.use({ viewport: { width: 1000, height: 640 } });

  test('avanza al hacer cada cosa y terminado no vuelve a salir', async ({ page }) => {
    const errores: string[] = [];
    page.on('pageerror', (e) => errores.push(e.message));
    await cargar(page);
    await expect(tutorial(page)).toHaveCount(0);
    await entrar(page);
    await paso(page, 'Mirar');
    await expect(tutorial(page)).toContainText('mueve el ratón');
    await expect.poll(() => page.evaluate(() => !!document.pointerLockElement)).toBe(true);
    // Sin ratón de verdad, Chromium no informa del desplazamiento con el puntero capturado.
    await expect(async () => {
      await page.evaluate(() => dispatchEvent(new MouseEvent('mousemove', { movementX: 200 })));
      await expect(tutorial(page).getByRole('heading', { name: 'Andar' })).toBeVisible({ timeout: 500 });
    }).toPass({ timeout: 60_000 });
    await page.keyboard.down('w');
    await paso(page, 'Plano');
    await page.keyboard.up('w');
    await page.keyboard.press('m');
    await expect(tutorial(page)).toHaveCount(0);
    await page.keyboard.press('m');
    await paso(page, 'Ajustes');
    await page.keyboard.press('o');
    await expect(tutorial(page)).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('pueblo-tutorial'))).toBe('1');
    expect(errores).toEqual([]);
  });

  test('con Intro y «Siguiente», y saltado se recuerda al recargar', async ({ page }) => {
    await cargar(page);
    await entrar(page);
    await paso(page, 'Mirar');
    await page.keyboard.press('Enter');
    await paso(page, 'Andar');
    // Volver a la portada a medias no lo da por visto.
    await page.evaluate(() => document.exitPointerLock());
    await expect(tutorial(page)).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('pueblo-tutorial'))).toBeNull();
    // Chromium no deja capturar el ratón otra vez justo después de soltarlo.
    await page.waitForTimeout(1500);
    await entrar(page, 'Continuar');
    await paso(page, 'Andar');
    // Intro sobre un botón enfocado es del botón y no salta dos pasos.
    await tutorial(page).getByRole('button', { name: 'Siguiente' }).press('Enter');
    await paso(page, 'Plano');
    await tutorial(page).getByRole('button', { name: 'Saltar' }).press('Enter');
    await expect(tutorial(page)).toHaveCount(0);
    await page.reload();
    await entrar(page);
    await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
    await expect(tutorial(page)).toHaveCount(0);
  });

  test('con el ratón capturado, la X lo salta y se repite desde Ajustes', async ({ page }) => {
    await cargar(page);
    await entrar(page);
    await paso(page, 'Mirar');
    await expect.poll(() => page.evaluate(() => !!document.pointerLockElement)).toBe(true);
    await page.keyboard.press('x');
    await expect(tutorial(page)).toHaveCount(0);
    // Repetirlo deja el dron y recoge el foco: Intro avanza en vez de abrir los ajustes.
    await page.keyboard.press('f');
    await page.keyboard.press('o');
    await page.getByRole('button', { name: 'Ver tutorial' }).click();
    await paso(page, 'Mirar');
    await expect(page.getByRole('button', { name: /^Vista aérea/ })).toBeVisible();
    await page.keyboard.press('Enter');
    await paso(page, 'Andar');
    await page.keyboard.press('o');
    await page.keyboard.press('Escape');
    await paso(page, 'Andar');
    await page.keyboard.press('Enter');
    await paso(page, 'Plano');
    // En el dron espera y al volver sigue donde estaba.
    await page.keyboard.press('f');
    await expect(tutorial(page)).toHaveCount(0);
    await page.keyboard.press('f');
    await paso(page, 'Plano');
  });

  test('no sale con ?go, ?perf ni ?notas', async ({ page }) => {
    for (const params of ['go', 'perf', 'notas']) {
      await cargar(page, params);
      if (params !== 'go') await entrar(page);
      await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible({ timeout: 60_000 });
      await expect(tutorial(page)).toHaveCount(0);
    }
  });

  test('Privacidad borra lo guardado y deja las notas', async ({ page }) => {
    await cargar(page, 'go');
    await page.evaluate(() => {
      for (const k of ['pueblo-ajustes', 'pueblo-tutorial', 'pueblo-mira', 'pueblo-notas:x'])
        localStorage.setItem(k, '1');
    });
    await page.getByRole('button', { name: /^Ajustes/ }).click();
    const apartado = page.getByRole('dialog', { name: 'Ajustes' }).locator('.privacidad');
    await apartado.getByText('Privacidad', { exact: true }).click();
    await expect(apartado).toContainText('Responsable: Rafael García');
    await expect(apartado.getByRole('link', { name: 'hola@conquense.dev' })).toHaveAttribute(
      'href',
      'mailto:hola@conquense.dev',
    );
    await apartado.getByRole('button', { name: 'Borrar lo guardado' }).click();
    await expect(apartado.getByRole('status')).toContainText('Borrado');
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['pueblo-notas:x']);
  });
});

test.describe('en el móvil', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('explica gestos, avanza con ellos y se termina', async ({ page }) => {
    await cargar(page);
    await entrar(page);
    await paso(page, 'Mirar');
    await expect(tutorial(page)).toContainText('pulgar derecho');
    const dedo = await page.context().newCDPSession(page);
    const tocar = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number, y?: number) =>
      dedo.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y: y! }] });
    await expect(async () => {
      await tocar('touchStart', 220, 420);
      for (let x = 240; x <= 380; x += 20) await tocar('touchMove', x, 420);
      await tocar('touchEnd');
      await paso(page, 'Andar');
    }).toPass({ timeout: 60_000 });
    await tocar('touchStart', 100, 760);
    await tocar('touchMove', 100, 690);
    await paso(page, 'Plano');
    await tocar('touchEnd');
    await page.getByRole('button', { name: 'Abrir plano' }).tap();
    await page.getByRole('button', { name: 'Cerrar plano' }).tap();
    await paso(page, 'Ajustes');
    await tutorial(page).getByRole('button', { name: 'Terminar' }).tap();
    await expect(tutorial(page)).toHaveCount(0);
  });
});
