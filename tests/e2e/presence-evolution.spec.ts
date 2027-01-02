import { randomUUID } from 'node:crypto';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import type { InstancedMesh, Scene } from 'three';
import type { AnalyticsSummary } from '../../src/presence/client';
import { municipio, scene } from './settings';

const endpoint = process.env.VITE_PRESENCE_CONVEX_URL;
test.skip(
  municipio.id !== 'palomares' || !endpoint?.startsWith('http'),
  'requiere PUEBLO=palomares y una URL absoluta de Convex',
);
test.use({ viewport: { width: 640, height: 900 } });

const abrirAjustes = async (page: import('@playwright/test').Page) => {
  await expect(page.getByRole('button', { name: /^Ajustes/ })).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: /^Ajustes/ }).click();
  return page.getByRole('dialog', { name: 'Ajustes' });
};

const abrirVecinos = async (page: import('@playwright/test').Page) => {
  await page.getByRole('button', { name: 'Vecinos' }).click();
  return page.getByRole('dialog', { name: 'Vecinos en la maqueta' });
};

async function nuevaVentanaPublica(browser: import('@playwright/test').Browser) {
  const origin = new URL(scene).origin;
  const context = await browser.newContext({
    viewport: { width: 640, height: 900 },
    storageState: {
      cookies: [],
      origins: [
        {
          origin,
          localStorage: [
            { name: 'pueblo-tutorial', value: '1' },
            { name: 'pueblo-campo-tutorial', value: 'camara muros' },
            { name: 'pueblo-ajustes', value: '{"navidad":"nunca"}' },
          ],
        },
      ],
    },
  });
  return { context, page: await context.newPage() };
}

