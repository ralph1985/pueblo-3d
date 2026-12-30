import { devices, expect, test, type Page } from '@playwright/test';
import { escenaPrueba, instalarFixture } from './fixture';
import { pending, scene } from './settings';

/** Una segunda casa al este de la de la escena mínima, para poder cambiar. */
async function preparar(page: Page) {
  await instalarFixture(page);
  await page.route('**/data/pueblo.json', (route) =>
    route.fulfill({
      json: {
        ...escenaPrueba,
        edificios: [
          ...escenaPrueba.edificios,
          { id: 'otra-casa', p: [8, -9, 8, -5, 16, -5, 16, -9], plantas: 2, h0: 0, h1: 0, color: '#b08060' },
        ],
      },
    }),
  );
}

const dialogo = (page: Page) => page.getByRole('dialog', { name: 'No quiero que salga mi casa' });
const correo = async (page: Page) =>
  new URL((await dialogo(page).getByRole('link', { name: 'Abrir el correo' }).getAttribute('href'))!);

test.beforeEach(() => test.skip(!pending, 'usa la escena mínima'));

test('en ordenador y solo con el teclado: elegir, cambiar, enviar y cancelar', async ({ page }) => {
  await preparar(page);
  const pedidas: string[] = [],
    errores: string[] = [];
  page.on('request', (r) => pedidas.push(r.url()));
  page.on('pageerror', (e) => errores.push(e.message));
  await page.goto(`${scene}/?go&calidad=baja`);
  await expect(page.getByRole('button', { name: /^Ajustes/ })).toBeVisible();
  expect(pedidas.filter((u) => /excluir/i.test(u))).toEqual([]);
  const pulsar = async (name: string | RegExp) => {
    await page.getByRole('button', { name }).focus();
    await page.keyboard.press('Enter');
  };
  await pulsar(/^Ajustes/);
  await pulsar('No quiero que salga mi casa');
  await expect(dialogo(page).getByRole('heading', { name: 'Señala tu casa' })).toBeFocused();
  await expect(dialogo(page)).toContainText('Tócala en la maqueta');
  await pulsar('Elegir la casa que tengo delante');
  await expect(dialogo(page)).toContainText('muro-prueba');
  // Las flechas en el croquis pasan a la de al lado.
  const croquis = dialogo(page).getByRole('group', { name: /Casas de alrededor/ });
  await croquis.focus();
  await page.keyboard.press('ArrowRight');
  await expect(dialogo(page)).toContainText('otra-casa');
  await pulsar('Sí, es mi casa');
  const url = await correo(page);
  expect(url.pathname).toBe('hola@conquense.dev');
  expect(url.searchParams.get('subject')).toBe('No quiero que salga mi casa: Escena de prueba');
  expect(url.searchParams.get('body')).toContain('Referencia catastral: otra-casa');
  await expect(dialogo(page).getByRole('textbox')).toHaveValue(/otra-casa/);
  await pulsar('Cambiar de casa');
  await dialogo(page).getByRole('button', { name: 'No la encuentro: escribir sin señalarla' }).press('Enter');
  expect((await correo(page)).searchParams.get('body')).toContain('No la he encontrado');
  await pulsar('Cancelar');
  await expect(dialogo(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Ajustes/ })).toBeVisible();
  expect(errores).toEqual([]);
});

test('con el ratón: clic en la maqueta y en el plano sin capturar el puntero', async ({ page }) => {
  await preparar(page);
  await page.goto(`${scene}/?go&calidad=baja`);
  await page.getByRole('button', { name: /^Ajustes/ }).click();
  await page.getByRole('button', { name: 'No quiero que salga mi casa' }).click();
  const v = page.viewportSize()!;
  await expect(async () => {
    await page.mouse.click(v.width / 2, v.height / 2 - 5);
    await expect(dialogo(page)).toContainText('muro-prueba', { timeout: 500 });
  }).toPass();
  expect(await page.evaluate(() => !!document.pointerLockElement)).toBe(false);
  await dialogo(page).locator('[data-casa="otra-casa"]').click();
  await expect(dialogo(page)).toContainText('otra-casa');
  await dialogo(page).getByRole('button', { name: 'Elegir otra' }).click();
  await dialogo(page).getByRole('button', { name: 'Abrir el plano' }).click();
  // En el plano de la escena mínima (60 m de lado), la primera casa queda al norte del centro.
  const caja = (await page.locator('.mapa.grande canvas').boundingBox())!;
  const lado = Math.min(caja.width, caja.height);
  await page.mouse.click(caja.x + caja.width / 2, caja.y + caja.height / 2 - (7 / 60) * lado);
  await expect(dialogo(page)).toContainText('muro-prueba');
  await page.keyboard.press('Escape');
  await expect(dialogo(page)).toHaveCount(0);
});

test('en el móvil: tocar la casa y confirmar', async ({ browser }) => {
  const context = await browser.newContext({ ...devices['iPhone 13'] });
  try {
    const page = await context.newPage();
    await preparar(page);
    await page.goto(`${scene}/?go&calidad=baja`);
    await page.getByRole('button', { name: /^Ajustes/ }).tap();
    await page.getByRole('button', { name: 'No quiero que salga mi casa' }).tap();
    const v = page.viewportSize()!;
    await expect(async () => {
      await page.touchscreen.tap(v.width / 2, v.height / 2 - 5);
      await expect(dialogo(page)).toContainText('muro-prueba', { timeout: 500 });
    }).toPass();
    await dialogo(page).getByRole('button', { name: 'Sí, es mi casa' }).tap();
    await expect(dialogo(page)).toContainText('No hace falta demostrar nada ni dar motivos');
    await dialogo(page).getByRole('button', { name: 'Cancelar' }).tap();
    await expect(dialogo(page)).toHaveCount(0);
  } finally {
    await context.close();
  }
});
