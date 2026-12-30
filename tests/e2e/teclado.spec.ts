import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { escenaPrueba, instalarFixture } from './fixture';
import { pending, scene } from './settings';

const { origen } = pending
  ? escenaPrueba
  : (JSON.parse(readFileSync('public/data/pueblo.json', 'utf8')) as { origen: { lat: number; lon: number } });

async function abrir(page: Page, params = 'go') {
  // Con permiso concedido, el modo GPS queda activo hasta que se apague.
  await page.context().grantPermissions(['geolocation']);
  await page.context().setGeolocation({ latitude: origen.lat, longitude: origen.lon, accuracy: 8 });
  if (pending) await instalarFixture(page);
  await page.goto(`${scene}/?calidad=baja&${params}`);
}

const hud = (page: Page) => ({
  plano: page.locator('.mapa'),
  aerea: page.getByRole('button', { name: /Vista aérea \(V\)|Bajar a la calle/ }).and(page.locator('.boton-mando')),
  ajustes: page.getByRole('button', { name: 'Ajustes (O)' }),
  creditos: page.getByRole('button', { name: /Catastro · IGN/ }),
});
const panel = (page: Page) => page.getByRole('dialog', { name: 'Ajustes' });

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
    el.addEventListener('click', () =>
      el.setAttribute('data-clics', String(Number(el.getAttribute('data-clics')) + 1)),
    );
  });
}

test('se puede entrar solo con el teclado', async ({ page }) => {
  await abrir(page, '');
  const entrar = page.getByRole('button', { name: /^Bajar a la calle$/ });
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
  const orden = [h.plano, h.aerea, h.ajustes, h.creditos];
  await recorrer(page, orden);
  await recorrer(page, orden.slice(0, -1).reverse(), 'Shift+Tab');
});

for (const tecla of ['Enter', 'Space']) {
  test(`${tecla} acciona cada control una sola vez y conserva el foco`, async ({ page }) => {
    await abrir(page);
    const h = hud(page);
    await expect(h.aerea).toHaveText(/Vista aérea/);
    await h.aerea.focus();
    await contarClics(h.aerea);
    await page.keyboard.press(tecla);
    await expect(h.aerea).toHaveText(/Bajar a la calle/);
    await expect(h.aerea).toHaveAttribute('data-clics', '1');
    await expect(h.aerea).toBeFocused();
    await page.keyboard.press(tecla);
    await expect(h.aerea).toHaveText(/Vista aérea/);

    await h.creditos.focus();
    await page.keyboard.press(tecla);
    await expect(h.creditos).toHaveAttribute('aria-expanded', 'true');
    await expect(h.creditos).toBeFocused();

    /** Acciona un control del panel y comprueba que recibe un solo clic sin perder el foco. */
    const accionar = async (control: Locator) => {
      await control.focus();
      await contarClics(control);
      await page.keyboard.press(tecla);
      await expect(control).toHaveAttribute('data-clics', '1');
      await expect(control).toBeFocused();
    };
    const abrirAjustes = async () => {
      await h.ajustes.focus();
      await page.keyboard.press(tecla);
      await expect(panel(page)).toBeFocused();
    };
    await abrirAjustes();
    for (const nombre of [/Correr/, /Mi ubicación/]) {
      const interruptor = panel(page).getByRole('switch', { name: nombre });
      await accionar(interruptor);
      await expect(interruptor).toHaveAttribute('aria-checked', 'true');
    }
    await panel(page).getByRole('button', { name: /^Dron/ }).focus();
    await page.keyboard.press(tecla);
    await expect(panel(page)).toHaveCount(0);
    await expect(h.ajustes).toBeFocused();
    await expect(h.aerea).toHaveText(/Bajar a la calle/);

    const reiniciar = page.getByRole('button', { name: 'Reiniciar (R)' });
    await accionar(reiniciar);
    await abrirAjustes();
    const acro = panel(page).getByRole('button', { name: 'Acro' });
    await expect(acro).toHaveAttribute('aria-pressed', 'true');
    const nivelado = panel(page).getByRole('button', { name: 'Nivelado' });
    await accionar(nivelado);
    await expect(nivelado).toHaveAttribute('aria-pressed', 'true');
    const camara = panel(page).getByRole('button', { name: '35°' });
    await accionar(camara);
    await expect(camara).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await h.aerea.focus();
    await page.keyboard.press(tecla);
    await expect(h.aerea).toHaveText(/Vista aérea/);
    await expect(reiniciar).toHaveCount(0);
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

test('el clic de ratón no deja el foco en el botón que lo suelta', async ({ page }) => {
  await abrir(page);
  await page.keyboard.press('f');
  const reiniciar = page.getByRole('button', { name: 'Reiniciar (R)' });
  await reiniciar.click();
  await expect(reiniciar).not.toBeFocused();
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
  await expect(page.getByRole('button', { name: 'Reiniciar (R)' })).toBeVisible();
  await h.plano.focus();
  await page.keyboard.press('Enter');
  await recorrer(page, [h.creditos]);
  await h.plano.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('f');

  // Con GPS guiando, «Correr» está deshabilitado.
  await page.keyboard.press('g');
  await page.keyboard.press('o');
  const rapido = panel(page).getByRole('switch', { name: /Correr/ });
  await expect(rapido).toBeDisabled();
  await panel(page).getByRole('button', { name: /^Dron/ }).focus();
  await recorrer(page, [
    panel(page).getByRole('button', { name: /^Coche radiocontrol/ }),
    panel(page).getByRole('switch', { name: /Mi ubicación/ }),
  ]);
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