test('el resumen público está disponible con las dos participaciones apagadas', async ({ page }) => {
  await page.goto(`${scene}/?go&calidad=baja`);
  const ajustes = await abrirAjustes(page);

  await expect(ajustes.getByRole('switch', { name: 'Soy de Palomares' })).toHaveCount(0);
  await ajustes.getByRole('button', { name: 'Cerrar ajustes' }).click();
  const vecinos = await abrirVecinos(page);
  const vecindad = vecinos.getByRole('switch', { name: 'Soy de Palomares' });
  await expect(vecindad).toHaveAttribute('aria-checked', 'false');
  await expect(vecinos.getByRole('switch', { name: 'Compartir mi posición en la maqueta' })).toBeDisabled();
  await vecinos.getByRole('button', { name: 'Cerrar panel de vecinos' }).click();
  await page.getByRole('button', { name: /^Ajustes/ }).click();
  const ajustesActuales = page.getByRole('dialog', { name: 'Ajustes' });
  await expect(ajustesActuales.getByRole('switch', { name: 'Contribuir a las estadísticas' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await ajustesActuales.getByRole('button', { name: 'Estadísticas de la maqueta' }).click();

  const panel = page.getByRole('dialog', { name: 'Estadísticas de la maqueta' });
  await expect(panel.getByRole('heading', { name: 'Visitas a la maqueta' })).toBeVisible({ timeout: 30_000 });
});

test('una visita consentida y un paseo aparecen en el panel de un contexto nuevo', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(150_000);
  await page.goto(`${scene}/?go&calidad=baja`);
  const ajustes = await abrirAjustes(page);
  await ajustes.getByRole('button', { name: 'Cerrar ajustes' }).click();
  const vecinos = await abrirVecinos(page);
  await expect(vecinos.getByRole('switch', { name: 'Soy de Palomares' })).toHaveAttribute('aria-checked', 'false');
  await expect(vecinos.getByRole('switch', { name: 'Compartir mi posición en la maqueta' })).toBeDisabled();
  const getTotals = async () => {
    const response = await request.post(new URL('/api/query', endpoint).href, {
      data: { path: 'analytics:summary', args: { municipalityId: 'palomares', days: 7 } },
    });
    expect(response.ok()).toBe(true);
    const result = (await response.json()) as { status: string; value: AnalyticsSummary };
    expect(result.status).toBe('success');
    return result.value.allTime;
  };
  const baseline = await getTotals();
  await vecinos.getByRole('button', { name: 'Cerrar panel de vecinos' }).click();
  await page.getByRole('button', { name: /^Ajustes/ }).click();
  const settings = page.getByRole('dialog', { name: 'Ajustes' });
  const analyticsSwitch = settings.getByRole('switch', { name: 'Contribuir a las estadísticas' });
  await analyticsSwitch.click();
  await expect(analyticsSwitch).toHaveAttribute('aria-checked', 'true');
  await settings.getByRole('button', { name: 'Cerrar ajustes' }).click();
  const vecinosConPreferencia = await abrirVecinos(page);
  await expect(vecinosConPreferencia.getByRole('switch', { name: 'Soy de Palomares' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await expect(
    vecinosConPreferencia.getByRole('switch', { name: 'Compartir mi posición en la maqueta' }),
  ).toBeDisabled();
  await vecinosConPreferencia.getByRole('button', { name: 'Cerrar panel de vecinos' }).click();

  // Mantiene el visor visible más de un pulso y avanza a pie para enviar tiempo y distancia.
  await page.keyboard.down('w');
  await page.waitForTimeout(2_500);
  await page.keyboard.up('w');
  await expect
    .poll(
      async () => {
        const totals = await getTotals();
        return (
          totals.visits > baseline.visits &&
          totals.viewingTimeMs > baseline.viewingTimeMs &&
          totals.distanceM > baseline.distanceM
        );
      },
      { timeout: 35_000 },
    )
    .toBe(true);

  const { context: publicContext, page: publicPage } = await nuevaVentanaPublica(browser);
  try {
    await publicPage.goto(`${scene}/?go&calidad=baja`);
    const publicSettings = await abrirAjustes(publicPage);
    expect(await publicPage.evaluate(() => localStorage.getItem('pueblo-estadisticas'))).toBeNull();
    await publicSettings.getByRole('button', { name: 'Estadísticas de la maqueta' }).click();

    const panel = publicPage.getByRole('dialog', { name: 'Estadísticas de la maqueta' });
    await expect(panel.getByRole('heading', { name: 'Visitas a la maqueta' })).toBeVisible({ timeout: 30_000 });
    await expect(panel.getByText('Visitas voluntarias', { exact: true })).toBeVisible();
    await expect(panel.getByText('Tiempo total', { exact: true })).toBeVisible();
    await expect(panel.getByText('Distancia recorrida a pie', { exact: true })).toBeVisible();
    await expect(panel.getByText('Cómo se explora', { exact: true })).toBeVisible();
    await expect(panel.getByRole('img', { name: /Visitas voluntarias por día/ })).toBeVisible();
    expect(await publicPage.evaluate(() => localStorage.getItem('pueblo-estadisticas'))).toBeNull();
  } finally {
    await publicContext.close();
  }
});

function convexCalls(request: APIRequestContext) {
  return async (type: 'query' | 'mutation', path: string, args: Record<string, unknown>) => {
    const response = await request.post(new URL(`/api/${type}`, endpoint).href, { data: { path, args } });
    expect(response.ok()).toBe(true);
    const result = (await response.json()) as { status: string; value: unknown };
    expect(result.status).toBe('success');
    return result.value;
  };
}

test('Convex solo entrega posiciones a quien comparte y las retira al desmarcarse', async ({ request }) => {
  const municipalityId = 'palomares';
  const first = { municipalityId, sessionId: randomUUID() };
  const second = { municipalityId, sessionId: randomUUID() };
  const guest = { municipalityId, sessionId: randomUUID() };
  const call = convexCalls(request);
  const visible = (person: typeof first) => call('query', 'position:list', person);
  try {
    for (const person of [first, second, guest]) await call('mutation', 'presence:heartbeat', person);
    await call('mutation', 'position:publish', { ...first, x: 34, z: 18 });
    expect(await visible(first)).toEqual([]);
    expect(await visible(guest)).toEqual([]);
    await call('mutation', 'position:publish', { ...second, x: 18, z: 34 });
    expect(await visible(first)).toEqual([{ id: expect.any(String), x: 18, z: 34 }]);
    const points = await visible(second);
    expect(points).toEqual([{ id: expect.any(String), x: 34, z: 18 }]);
    expect(JSON.stringify(points)).not.toContain(first.sessionId);
    await call('mutation', 'position:hide', first);
    expect(await visible(first)).toEqual([]);
    expect(await visible(second)).toEqual([]);
  } finally {
    for (const person of [first, second, guest]) await call('mutation', 'presence:leave', person);
  }
});

type TestScene = Window & { __escena?: Scene; __jugador?: { x: number; y: number; z: number } };

const avatarMesh = (page: Page, name = 'resident-avatar-heads') =>
  page.evaluate((meshName) => {
    const scene = (window as TestScene).__escena;
    const mesh = scene?.getObjectByName(meshName) as InstancedMesh | undefined;
    if (!mesh?.count) return null;
    const data = mesh.instanceMatrix.array;
    return { x: data[12], y: data[13], z: data[14] };
  }, name);

test('la posición compartida aparece como un avatar 3D y desaparece al quitar el permiso', async ({
  page,
  request,
}) => {
  const peer = { municipalityId: 'palomares', sessionId: randomUUID() };
  const call = convexCalls(request);
  await page.goto(`${scene}/?go&perf&calidad=baja`);
  await expect.poll(() => page.evaluate(() => Boolean((window as TestScene).__jugador))).toBe(true);
  const spawn = await page.evaluate(() => (window as TestScene).__jugador!);
  const x = Math.round(spawn.x + 12);
  const z = Math.round(spawn.z + 8);
  await call('mutation', 'presence:heartbeat', peer);
  try {
    await call('mutation', 'position:publish', { ...peer, x, z });
    expect(await avatarMesh(page)).toBeNull();
    const vecinos = await abrirVecinos(page);
    expect(await avatarMesh(page)).toBeNull();
    await vecinos.getByRole('switch', { name: 'Soy de Palomares' }).click();
    const compartir = vecinos.getByRole('switch', { name: 'Compartir mi posición en la maqueta' });
    await compartir.click();
    await expect.poll(() => avatarMesh(page)).toMatchObject({ x: expect.closeTo(x, 1), z: expect.closeTo(z, 1) });
    expect(Math.abs((await avatarMesh(page))!.y - spawn.y)).toBeLessThan(9);
    await call('mutation', 'position:publish', { ...peer, x: x + 4, z });
    await expect.poll(() => avatarMesh(page)).toMatchObject({ x: expect.closeTo(x + 4, 1), z: expect.closeTo(z, 1) });
    await compartir.click();
    await expect.poll(() => avatarMesh(page)).toBeNull();
  } finally {
    await call('mutation', 'presence:leave', peer);
  }
});

test('la presencia cambia entre pájaro, dron y radiocontrol con su altura virtual', async ({ page, request }) => {
  const peer = { municipalityId: 'palomares', sessionId: randomUUID() };
  const call = convexCalls(request);
  await page.goto(`${scene}/?go&perf&calidad=baja`);
  await expect.poll(() => page.evaluate(() => Boolean((window as TestScene).__jugador))).toBe(true);
  const spawn = await page.evaluate(() => (window as TestScene).__jugador!);
  const x = Math.round(spawn.x + 12);
  const z = Math.round(spawn.z + 8);
  const vecinos = await abrirVecinos(page);
  await vecinos.getByRole('switch', { name: 'Soy de Palomares' }).click();
  await vecinos.getByRole('switch', { name: 'Compartir mi posición en la maqueta' }).click();
  await vecinos.getByRole('button', { name: 'Cerrar panel de vecinos' }).click();
  await call('mutation', 'presence:heartbeat', peer);
  const publishPeer = (mode: string, height: number) =>
    call('mutation', 'position:publish', {
      ...peer,
      x,
      z,
      pose: { mode, height, yaw: 0 },
    });
  try {
    await publishPeer('walk', 0);
    await expect.poll(() => avatarMesh(page)).not.toBeNull();
    const walkingY = (await avatarMesh(page))!.y;
    for (const [mode, key, height, mesh] of [
      ['bird', 'v', 25, 'resident-avatar-birds'],
      ['drone', 'f', 14, 'resident-avatar-drones'],
      ['car', 'k', 0, 'resident-avatar-cars'],
    ] as const) {
      await page.keyboard.press(key);
      await publishPeer(mode, height);
      await expect
        .poll(async () => {
          const peers = (await call('query', 'position:list', peer)) as Array<{
            pose?: { mode: string; height: number };
          }>;
          const pose = peers[0]?.pose;
          return pose?.mode === mode && (mode === 'car' ? pose.height === 0 : pose.height > 0);
        })
        .toBe(true);
      await expect
        .poll(async () => {
          const position = await avatarMesh(page, mesh);
          return position !== null && Math.abs(position.y - walkingY - height) < 3;
        })
        .toBe(true);
      expect(await avatarMesh(page)).toBeNull();
    }
  } finally {
    await call('mutation', 'presence:leave', peer);
  }
});

test('la posición compartida se recuerda al volver y desmarcarse borra la elección', async ({ page }) => {
  await page.goto(`${scene}/?go&calidad=baja`);
  let vecinos = await abrirVecinos(page);
  const compartir = () => vecinos.getByRole('switch', { name: 'Compartir mi posición en la maqueta' });
  const soyVecino = () => vecinos.getByRole('switch', { name: 'Soy de Palomares' });
  await soyVecino().click();
  await expect(compartir()).toHaveAttribute('aria-checked', 'false');
  await compartir().click();
  await page.reload();
  vecinos = await abrirVecinos(page);
  await expect(compartir()).toHaveAttribute('aria-checked', 'true');
  await soyVecino().click();
  await expect(compartir()).toBeDisabled();
  await soyVecino().click();
  await expect(compartir()).toHaveAttribute('aria-checked', 'false');
  await compartir().click();
  await compartir().click();
  await page.reload();
  vecinos = await abrirVecinos(page);
  await expect(compartir()).toHaveAttribute('aria-checked', 'false');
});
