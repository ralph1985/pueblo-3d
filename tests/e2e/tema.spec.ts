import { expect, test, type Page } from '@playwright/test';
import { ponerTema, validarTema } from '../../src/tema';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

test.skip(!pending, 'el tema se pone sobre la escena sintética');

const NOMBRE = 'Escena de prueba';
const WEB = { nombre: 'Web de la escena', url: 'https://example.org/pueblo' };
const TEMA = {
  colores: {
    principal: '#14566f',
    sobrePrincipal: '#ffffff',
    fondo: '#f5f7f3',
    portada: '#17333c',
    accion: '#e5b77e',
    accionTexto: '#19342d',
    portadaAcento: '#e5b77e',
  },
  titulo: { letra: 'source-serif', partir: 'de prueba' },
  esquinas: 'pastilla',
  portada: 'titular',
  escudo: 'escudo.png',
  bienvenida: 'Bienvenida de prueba.',
  web: WEB,
};

/** Mete el tema en la página igual que lo hace el build. */
async function cargar(page: Page, tema: object = TEMA) {
  await instalarFixture(page);
  const completo = { ...validarTema(tema, NOMBRE), nombre: NOMBRE };
  await page.route(
    (u) => u.origin === scene && u.pathname === '/',
    async (route) => {
      const respuesta = await route.fetch();
      await route.fulfill({ response: respuesta, body: ponerTema(await respuesta.text(), completo) });
    },
  );
  await page.route('**/escudo.png', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="12"><rect width="10" height="12" fill="#c00"/></svg>',
    }),
  );
  // Sin salir de la prueba: el enlace no navega, pero sus manejadores sí se ejecutan.
  await page.addInitScript(() =>
    addEventListener(
      'click',
      (e) => {
        if ((e.target as Element).closest?.('a[href^="https:"]')) e.preventDefault();
      },
      true,
    ),
  );
  await page.goto(`${scene}/?calidad=baja`);
}
const bajar = (page: Page) => page.getByRole('button', { name: 'Bajar a la calle', exact: true });
const estilo = (page: Page, selector: string, propiedad: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((e, p) => getComputedStyle(e).getPropertyValue(p), propiedad);

test('sin tema no hay enlace a la web ni se descarga su letra', async ({ page }) => {
  const pedidas: string[] = [];
  page.on('request', (r) => pedidas.push(r.url()));
  await instalarFixture(page);
  await page.goto(`${scene}/?calidad=baja`);
  await expect(bajar(page)).toBeEnabled({ timeout: 60_000 });
  await expect(page.locator('#tema, #tema-css, .portada a')).toHaveCount(0);
  await expect(page.locator('.portada > h1.placa')).toBeVisible();
  expect(await estilo(page, '.zocalo', 'background-color')).toBe('rgb(31, 66, 155)');
  expect(pedidas.filter((u) => u.includes('source-serif'))).toEqual([]);
});

for (const [ancho, alto] of [
  [320, 568],
  [750, 342],
  [1280, 800],
]) {
  test(`portada titular a ${ancho}×${alto}: cabe, deja ver la maqueta y el enlace no entra`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    const letra = page.waitForResponse((r) => r.url().includes('source-serif'));
    await cargar(page);
    await expect(bajar(page)).toBeEnabled({ timeout: 60_000 });
    expect((await letra).ok()).toBe(true);
    const titulo = page.getByRole('heading', { level: 1, name: NOMBRE });
    await expect(titulo).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.zocalo .escudo')).toBeVisible();
    await expect(page.getByText('Bienvenida de prueba.')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.placa')).toHaveCount(0);
    expect(await estilo(page, '.zocalo', 'background-color')).toBe('rgb(23, 51, 60)');
    expect(await estilo(page, '.acento', 'color')).toBe('rgb(229, 183, 126)');
    expect((await page.locator('.zocalo').boundingBox())!.y).toBeGreaterThan(alto * 0.3);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#17333c');

    const enlace = page.getByRole('link', { name: WEB.nombre });
    await expect(enlace).toHaveAttribute('href', WEB.url);
    await expect(enlace).toBeInViewport({ ratio: 1 });
    await enlace.click();
    await expect(page.locator('.portada')).toBeVisible();
    await bajar(page).focus();
    await page.keyboard.press('Tab');
    await expect(enlace).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('.portada')).toBeVisible();
  });
}

test('dentro, el rótulo, el plano y los ajustes llevan el tema', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await cargar(page);
  await bajar(page).click({ timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
  expect(await estilo(page, '.mapa', 'background-color')).not.toBe('rgb(230, 237, 248)');
  await page.keyboard.press('o');
  const panel = page.getByRole('dialog', { name: 'Ajustes' });
  await expect(panel.getByRole('link', { name: WEB.nombre })).toHaveAttribute('href', WEB.url);
  expect(await estilo(page, '.ajustes h2', 'font-family')).toContain('Source Serif 4');
  expect(await estilo(page, '.ajustes [aria-pressed="true"]', 'background-color')).toBe('rgb(20, 86, 111)');
});

test('con la placa, el tema cambia colores y letra sin quitar el azulejo', async ({ page }) => {
  await cargar(page, { colores: { principal: '#2f6652' }, titulo: { letra: 'georgia' }, web: WEB });
  await expect(bajar(page)).toBeEnabled({ timeout: 60_000 });
  const placa = page.locator('.portada > h1.placa');
  await expect(placa).toBeVisible();
  expect(await estilo(page, '.placa', 'color')).toBe('rgb(47, 102, 82)');
  expect(await estilo(page, '.placa', 'box-shadow')).toContain('inset');
  await expect(page.getByRole('link', { name: WEB.nombre })).toBeVisible();
});
