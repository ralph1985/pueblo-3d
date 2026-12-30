import { expect, test, type Page } from '@playwright/test';
import { fin, instalarFixture, escenaPrueba } from './fixture';
import { pending, scene } from './settings';

async function abrir(page: Page, query = 'modelo=original') {
  await instalarFixture(page);
  await page.goto(`${scene}/?${query}`);
}

async function esperarEstado(page: Page, listo: boolean) {
  const entrar = page.getByRole('button', {
    name: listo ? 'Bajar a la calle' : 'No se ha podido cargar el pueblo',
    exact: true,
  });
  await expect(entrar).toBeVisible();
  if (listo) await expect(entrar).toBeEnabled();
  else await expect(entrar).toBeDisabled();
}

test('la escena base correcta llega a la interfaz y conserva sus atribuciones', async ({ page }) => {
  test.skip(!pending, 'solo se aplica al fixture de la rama común');
  await abrir(page);
  await esperarEstado(page, true);
  await page.getByRole('button', { name: /Catastro · IGN/ }).click();
  await expect(page.getByText('Geometría sintética local')).toBeVisible();
});

test('una escena base ausente deja el estado de error visible', async ({ page }) => {
  test.skip(!pending, 'solo se aplica al fixture de la rama común');
  await instalarFixture(page);
  await page.route('**/data/pueblo.json', (route) => route.fulfill({ status: 404 }));
  await page.goto(`${scene}/?modelo=original`);
  await esperarEstado(page, false);
});

test('una escena base truncada deja el estado de error visible', async ({ page }) => {
  test.skip(!pending, 'solo se aplica al fixture de la rama común');
  await instalarFixture(page);
  await page.route('**/data/terreno.bin', (route) => route.fulfill({ body: Buffer.alloc(fin - 1) }));
  await page.goto(`${scene}/?modelo=original`);
  await esperarEstado(page, false);
});

test('una escena de otro municipio deja el estado de error visible', async ({ page }) => {
  test.skip(!pending, 'solo se aplica al fixture de la rama común');
  await instalarFixture(page);
  await page.route('**/data/pueblo.json', (route) =>
    route.fulfill({
      json: {
        ...escenaPrueba,
        origen: { ...escenaPrueba.origen, nombre: 'Otro municipio' },
      },
    }),
  );
  await page.goto(`${scene}/?modelo=original`);
  await esperarEstado(page, false);
});

test('los recursos opcionales fallidos no bloquean la escena base', async ({ page }) => {
  test.skip(!pending, 'solo se aplica al fixture de la rama común');
  await instalarFixture(page);
  const opcionales: string[] = [];
  await page.route('**/data/fixture-*.json', async (route) => {
    opcionales.push(new URL(route.request().url()).pathname.split('/').at(-1)!);
    await route.fulfill({ status: 404 });
  });
  await page.goto(`${scene}/?modelo=personalizado`);
  await esperarEstado(page, true);
  expect(opcionales.sort()).toEqual(['fixture-inventario.json', 'fixture-lidar.json']);
});

test('los modos de URL seleccionan los recursos opcionales observables', async ({ page }) => {
  test.skip(!pending, 'solo se aplica al fixture de la rama común');
  await instalarFixture(page);
  const opcionales: string[] = [];
  await page.route('**/data/fixture-*.json', async (route) => {
    opcionales.push(new URL(route.request().url()).pathname.split('/').at(-1)!);
    await route.fulfill({ status: 404 });
  });
  await page.goto(`${scene}/?modelo=original&inspector=1`);
  await esperarEstado(page, true);
  expect(opcionales).toEqual(['fixture-inventario.json']);
  opcionales.length = 0;
  await page.goto(`${scene}/?modelo=lidar`);
  await esperarEstado(page, true);
  expect(opcionales).toEqual(['fixture-lidar.json']);
  opcionales.length = 0;
  await page.goto(`${scene}/?modelo=personalizado&enriquecimiento=0&inspector=1`);
  await esperarEstado(page, true);
  expect(opcionales.sort()).toEqual(['fixture-inventario.json', 'fixture-lidar.json']);
  opcionales.length = 0;
  await page.goto(`${scene}/?modelo=personalizado`);
  await esperarEstado(page, true);
  expect(opcionales.sort()).toEqual(['fixture-inventario.json', 'fixture-lidar.json']);
});
