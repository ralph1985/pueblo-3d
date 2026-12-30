import { expect, test, type Page } from '@playwright/test';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

type Sonda = {
  __perf?: { triangulos: number };
  __coche?: {
    car: { x: number; z: number; yaw: number; vx: number; vz: number };
    camera: { near: number; position: { x: number; z: number } };
  };
  __escena: { traverse: (f: (o: { name: string }) => void) => void };
};

const car = (page: Page) =>
  page.evaluate(() => {
    const c = (window as unknown as Sonda).__coche!;
    return {
      x: c.car.x,
      yaw: c.car.yaw,
      forward: -Math.sin(c.car.yaw) * c.car.vx - Math.cos(c.car.yaw) * c.car.vz,
      speed: Math.hypot(c.car.vx, c.car.vz),
      near: c.camera.near,
      away: Math.hypot(c.camera.position.x - c.car.x, c.camera.position.z - c.car.z),
    };
  });
/** Distancia del coche al eje de calle más cercano y cuánto se alinea con él (1, del todo). */
const street = (page: Page) =>
  page.evaluate(async () => {
    const { x, z, yaw } = (window as unknown as Sonda).__coche!.car;
    const { calles } = (await (await fetch('/data/pueblo.json')).json()) as { calles: { tipo: string; p: number[] }[] };
    let best = { distance: Infinity, along: 0 };
    for (const { tipo, p } of calles) {
      if (['footway', 'steps', 'path'].includes(tipo)) continue;
      for (let k = 0; k + 5 < p.length; k += 3) {
        const dx = p[k + 3] - p[k],
          dz = p[k + 5] - p[k + 2],
          length = Math.hypot(dx, dz);
        if (!length) continue;
        const t = Math.max(0, Math.min(1, ((x - p[k]) * dx + (z - p[k + 2]) * dz) / length ** 2));
        const distance = Math.hypot(x - p[k] - dx * t, z - p[k + 2] - dz * t),
          along = Math.abs(Math.sin(yaw) * dx + Math.cos(yaw) * dz) / length;
        // En una esquina valen los dos tramos.
        if (distance < best.distance - 0.001 || (distance < best.distance + 0.001 && along > best.along))
          best = { distance, along };
      }
    }
    return best;
  });
const inScene = (page: Page) =>
  page.evaluate(() => {
    let found = false;
    (window as unknown as Sonda).__escena.traverse((o) => (found ||= o.name === 'rc-car'));
    return found;
  });
const slow = { timeout: 90_000 };

/** En la calle de la escena de prueba, mirando a lo largo de ella. */
async function open(page: Page, errors: string[]) {
  page.on('pageerror', (e) => errors.push(e.message));
  if (pending) await instalarFixture(page);
  await page.goto(`${scene}/?perf&go&calidad=baja&pos=-22,0&yaw=-90`);
  await page.waitForFunction(() => ((window as unknown as Sonda).__perf?.triangulos ?? 0) > 0, null, slow);
}

test.describe('escritorio', () => {
  test.use({ viewport: { width: 480, height: 320 }, contextOptions: { reducedMotion: 'reduce' } });

  test('el coche se conduce con el teclado, cambia de vista y se deja', async ({ page }) => {
    // Dibujando por software hay pocos fotogramas por segundo.
    test.setTimeout(420_000);
    const errors: string[] = [];
    await open(page, errors);
    await page.keyboard.press('k');
    await expect.poll(() => inScene(page), slow).toBe(true);
    const start = await car(page);
    // Se empieza desde fuera.
    await expect.poll(async () => (await car(page)).away, slow).toBeGreaterThan(1);
    await expect(page.locator('.velocimetro')).toBeVisible();

    await page.keyboard.down('w');
    await expect.poll(async () => (await car(page)).x, slow).toBeGreaterThan(start.x + 1);
    await page.keyboard.down('d');
    await expect.poll(async () => (await car(page)).yaw, slow).toBeLessThan(start.yaw - 0.3);
    await page.keyboard.up('d');
    await page.keyboard.up('w');
    await page.keyboard.down('Space');
    await expect.poll(async () => (await car(page)).speed, slow).toBeLessThan(0.05);
    await page.keyboard.up('Space');
    // Reiniciar lo devuelve al centro de una calle, parado y a lo largo de ella.
    if (pending) expect((await street(page)).distance).toBeGreaterThan(0.2);
    await page.keyboard.press('r');
    await expect.poll(async () => (await street(page)).distance, slow).toBeLessThan(0.05);
    expect((await street(page)).along).toBeGreaterThan(0.99);
    expect((await car(page)).speed).toBeLessThan(0.05);

    await page.keyboard.press('x');
    await expect.poll(async () => (await car(page)).away, slow).toBeLessThan(0.3);
    await expect.poll(async () => (await car(page)).near, slow).toBe(0.05);

    await page.keyboard.press('o');
    const settings = page.getByRole('dialog', { name: 'Ajustes' });
    await expect(settings.getByRole('button', { name: /^Coche radiocontrol/ })).toHaveAttribute('aria-pressed', 'true');
    const view = settings.getByRole('group', { name: 'Vista' });
    await expect(view.getByRole('button', { name: 'Desde el coche' })).toHaveAttribute('aria-pressed', 'true');
    await view.getByRole('button', { name: 'Desde fuera' }).click();
    await expect.poll(async () => (await car(page)).near, slow).toBe(0.1);
    // La vista del dron no cambia con la del coche.
    await settings.getByRole('button', { name: /^Dron/ }).click();
    await expect.poll(() => inScene(page), slow).toBe(false);
    await page.keyboard.press('o');
    await expect(view.getByRole('button', { name: 'Desde el dron' })).toHaveAttribute('aria-pressed', 'true');
    await settings.getByRole('button', { name: /^Coche radiocontrol/ }).click();
    await expect.poll(() => inScene(page), slow).toBe(true);

    await page.getByRole('button', { name: 'Bajar a la calle (K)' }).click();
    await expect.poll(() => inScene(page), slow).toBe(false);
    await expect(page.getByRole('button', { name: 'Reiniciar (R)' })).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as Sonda).__coche!.camera.near)).toBe(0.1);
    expect(errors).toEqual([]);
  });
});

