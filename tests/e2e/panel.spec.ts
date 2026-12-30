import { devices, expect, test, type Page } from '@playwright/test';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

test.use({ viewport: { width: 640, height: 360 } });
test.skip(!pending, 'usa la escena mínima');

async function abrir(page: Page, params = 'go') {
  await instalarFixture(page);
  await page.goto(`${scene}/?${params}`);
  await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
}
const panel = (page: Page) => page.getByRole('dialog', { name: 'Ajustes' });
const boton = (page: Page) => page.getByRole('button', { name: /^Ajustes/ });
const opcion = (page: Page, nombre: string | RegExp) => panel(page).getByRole('button', { name: nombre });

test('se abre y se cierra con el botón, la O y Escape, y devuelve el foco', async ({ page }) => {
  await abrir(page);
  await expect(panel(page)).toHaveCount(0);
  await boton(page).click();
  await expect(panel(page)).toBeFocused();
  await expect(panel(page)).not.toHaveAttribute('aria-modal', /.*/);
  await opcion(page, 'Cerrar ajustes').click();
  await expect(panel(page)).toHaveCount(0);
  await expect(boton(page)).toBeFocused();

  await page.keyboard.press('o');
  await expect(panel(page)).toBeFocused();
  await page.keyboard.press('o');
  await expect(panel(page)).toHaveCount(0);
  await expect(boton(page)).toBeFocused();

  await page.keyboard.press('o');
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(boton(page)).toBeFocused();

  // Desde un deslizador, donde los demás atajos no actúan, la O también cierra.
  await page.keyboard.press('o');
  await panel(page).getByRole('slider', { name: 'Hora' }).fill('12');
  await panel(page).getByRole('slider', { name: 'Hora' }).focus();
  await page.keyboard.press('o');
  await expect(panel(page)).toHaveCount(0);
});

test('elegir modo cierra el panel', async ({ page }) => {
  await abrir(page);
  for (const [modo, texto] of [
    [/^Vista aérea/, /Bajar a la calle/],
    [/^Dron/, /Bajar a la calle/],
    ['A pie', /Vista aérea/],
  ] as const) {
    await boton(page).click();
    await opcion(page, modo).click();
    await expect(panel(page)).toHaveCount(0);
    await expect(page.locator('.boton-mando').first()).toHaveText(texto);
    await boton(page).click();
    await expect(opcion(page, modo)).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
  }
});

const escena = (page: Page) =>
  page.evaluate(() => {
    const nombres = new Set<string>();
    let sombra = false,
      luz = '';
    (window as any).__escena?.traverse((o: any) => {
      nombres.add(o.name);
      if (o.isDirectionalLight) {
        sombra = o.castShadow;
        luz = `${o.intensity.toFixed(3)} ${o.color.getHexString()}`;
      }
    });
    return { sombra, luz, matas: nombres.has('matas') };
  });

test('la hora y la calidad cambian en marcha, sin recrear el lienzo', async ({ page }) => {
  await abrir(page, 'perf&go&calidad=normal&hora=12');
  await page.waitForFunction(() => (window as any).__perf?.triangulos > 0, null, { timeout: 30_000 });
  await page.evaluate(() => document.querySelector('canvas[data-engine]')!.setAttribute('data-primero', ''));
  const mediodia = await escena(page);
  expect(mediodia).toMatchObject({ sombra: true, matas: true });
  await boton(page).click();
  const hora = panel(page).getByRole('slider', { name: 'Hora' });
  await expect(hora).toHaveAttribute('aria-valuetext', '12:00');
  await hora.fill('21.5');
  await expect(hora).toHaveAttribute('aria-valuetext', '21:30');
  await expect.poll(async () => (await escena(page)).luz, { timeout: 60_000 }).not.toBe(mediodia.luz);
  await opcion(page, 'Ligera').click();
  await expect.poll(() => escena(page), { timeout: 60_000 }).toMatchObject({ sombra: false, matas: false });
  await panel(page).getByText('Efectos', { exact: true }).click();
  await expect(panel(page).getByRole('switch', { name: 'Sombras' })).toBeDisabled();
  await expect(panel(page)).toBeVisible();
  await expect(page.locator('canvas[data-primero]')).toHaveCount(1);
});

