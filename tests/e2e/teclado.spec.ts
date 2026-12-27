import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { escenaPrueba, instalarFixture } from './fixture';
import { pending, scene } from './settings';

const { origen } = pending ? escenaPrueba
  : JSON.parse(readFileSync('public/data/pueblo.json', 'utf8')) as { origen: { lat: number; lon: number } };

async function abrir(page: Page, params = 'go') {
  // Con permiso concedido, el modo GPS queda activo hasta que se apague.
  await page.context().grantPermissions(['geolocation']);
  await page.context().setGeolocation({ latitude: origen.lat, longitude: origen.lon, accuracy: 8 });
  if (pending) await instalarFixture(page);
  await page.goto(`${scene}/?calidad=baja&${params}`);
}

const hud = (page: Page) => ({
  plano: page.locator('.mapa'),
  aerea: page.getByRole('button', { name: /Vista aérea|Bajar a la calle/ }),
  rapido: page.getByRole('button', { name: /Ir rápido|Ir andando/ }),
  dron: page.getByRole('button', { name: /Modo dron/ }),
  gps: page.getByRole('button', { name: /Modo GPS/ }),
  creditos: page.getByRole('button', { name: /Catastro · IGN/ }),
});

/** Tabula desde el elemento actual y exige el orden y un indicador de foco dibujado. */
async function recorrer(page: Page, controles: Locator[], tecla = 'Tab') {
  for (const control of controles) {
    await page.keyboard.press(tecla);
    await expect(control).toBeFocused();
    await expect(control).not.toHaveCSS('outline-style', 'none');
    await expect(control).not.toHaveCSS('outline-width', '0px');
  }
}

/** Cuenta los clics que recibe un control: una tecla no debe accionarlo dos veces. */
async function contarClics(control: Locator) {
  await control.evaluate((el) => {
    el.setAttribute('data-clics', '0');
    el.addEventListener('click', () => el.setAttribute('data-clics', String(Number(el.getAttribute('data-clics')) + 1)));
  });
}

test('se puede entrar solo con el teclado', async ({ page }) => {
  await abrir(page, '');
  const entrar = page.getByRole('button', { name: 'Entrar', exact: true });
  await expect(entrar).toBeEnabled();
  await recorrer(page, [hud(page).creditos, entrar]);
  await page.keyboard.press('Enter');
  await expect(entrar).toHaveCount(0);
  await expect(hud(page).plano).toBeVisible();
});

test('el recorrido sigue el orden visual y el foco se ve', async ({ page }) => {
  await abrir(page);
  const h = hud(page);
  await expect(h.plano).toBeVisible();
  const orden = [h.plano, h.aerea, h.rapido, h.dron, h.gps, h.creditos];
  await recorrer(page, orden);
  await recorrer(page, orden.slice(0, -1).reverse(), 'Shift+Tab');
});

for (const tecla of ['Enter', 'Space']) {
  test(`${tecla} acciona cada control una sola vez y conserva el foco`, async ({ page }) => {
    await abrir(page);
    const h = hud(page);
    for (const [control, antes, despues] of [
      [h.aerea, /Vista aérea/, /Bajar a la calle/],
      [h.rapido, /Ir rápido/, /Ir andando/],
    ] as const) {
      await expect(control).toHaveText(antes);
      await control.focus();
      await contarClics(control);
      await page.keyboard.press(tecla);
      await expect(control).toHaveText(despues);
      await expect(control).toHaveAttribute('data-clics', '1');
      await expect(control).toBeFocused();
    }

    await h.gps.focus();
    await contarClics(h.gps);
    await page.keyboard.press(tecla);
    await expect(h.gps).toHaveAttribute('aria-pressed', 'true');
    await expect(h.gps).toHaveAttribute('data-clics', '1');
    await expect(h.gps).toBeFocused();

    await h.creditos.focus();
    await page.keyboard.press(tecla);
    await expect(h.creditos).toHaveAttribute('aria-expanded', 'true');
    await expect(h.creditos).toBeFocused();

    await h.dron.focus();
    await page.keyboard.press(tecla);
    const salir = page.getByRole('button', { name: /Salir del dron/ });
    await expect(salir).toBeVisible();
    const modo = page.getByRole('button', { name: /^Modo: / });
    const previo = await modo.textContent();
    await modo.focus();
    await contarClics(modo);
    await page.keyboard.press(tecla);
    await expect(modo).not.toHaveText(previo!);
    await expect(modo).toHaveAttribute('data-clics', '1');
    await expect(modo).toBeFocused();
    const camara = page.getByRole('button', { name: /^Cámara: / });
    await camara.focus();
    await page.keyboard.press(tecla);
    await expect(camara).toHaveText(/35°/);
    await expect(camara).toBeFocused();
    await salir.focus();
    await page.keyboard.press(tecla);
    await expect(h.dron).toBeVisible();
  });

  test(`${tecla} abre y cierra el plano sin perder el foco`, async ({ page }) => {
    await abrir(page);
    const { plano } = hud(page);
    await plano.focus();
    await page.keyboard.press(tecla);
    await expect(plano).toHaveAttribute('aria-expanded', 'true');
    await expect(plano).toHaveAccessibleName('Cerrar plano');
    await expect(plano).toBeFocused();
    await page.keyboard.press(tecla);
    await expect(plano).toHaveAttribute('aria-expanded', 'false');
    await expect(plano).toBeFocused();
  });
}

test('el clic de ratón no deja el foco en los botones que lo sueltan', async ({ page }) => {
  await abrir(page);
  const { gps } = hud(page);
  await gps.click();
  await expect(gps).toHaveAttribute('aria-pressed', 'true');
  await expect(gps).not.toBeFocused();
});

test('lo tapado por el plano o deshabilitado queda fuera del recorrido', async ({ page }) => {
  await abrir(page);
  const h = hud(page);
  await h.plano.focus();
  await page.keyboard.press('Enter');
  await recorrer(page, [h.creditos]);
  await recorrer(page, [h.plano], 'Shift+Tab');
  await page.keyboard.press('Enter');
  await recorrer(page, [h.aerea]);

  // En vuelo, los botones del dron quedan igualmente bajo el plano.
  await page.keyboard.press('f');
  await expect(page.getByRole('button', { name: /Salir del dron/ })).toBeVisible();
  await h.plano.focus();
  await page.keyboard.press('Enter');
  await recorrer(page, [h.creditos]);
  await h.plano.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('f');

  // Con GPS guiando, «Ir rápido» está deshabilitado.
  await page.keyboard.press('g');
  await expect(h.rapido).toBeDisabled();
  await h.aerea.focus();
  await recorrer(page, [h.dron]);
});

test('las teclas del selector del inspector no mueven ni accionan el visor', async ({ page }) => {
  await abrir(page, 'go&inspector=1');
  await page.getByRole('button', { name: 'Inspector de edificios' }).focus();
  await page.keyboard.press('Enter');
  const selector = page.getByRole('combobox', { name: 'Parte catastral o geometría' });
  await selector.focus();
  await page.keyboard.press('ArrowDown');
  await expect(selector).not.toHaveValue('');
  await page.keyboard.press('m');
  await page.keyboard.press('v');
  await expect(hud(page).plano).toHaveAttribute('aria-expanded', 'false');
  await expect(hud(page).aerea).toHaveText(/Vista aérea/);
});
