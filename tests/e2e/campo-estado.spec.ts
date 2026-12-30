import { devices, expect, test, type Browser } from '@playwright/test';
import { escenaPrueba, instalarFixture, norte } from './fixture';
import { pending, scene } from './settings';

const casa = (id: string, x: number, uso = 'residencial') => ({
  ...escenaPrueba.edificios[0],
  id,
  uso,
  p: [x, -9, x, -5, x + 6, -5, x + 6, -9],
});
const escena = {
  ...escenaPrueba,
  edificios: [casa('muro-prueba', -3), casa('lista', 8), casa('nave', -15, 'industrial')],
};
const avance = {
  version: 1,
  tipo: 'pueblo-3d/estado-campo',
  municipio: 'fixture',
  origen: escenaPrueba.origen,
  actualizado: '2026-05-01',
  terminadas: ['lista'],
  propuestas: [],
  conFotos: ['muro-prueba'],
};

async function abrir(browser: Browser, ruta: string, recurso: object | null) {
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    permissions: ['accelerometer', 'gyroscope', 'magnetometer'],
  });
  const page = await context.newPage();
  await instalarFixture(page);
  await page.route('**/data/pueblo.json', (r) => r.fulfill({ json: escena }));
  await page.route('**/data/fixture-estado.json', (r) =>
    recurso ? r.fulfill({ json: recurso }) : r.fulfill({ status: 404, body: '' }),
  );
  await page.goto(`${scene}/?${ruta}&go&calidad=baja`);
  await page.getByRole('button', { name: 'Empezar' }).tap();
  await norte(page);
  return { context, page };
}

test.beforeEach(() => test.skip(!pending, 'usa la escena mínima'));

test('el vecino ve si una casa ya está, el plano y cuántas quedan', async ({ browser }) => {
  const { context, page } = await abrir(browser, 'campo', avance);
  try {
    // La que tiene fotos pero no está aprobada sigue pidiendo fotos.
    await expect(page.locator('.campo-casa p')).toContainText('Faltan fotos');
    await page.getByRole('button', { name: 'Abrir plano' }).tap();
    const plano = page.getByRole('region', { name: 'Avance del pueblo' });
    await expect(plano).toContainText('Casas terminadas: 1 · quedan 1');
    await expect(plano.getByRole('listitem')).toHaveText(['✓Ya está', 'Faltan fotos', 'Otros edificios', 'Tus fotos']);
    await plano.getByRole('button', { name: 'Cerca de mí' }).tap();
    await expect(plano.getByRole('button', { name: 'Cerca de mí' })).toHaveAttribute('aria-pressed', 'true');
    for (const b of await plano.getByRole('button').all())
      expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await page.getByRole('button', { name: 'Cerrar plano' }).tap({ position: { x: 100, y: 100 } });
    await expect(plano).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('el equipo ve los cuatro estados', async ({ browser }) => {
  const { context, page } = await abrir(browser, 'campo=equipo', avance);
  try {
    await expect(page.locator('.campo-casa p')).toContainText('Con fotos');
    await page.getByRole('button', { name: 'Abrir plano' }).tap();
    await expect(page.getByRole('region', { name: 'Avance del pueblo' }).getByRole('listitem')).toHaveText([
      '✓Terminada 1',
      '?Propuesta 0',
      '•Con fotos 1',
      'Sin datos 0',
      'Otros edificios',
      'Tus fotos',
    ]);
  } finally {
    await context.close();
  }
});

for (const [caso, recurso] of [
  ['falta', null],
  ['es de otro pueblo', { ...avance, municipio: 'otro' }],
] as const) {
  test(`si el avance ${caso}, se dice y no hay cifras`, async ({ browser }) => {
    const { context, page } = await abrir(browser, 'campo', recurso);
    try {
      await expect(page.locator('.campo-casa p')).toContainText('muro-prueba');
      await page.getByRole('button', { name: 'Abrir plano' }).tap();
      const plano = page.getByRole('region', { name: 'Avance del pueblo' });
      await expect(plano).toContainText('No se ha podido cargar el avance del pueblo.');
      await expect(plano).not.toContainText('Casas terminadas');
    } finally {
      await context.close();
    }
  });
}
