import { expect, test } from '@playwright/test';
import { municipio, scene } from './settings';

const endpoint = process.env.VITE_PRESENCE_CONVEX_URL;
const countText = /^Hay (\d+) palomareños? viendo el pueblo$/;

test.use({ viewport: { width: 640, height: 900 } });

test('la portada de Palomares invita a explorar con otros vecinos', async ({ page }) => {
  test.skip(municipio.id !== 'palomares' || !endpoint, 'requiere Palomares y el servicio de presencia');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${scene}/?calidad=baja&tiempo=decorativo`);
  await page.getByRole('button', { name: 'Explora con otros vecinos' }).click();
  const dialog = page.getByRole('dialog', { name: 'Vecinos en la maqueta' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cerrar panel de vecinos' }).click();
  await page.getByRole('button', { name: 'Bajar a la calle' }).click();
  await expect(page.locator('.portada')).toBeHidden();
});

test('Vecinos muestra las opciones y su explicación en una pantalla estrecha', async ({ page }) => {
  test.skip(municipio.id !== 'palomares' || !endpoint, 'requiere Palomares y el servicio de presencia');
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto(`${scene}/?calidad=baja&tiempo=decorativo`);
  await page.getByRole('button', { name: 'Explora con otros vecinos' }).click();
  const dialog = page.getByRole('dialog', { name: 'Vecinos en la maqueta' });
  for (const control of [
    dialog.getByRole('switch', { name: 'Soy de Palomares' }),
    dialog.getByRole('switch', { name: 'Compartir mi posición en la maqueta' }),
    dialog.getByText('Activa «Soy de Palomares» para poder compartir tu posición virtual.'),
    dialog.getByText('Privacidad de Vecinos', { exact: true }),
  ]) {
    await expect(control).toBeInViewport({ ratio: 1 });
  }
  await page.setViewportSize({ width: 568, height: 210 });
  const privacidad = dialog.getByText('Privacidad de Vecinos', { exact: true });
  await privacidad.click();
  await expect(dialog.getByText('Contador de presencia.', { exact: true })).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cerrar panel de vecinos' })).toBeInViewport({ ratio: 1 });
});

test('Vecinos conserva el apartado de Ajustes al abrir y cerrar con el teclado', async ({ page }) => {
  test.skip(municipio.id !== 'palomares' || !endpoint, 'requiere Palomares y el servicio de presencia');
  await page.goto(`${scene}/?go&calidad=baja&tiempo=decorativo`);
  await page.getByRole('button', { name: /^Ajustes/ }).click();
  const ajustes = page.getByRole('dialog', { name: 'Ajustes' });
  await expect(ajustes.getByRole('switch', { name: /Soy de Palomares|Compartir mi posición/ })).toHaveCount(0);
  await ajustes.getByRole('button', { name: 'Novedades' }).click();
  const volver = ajustes.getByRole('button', { name: 'Volver a los ajustes' });
  await expect(volver).toBeFocused();
  await page.keyboard.press('p');
  const vecinos = page.getByRole('dialog', { name: 'Vecinos en la maqueta' });
  await expect(vecinos).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(vecinos).toHaveCount(0);
  await expect(volver).toBeFocused();
  await volver.click();
  await expect(ajustes.getByRole('switch', { name: 'Contribuir a las estadísticas' })).toBeVisible();
});

test('el recuento y el panel de vecinos están disponibles en los dos tamaños de plano', async ({ page }) => {
  test.skip(municipio.id !== 'palomares' || !endpoint, 'requiere Palomares y el servicio de presencia');
  await page.goto(`${scene}/?go&calidad=baja&tiempo=decorativo`);
  const vecinos = page.getByRole('button', { name: 'Vecinos' });
  await expect(vecinos).toBeVisible({ timeout: 60_000 });
  const mini = await page.getByRole('button', { name: 'Abrir plano' }).boundingBox();
  const badge = await vecinos.boundingBox();
  expect(badge!.x + badge!.width).toBeLessThan(mini!.x);
  await expect(vecinos.locator('.presence-hud-count')).toHaveText(countText, { timeout: 30_000 });
  await page.getByRole('button', { name: 'Abrir plano' }).click();
  const planoGrande = page.locator('.mapa.grande');
  await expect(vecinos.locator('.presence-hud-count')).toHaveText(countText);
  expect((await vecinos.boundingBox())!.x).toBeGreaterThan((await planoGrande.boundingBox())!.x);
  await vecinos.click();
  const dialog = page.getByRole('dialog', { name: 'Vecinos en la maqueta' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Cerrar panel de vecinos' }).click();
  await expect(page.getByRole('button', { name: 'Cerrar plano' })).toBeVisible();
  await page.keyboard.press('p');
  await expect(dialog).toBeVisible();
});

test('Belmontejo oculta la invitación y el acceso a vecinos', async ({ page }) => {
  test.skip(municipio.id !== 'belmontejo', 'requiere Belmontejo');
  await page.goto(`${scene}/?calidad=baja&tiempo=decorativo`);
  await expect(page.getByRole('button', { name: 'Explora con otros vecinos' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Bajar a la calle' }).click();
  await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Vecinos' })).toHaveCount(0);
});

test('la presencia se limita a Palomares y conserva la elección del visitante', async ({ page }) => {
  test.skip(!endpoint, 'requiere VITE_PRESENCE_CONVEX_URL y un backend Convex disponible');
  const sockets: string[] = [];
  page.on('websocket', (socket) => sockets.push(socket.url()));

  await page.goto(`${scene}/?go&calidad=baja&tiempo=decorativo`);
  await expect(page.getByRole('button', { name: /^Ajustes/ })).toBeVisible({ timeout: 60_000 });
  const ajustes = page.getByRole('dialog', { name: 'Vecinos en la maqueta' });

  if (municipio.id === 'belmontejo') {
    await expect(ajustes).toHaveCount(0);
    expect(sockets.some((url) => url.includes(new URL(endpoint!).host))).toBe(false);
    return;
  }

  test.skip(municipio.id !== 'palomares', `presencia no configurada para ${municipio.id}`);
  await page.getByRole('button', { name: 'Vecinos' }).click();
  const participacion = ajustes.getByRole('switch', { name: 'Soy de Palomares' });
  const contador = page.locator('.presence-hud-count');

  await expect(contador).toBeVisible({ timeout: 30_000 });
  const leerContador = async () => {
    const texto = await contador.textContent();
    const valor = texto?.match(countText)?.[1];
    expect(valor, `contador recibido: ${texto}`).toBeDefined();
    return Number(valor);
  };
  const inicial = await leerContador();
  expect(await participacion.getAttribute('aria-checked')).toBe('false');

  await participacion.click();
  await expect(participacion).toHaveAttribute('aria-checked', 'true');
  await expect.poll(leerContador, { timeout: 30_000 }).toBeGreaterThanOrEqual(inicial + 1);

  await page.reload();
  await page.getByRole('button', { name: 'Vecinos' }).click();
  const ajustesTrasCarga = page.getByRole('dialog', { name: 'Vecinos en la maqueta' });
  const participacionTrasCarga = ajustesTrasCarga.getByRole('switch', { name: 'Soy de Palomares' });
  await expect(participacionTrasCarga).toHaveAttribute('aria-checked', 'true');
  const contadorTrasCarga = page.locator('.presence-hud-count');
  await expect(contadorTrasCarga).toBeVisible({ timeout: 30_000 });
  const trasCarga = await leerContador();
  expect(trasCarga).toBeGreaterThanOrEqual(1);

  await participacionTrasCarga.click();
  await expect(participacionTrasCarga).toHaveAttribute('aria-checked', 'false');
  await expect.poll(leerContador, { timeout: 30_000 }).toBeLessThan(trasCarga);
  expect(sockets.some((url) => url.includes(new URL(endpoint!).host))).toBe(true);
});
