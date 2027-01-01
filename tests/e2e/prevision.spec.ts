import { expect, test, type Page } from '@playwright/test';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

test.skip(!pending, 'usa la escena mínima');

const horaBase = Date.parse('2026-04-12T00:00:00Z') / 1000;
function respuestaPrevision(codigoAhora = 0, inicio = horaBase) {
  const horas = Array.from({ length: 25 }, (_, i) => inicio + i * 3600);
  return {
    hourly: {
      time: horas,
      weather_code: horas.map((time) => (time === inicio + 14 * 3600 ? codigoAhora : 0)),
      cloud_cover: horas.map(() => 80),
      visibility: horas.map(() => 9000),
      precipitation: horas.map((time) => (time === inicio + 14 * 3600 ? 1 : 0)),
      snowfall: horas.map(() => 0),
      wind_speed_10m: horas.map(() => 12),
    },
  };
}

async function instalarRespuesta(page: Page, response: unknown) {
  await page.route('https://api.open-meteo.com/**', (route) => route.fulfill({ json: response }));
}

const ajustes = (page: Page) => page.getByRole('button', { name: /^Ajustes/ });
const dialogo = (page: Page) => page.getByRole('dialog', { name: 'Ajustes' });
const modo = (page: Page, name: string) =>
  dialogo(page).getByRole('group', { name: 'Cielo' }).getByRole('button', { name, exact: true });

test('solicita 25 horas UTC y selecciona Previsión por defecto', async ({ page }) => {
  await page.clock.setFixedTime('2026-04-12T14:25:00Z');
  let requestUrl = '';
  await instalarFixture(page);
  await page.route('https://api.open-meteo.com/**', async (route) => {
    requestUrl = route.request().url();
    await route.fulfill({ json: respuestaPrevision() });
  });
  await page.goto(`${scene}/?go&calidad=normal&hora=17`);
  await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
  await ajustes(page).click();
  await expect(modo(page, 'Previsión')).toHaveAttribute('aria-pressed', 'true');
  await expect(dialogo(page).getByText('Consultando previsión…')).toBeHidden();
  await expect(dialogo(page).getByText('Previsión: Open-Meteo')).toBeVisible();
  const query = new URL(requestUrl).searchParams;
  expect(query.get('forecast_hours')).toBe('25');
  expect(query.get('hourly')).toBe('weather_code,cloud_cover,visibility,precipitation,snowfall,wind_speed_10m');
  expect(query.get('timeformat')).toBe('unixtime');
  expect(query.get('timezone')).toBe('GMT');
});

test('usa la previsión de la hora UTC real aunque Hora solar esté fijada', async ({ page }) => {
  await page.clock.setFixedTime('2026-04-12T14:25:00Z');
  await instalarFixture(page);
  await instalarRespuesta(page, respuestaPrevision(65));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(`${scene}/?go&calidad=normal&hora=17&perf=panel`);
  await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
  await expect
    .poll(
      () =>
        page.evaluate(
          () => (window as Window & { __perf?: { grupos: Record<string, number> } }).__perf?.grupos.precipitation ?? 0,
        ),
      { timeout: 30_000 },
    )
    .toBeGreaterThan(0);
  await ajustes(page).click();
  await expect(modo(page, 'Previsión')).toHaveAttribute('aria-pressed', 'true');
  await expect(dialogo(page).getByText('Previsión: Open-Meteo')).toBeVisible();
});

test('reutiliza la previsión al recargar y la renueva tras 24 horas', async ({ page }) => {
  await page.clock.setFixedTime('2026-04-12T14:25:00Z');
  let solicitudes = 0;
  await instalarFixture(page);
  await page.route('https://api.open-meteo.com/**', async (route) => {
    solicitudes += 1;
    await route.fulfill({ json: respuestaPrevision(0, solicitudes === 1 ? horaBase : horaBase + 86_400) });
  });
  await page.goto(`${scene}/?go&calidad=baja`);
  await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
  await ajustes(page).click();
  await expect(dialogo(page).getByText('Previsión: Open-Meteo')).toBeVisible();
  expect(solicitudes).toBe(1);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
  await ajustes(page).click();
  await expect(dialogo(page).getByText('Previsión: Open-Meteo')).toBeVisible();
  expect(solicitudes).toBe(1);

  await page.clock.setFixedTime('2026-04-13T14:25:00Z');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
  await expect(page.getByText('Previsión: Open-Meteo')).toBeVisible();
  expect(solicitudes).toBe(2);
});

for (const [nombre, interceptar] of [
  ['429', (page: Page) => page.route('https://api.open-meteo.com/**', (route) => route.fulfill({ status: 429 }))],
  [
    'respuesta inválida',
    (page: Page) => page.route('https://api.open-meteo.com/**', (route) => route.fulfill({ json: { hourly: {} } })),
  ],
  ['sin red', (page: Page) => page.route('https://api.open-meteo.com/**', (route) => route.abort('failed'))],
] as const) {
  test(`${nombre} muestra el fallback decorativo`, async ({ page }) => {
    await page.clock.setFixedTime('2026-04-12T14:25:00Z');
    await instalarFixture(page);
    await interceptar(page);
    await page.goto(`${scene}/?go&calidad=baja`);
    await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
    await ajustes(page).click();
    await expect(dialogo(page).getByText('Previsión no disponible')).toBeVisible({ timeout: 15_000 });
    await expect(modo(page, 'Previsión')).toHaveAttribute('aria-pressed', 'true');
  });
}

test('una consulta lenta vuelve al cielo decorativo', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-04-12T14:25:00Z') });
  await instalarFixture(page);
  await page.route('https://api.open-meteo.com/**', () => {
    // Deja la petición pendiente para que el visor la aborte por su tiempo límite.
  });
  const solicitud = page.waitForRequest('https://api.open-meteo.com/**');
  await page.goto(`${scene}/?go&calidad=baja`);
  await solicitud;
  await page.clock.fastForward(5_001);
  await ajustes(page).click();
  await expect(dialogo(page).getByText('Previsión no disponible')).toBeVisible({ timeout: 15_000 });
  await expect(modo(page, 'Previsión')).toHaveAttribute('aria-pressed', 'true');
});