test.describe('táctil', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    contextOptions: { reducedMotion: 'reduce' },
  });

  test('volante y pedales a la vez, marcha atrás, pérdida de foco y nada superpuesto', async ({ page }) => {
    test.setTimeout(420_000);
    const errors: string[] = [];
    await open(page, errors);
    await page.getByRole('button', { name: 'Ajustes' }).tap();
    await page
      .getByRole('dialog', { name: 'Ajustes' })
      .getByRole('button', { name: /^Coche/ })
      .tap();
    await expect.poll(() => inScene(page), slow).toBe(true);
    const start = await car(page);
    const gas = page.getByRole('button', { name: 'Acelerador' });
    const brake = page.getByRole('button', { name: 'Freno y marcha atrás' });
    await expect(gas).toBeVisible();

    for (const size of [
      { width: 390, height: 844 },
      { width: 320, height: 568 },
      { width: 844, height: 390 },
    ]) {
      await page.setViewportSize(size);
      const boxes = await page.evaluate(() =>
        ['.volante', '.gas', '.freno', '.velocimetro', '.mapa', '.botones button', '.creditos']
          .flatMap((s) => [...document.querySelectorAll(s)].map((e) => ({ s, r: e.getBoundingClientRect() })))
          .map(({ s, r }) => ({ s, x: r.x, y: r.y, w: r.width, h: r.height })),
      );
      for (const [i, a] of boxes.entries()) {
        expect(a.x >= 0 && a.y >= 0 && a.x + a.w <= size.width && a.y + a.h <= size.height, a.s).toBe(true);
        if (['.gas', '.freno', '.botones button'].includes(a.s)) expect(Math.min(a.w, a.h)).toBeGreaterThanOrEqual(44);
        for (const b of boxes.slice(i + 1)) {
          const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
          expect(overlap, `${a.s} con ${b.s} a ${size.width}x${size.height}`).toBe(false);
        }
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });

    const cdp = await page.context().newCDPSession(page);
    type Point = { x: number; y: number; id: number };
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: Point[]) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const centre = async (button: typeof gas, id: number) => {
      const box = (await button.boundingBox())!;
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, id };
    };
    const pedal = await centre(gas, 2),
      other = await centre(brake, 2),
      wheel = { x: 110, y: 700, id: 1 };

    await touch('touchStart', [wheel]);
    await touch('touchStart', [wheel, pedal]);
    await expect(gas).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await car(page)).x, slow).toBeGreaterThan(start.x + 1);
    // A la vez gira el volante, y subir o bajar ese dedo no influye.
    const turned = { ...wheel, x: 175, y: 600 };
    await touch('touchMove', [turned, pedal]);
    await expect.poll(async () => (await car(page)).yaw, slow).toBeLessThan(start.yaw - 0.3);
    // El pulgar pasa del acelerador al freno sin levantarse.
    await touch('touchMove', [wheel, other]);
    await expect(brake).toHaveAttribute('aria-pressed', 'true');
    await expect(gas).toHaveAttribute('aria-pressed', 'false');
    // Parado y con el freno mantenido, entra la marcha atrás.
    await expect.poll(async () => (await car(page)).forward, slow).toBeLessThan(-0.5);
    await touch('touchEnd', []);
    await expect(brake).toHaveAttribute('aria-pressed', 'false');

    // Al perder el foco no queda nada pisado.
    await touch('touchStart', [pedal]);
    await expect(gas).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(gas).toHaveAttribute('aria-pressed', 'false');
    await touch('touchEnd', []);

    // Los pedales también se manejan con teclado.
    await brake.focus();
    await page.keyboard.down('Enter');
    await expect(brake).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.up('Enter');
    await expect(brake).toHaveAttribute('aria-pressed', 'false');

    await page.getByRole('button', { name: 'Bajar a la calle' }).tap();
    await expect.poll(() => inScene(page), slow).toBe(false);
    await expect(gas).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
