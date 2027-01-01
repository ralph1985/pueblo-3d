import { expect, test } from '@playwright/test';
import { municipio, scene } from './settings';

const endpoint = process.env.VITE_PRESENCE_CONVEX_URL;
const countText = /^Hay (\d+) palomareños? viendo el pueblo$/;

test.skip(!endpoint, 'requiere VITE_PRESENCE_CONVEX_URL y un backend Convex disponible');
test.use({ viewport: { width: 640, height: 900 } });

test('la presencia se limita a Palomares y conserva la elección del visitante', async ({ page }) => {
  const sockets: string[] = [];
  page.on('websocket', (socket) => sockets.push(socket.url()));

  await page.goto(`${scene}/?go`);
  await expect(page.getByRole('button', { name: /^Ajustes/ })).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: /^Ajustes/ }).click();
  const ajustes = page.getByRole('dialog', { name: 'Ajustes' });

  if (municipio.id === 'belmontejo') {
    await expect(ajustes.getByRole('switch', { name: 'Soy de Palomares' })).toHaveCount(0);
    await expect(ajustes.getByLabel('Presencia en el pueblo')).toHaveCount(0);
    expect(sockets.some((url) => url.includes(new URL(endpoint!).host))).toBe(false);
    return;
  }

  test.skip(municipio.id !== 'palomares', `presencia no configurada para ${municipio.id}`);
  const presencia = ajustes.getByLabel('Presencia en el pueblo');
  const participacion = presencia.getByRole('switch', { name: 'Soy de Palomares' });
  const contador = presencia.getByText(countText);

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
  await page.getByRole('button', { name: /^Ajustes/ }).click();
  const ajustesTrasCarga = page.getByRole('dialog', { name: 'Ajustes' });
  const presenciaTrasCarga = ajustesTrasCarga.getByLabel('Presencia en el pueblo');
  const participacionTrasCarga = presenciaTrasCarga.getByRole('switch', { name: 'Soy de Palomares' });
  await expect(participacionTrasCarga).toHaveAttribute('aria-checked', 'true');
  const contadorTrasCarga = presenciaTrasCarga.getByText(countText);
  await expect(contadorTrasCarga).toBeVisible({ timeout: 30_000 });
  const trasCarga = await leerContador();
  expect(trasCarga).toBeGreaterThanOrEqual(1);

  await participacionTrasCarga.click();
  await expect(participacionTrasCarga).toHaveAttribute('aria-checked', 'false');
  await expect.poll(leerContador, { timeout: 30_000 }).toBeLessThan(trasCarga);
  expect(sockets.some((url) => url.includes(new URL(endpoint!).host))).toBe(true);
});
