import { devices, expect, test, type Page } from '@playwright/test';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

test.skip(!pending, 'usa la escena mínima');

async function abrir(page: Page, params = 'go&calidad=baja') {
  await instalarFixture(page);
  await page.goto(`${scene}/?${params}`);
  await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
}

const botonAjustes = (page: Page) => page.getByRole('button', { name: /^Ajustes/ });
const panel = (page: Page) => page.getByRole('dialog', { name: 'Ajustes' });
const opcionTiempo = (page: Page, nombre: string) =>
  panel(page).getByRole('group', { name: 'Cielo' }).getByRole('button', { name: nombre, exact: true });

for (const [valor, etiqueta] of [
  ['despejado', 'Despejado'],
  ['nublado', 'Nublado'],
  ['niebla', 'Niebla'],
]) {
  test(`?tiempo=${valor} selecciona ${etiqueta}`, async ({ page }) => {
    await abrir(page, `go&calidad=baja&tiempo=${valor}`);
    await botonAjustes(page).click();
    await expect(opcionTiempo(page, etiqueta)).toHaveAttribute('aria-pressed', 'true');
    await expect(opcionTiempo(page, 'Previsión')).toHaveAttribute('aria-pressed', 'false');
    await expect(opcionTiempo(page, 'Decorativo')).toHaveAttribute('aria-pressed', 'false');
  });
}

test('el parámetro de tiempo inválido vuelve a Previsión', async ({ page }) => {
  await abrir(page, 'go&calidad=baja&tiempo=tormenta');
  await botonAjustes(page).click();
  await expect(opcionTiempo(page, 'Previsión')).toHaveAttribute('aria-pressed', 'true');
});

test('el tiempo elegido no se guarda al recargar sin parámetro', async ({ page }) => {
  await abrir(page);
  await botonAjustes(page).click();
  await opcionTiempo(page, 'Nublado').click();
  await expect(opcionTiempo(page, 'Nublado')).toHaveAttribute('aria-pressed', 'true');
  await expect(page).not.toHaveURL(/tiempo=/);
  await page.reload();
  await botonAjustes(page).click();
  await expect(opcionTiempo(page, 'Previsión')).toHaveAttribute('aria-pressed', 'true');
  await expect(opcionTiempo(page, 'Nublado')).toHaveAttribute('aria-pressed', 'false');
});

test('el selector de tiempo funciona con el teclado', async ({ page }) => {
  await abrir(page);
  await botonAjustes(page).click();
  const despejado = opcionTiempo(page, 'Despejado');
  await despejado.focus();
  await page.keyboard.press('Enter');
  await expect(despejado).toHaveAttribute('aria-pressed', 'true');
  await expect(despejado).toBeFocused();
});

test('?tiempo=decorativo selecciona el cielo decorativo', async ({ page }) => {
  await abrir(page, 'go&calidad=baja&tiempo=decorativo');
  await botonAjustes(page).click();
  await expect(opcionTiempo(page, 'Decorativo')).toHaveAttribute('aria-pressed', 'true');
  await expect(opcionTiempo(page, 'Previsión')).toHaveAttribute('aria-pressed', 'false');
});

test('Previsión es el modo inicial', async ({ page }) => {
  await abrir(page);
  await botonAjustes(page).click();
  await expect(opcionTiempo(page, 'Previsión')).toHaveAttribute('aria-pressed', 'true');
});

test('el selector de tiempo funciona con toque', async ({ browser }) => {
  const context = await browser.newContext(devices['iPhone 13']);
  try {
    const page = await context.newPage();
    await abrir(page);
    await botonAjustes(page).tap();
    const niebla = opcionTiempo(page, 'Niebla');
    await niebla.tap();
    await expect(niebla).toHaveAttribute('aria-pressed', 'true');
  } finally {
    await context.close();
  }
});