test('la calidad y los efectos se recuerdan al recargar y la hora no', async ({ page }) => {
  await abrir(page);
  await boton(page).click();
  await opcion(page, 'Alta').click();
  await panel(page).getByRole('slider', { name: 'Hora' }).fill('12');
  await panel(page).getByText('Efectos', { exact: true }).click();
  const hierba = panel(page).getByRole('switch', { name: 'Hierba' });
  await hierba.click();
  await expect(hierba).toHaveAttribute('aria-checked', 'false');
  await page.reload();
  await boton(page).click();
  await expect(opcion(page, 'Alta')).toHaveAttribute('aria-pressed', 'true');
  await expect(opcion(page, 'Ahora')).toHaveAttribute('aria-pressed', 'true');
  await panel(page).getByText('Efectos', { exact: true }).click();
  await expect(hierba).toHaveAttribute('aria-checked', 'false');
});

test('en el móvil es una hoja inferior, se desplaza sin mover la vista y «Atrás» la cierra', async ({ browser }) => {
  const context = await browser.newContext(devices['iPhone 13']);
  try {
    const page = await context.newPage();
    await instalarFixture(page);
    // Sin pasar por la portada, que pediría pantalla completa y cambiaría el tamaño de la ventana.
    await page.goto(`${scene}/?go&calidad=baja`);
    await boton(page).tap();
    const caja = (await panel(page).boundingBox())!;
    const alto = page.viewportSize()!.height;
    expect(caja.height).toBeLessThanOrEqual(alto / 2 + 1);
    expect(caja.y + caja.height).toBeGreaterThanOrEqual(alto - 1);
    const cdp = await context.newCDPSession(page);
    const x = caja.x + caja.width * 0.8,
      y = caja.y + caja.height - 30;
    const tocar = (type: 'touchStart' | 'touchMove' | 'touchEnd', alto?: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: alto === undefined ? [] : [{ x, y: alto, id: 1 }] });
    await tocar('touchStart', y);
    // Con pausas: de golpe, el navegador no lo toma por un desplazamiento.
    for (let d = 10; d <= 150; d += 10) {
      await tocar('touchMove', y - d);
      await page.waitForTimeout(30);
    }
    await tocar('touchEnd');
    await expect
      .poll(() =>
        panel(page)
          .locator('.ajustes-cuerpo')
          .evaluate((e) => e.scrollTop),
      )
      .toBeGreaterThan(0);
    expect(await page.evaluate(() => localStorage.getItem('pueblo-mira'))).toBeNull();
    await expect(opcion(page, 'Cerrar ajustes')).toBeInViewport();
    await page.goBack();
    await expect(panel(page)).toHaveCount(0);
    await expect(boton(page)).toBeVisible();
  } finally {
    await context.close();
  }
});

test('Novedades enseña la última versión y Créditos las fuentes con su licencia', async ({ page }) => {
  await abrir(page);
  await boton(page).click();
  await expect(panel(page).getByText(/^Versión \d+\.\d+\.\d+$/)).toBeVisible();

  await opcion(page, 'Novedades').click();
  await expect(opcion(page, 'Volver a los ajustes')).toBeFocused();
  await expect(panel(page).getByRole('heading', { name: 'Novedades' })).toBeVisible();
  const versiones = panel(page).locator('.novedades details');
  await expect(versiones.first()).toHaveAttribute('open', '');
  await expect(versiones.first().getByRole('listitem').first()).toBeVisible();
  await expect(panel(page).locator('.novedades details[open]')).toHaveCount(1);

  // Escape sale del apartado antes que del panel, y el foco vuelve a donde estaba.
  await page.keyboard.press('Escape');
  await expect(opcion(page, 'Novedades')).toBeFocused();

  await opcion(page, 'Créditos').click();
  await expect(panel(page).getByRole('listitem').filter({ hasText: 'Fuente de prueba' })).toContainText(
    'Sin licencia publicada',
  );
  await expect(panel(page).getByRole('link', { name: 'Proyecto original de noentiendox' })).toHaveAttribute(
    'href',
    'https://github.com/noentiendox/pueblo-3d',
  );
  await opcion(page, 'Volver a los ajustes').click();
  await expect(opcion(page, 'Créditos')).toBeFocused();

  // La atribución de abajo lleva la misma lista.
  await page.keyboard.press('Escape');
  const atribucion = page.getByRole('button', { name: /Catastro · IGN/ });
  await atribucion.click();
  await expect(page.locator('.creditos').getByRole('link', { name: 'Fuente de prueba' })).toBeVisible();
});
