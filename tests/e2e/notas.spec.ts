import { devices, expect, test } from '@playwright/test';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

test('las notas se guardan en el navegador, con la vista y sin mover al jugador', async ({ page }) => {
  test.skip(!pending, 'usa la escena mínima');
  await instalarFixture(page);
  const externas: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET') externas.push(r.url());
  });
  await page.goto(`${scene}/?go`);
  await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Nota/ })).toHaveCount(0);

  await page.goto(`${scene}/?go&notas`);
  await expect(page.getByRole('button', { name: /^Nota/ })).toBeVisible();
  const lugar = () =>
    page.evaluate(() => {
      const { x, z } = (window as any).__jugador;
      return [x, z];
    });
  await expect.poll(() => page.evaluate(() => !!(window as any).__jugador)).toBe(true);
  const antes = await lugar();
  await page.keyboard.press('n');
  const campo = page.getByRole('textbox', { name: 'Qué hay que corregir' });
  await expect(campo).toBeFocused();
  await campo.pressSequentially('puerta verde, wasd');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await lugar()).toEqual(antes);
  await page.reload();
  await expect(page.getByRole('button', { name: /^Nota.*· 1$/ })).toBeVisible();
  const [nota] = await page.evaluate(() => JSON.parse(localStorage.getItem('pueblo-notas:fixture')!));
  expect(nota.texto).toBe('puerta verde, wasd');
  expect(new URL(nota.vista).searchParams.get('pos')).toBeTruthy();
  expect(externas).toEqual([]);
});

test('en el móvil, arrastrar desde un botón mira sin pulsarlo y «Atrás» vuelve a la portada', async ({ browser }) => {
  test.skip(!pending, 'usa la escena mínima');
  const context = await browser.newContext(devices['iPhone 13']);
  try {
    const page = await context.newPage();
    // Sonda: los últimos eventos, para distinguir un clic que el visor descarta de uno que el navegador no crea.
    await page.addInitScript(() => {
      const w = window as any,
        vistos: [Event, number][] = [];
      for (const t of ['pointerdown', 'pointerup', 'pointercancel', 'click'])
        addEventListener(
          t,
          (e) => {
            vistos.push([e, performance.now()]);
            if (vistos.length > 12) vistos.shift();
          },
          true,
        );
      // `anulado` en un clic: aún estaba puesto el descarte posterior a un arrastre.
      w.__sonda = () =>
        vistos.map(([e, atendido]) => ({
          tipo: e.type,
          creado: Math.round(e.timeStamp),
          atendido: Math.round(atendido),
          anulado: e.defaultPrevented,
          en:
            (e.target as Element).closest('button, [role=button]')?.getAttribute('class') ??
            (e.target as Element).tagName,
        }));
    });
    await instalarFixture(page);
    await page.goto(`${scene}/`);
    await page.getByRole('button', { name: /^Bajar a la calle$/ }).tap();
    const boton = page.getByRole('button', { name: 'Vista aérea', exact: true });
    await expect(boton).toBeVisible();
    const caja = (await boton.boundingBox())!;
    const cdp = await context.newCDPSession(page);
    const x = caja.x + caja.width / 2,
      y = caja.y + caja.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
    for (const d of [15, 40, 70])
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - d, y, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(boton).toBeVisible();
    await expect.poll(() => page.evaluate(() => localStorage.getItem('pueblo-mira'))).toBe('1');
    // Desde «Ajustes» tampoco se abre el panel al arrastrar.
    const ajustes = page.getByRole('button', { name: 'Ajustes', exact: true });
    const otra = (await ajustes.boundingBox())!;
    const ax = otra.x + otra.width / 2,
      ay = otra.y + otra.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: ax, y: ay, id: 1 }] });
    for (const d of [15, 40, 70])
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: ax - d, y: ay, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // Tras un arrastre, el visor descarta los clics durante 60 ms: nadie toca tan rápido, pero la prueba sí.
    await page.evaluate(() => new Promise((r) => setTimeout(r, 100)));
    // En CI, Chromium a veces entrega el toque sin crear su clic: solo entonces se vuelve a tocar.
    const abierto = page.getByRole('button', { name: 'Cerrar plano' });
    for (let intento = 1; ; intento++) {
      await page.getByRole('button', { name: 'Abrir plano' }).tap();
      const visible = await abierto.waitFor({ timeout: 5000 }).then(
        () => true,
        () => false,
      );
      if (visible) break;
      const eventos: { tipo: string }[] = await page.evaluate(() => (window as any).__sonda());
      if (intento === 3 || eventos.at(-1)?.tipo === 'click')
        throw new Error(`El plano no se abre al tocarlo: ${JSON.stringify(eventos)}`);
    }
    await page.goBack();
    await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('button', { name: /^Continuar$/ })).toBeVisible();
  } finally {
    await context.close();
  }
});
