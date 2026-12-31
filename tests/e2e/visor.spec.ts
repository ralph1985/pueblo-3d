import { readFileSync } from 'node:fs';
import { devices, expect, test, type Page } from '@playwright/test';
import { escenaPrueba, instalarFixture, ROTULO_BORDE } from './fixture';
import { escenaReal, hardware, municipio, pending, preview, scene } from './settings';

type Point = { x: number; z: number };
type Geometry = { id: string; p: number[] };

function inside({ x, z }: Point, polygon: number[]) {
  let yes = false;
  for (let i = 0, j = polygon.length - 2; i < polygon.length; j = i, i += 2) {
    const [a, b] = [polygon[i + 1], polygon[j + 1]];
    if (a > z !== b > z && x < ((polygon[j] - polygon[i]) * (z - a)) / (b - a) + polygon[i]) yes = !yes;
  }
  return yes;
}

const position = (page: Page) => page.evaluate(() => (window as any).__jugador as Point & { v: number });
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (page: Page) => page.evaluate(() => (window as any).__testAngle as number);

async function iniciar(page: Page, params = '') {
  if (pending) await instalarFixture(page);
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...args: unknown[]) {
      const gl = (getContext as Function).call(this, kind, ...args);
      if (kind === 'webgl2' && gl) (window as any).__testGL = gl;
      return gl;
    } as typeof getContext;
    const rotate = CanvasRenderingContext2D.prototype.rotate;
    CanvasRenderingContext2D.prototype.rotate = function (value) {
      if (this.canvas.parentElement?.classList.contains('mapa')) (window as any).__testAngle = value;
      return rotate.call(this, value);
    };
  });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  await cargar(page, params);
  return errors;
}

async function cargar(page: Page, params = '') {
  await page.goto(`${scene}/?perf&calidad=baja&tiempo=decorativo&${params}`);
  await page.waitForFunction(() => (window as any).__perf?.triangulos > 0, null, { timeout: 30_000 });
  const gl = await page.evaluate(() => {
    const ctx = (window as any).__testGL as WebGL2RenderingContext;
    const ext = ctx.getExtension('WEBGL_debug_renderer_info');
    return [
      ctx.getParameter(ctx.VERSION),
      ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '',
      ctx.isContextLost(),
    ];
  });
  expect(gl[0]).toMatch(/^WebGL 2/);
  expect(gl[1]).toMatch(hardware ? /^(?!.*(swiftshader|llvmpipe|software)).+$/i : /swiftshader/i);
  expect(gl[2]).toBe(false);
  return gl;
}

function colision() {
  if (pending) return { start: { x: 0, z: -2.2 }, hit: { x: 0, z: -5 }, edificios: escenaPrueba.edificios };
  const doc = JSON.parse(readFileSync(escenaReal, 'utf8')) as { edificios: Geometry[]; inicio: Point };
  const edges: { start: Point; hit: Point }[] = [];
  for (const e of doc.edificios) {
    for (let i = 0; i < e.p.length; i += 2) {
      const j = (i + 2) % e.p.length;
      const dx = e.p[j] - e.p[i],
        dz = e.p[j + 1] - e.p[i + 1];
      const length = Math.hypot(dx, dz);
      if (length < 4) continue;
      const hit = { x: e.p[i] + dx / 2, z: e.p[i + 1] + dz / 2 };
      for (const sign of [-1, 1]) {
        const unit = { x: (-sign * dz) / length, z: (sign * dx) / length };
        const start = { x: hit.x + 2.8 * unit.x, z: hit.z + 2.8 * unit.z };
        if (inside({ x: hit.x - unit.x, z: hit.z - unit.z }, e.p) && !doc.edificios.some((p) => inside(start, p.p))) {
          edges.push({ start, hit });
        }
      }
    }
  }
  const spawn = doc.inicio ?? { x: 0, z: 0 };
  edges.sort((a, b) => dist(a.hit, spawn) - dist(b.hit, spawn));
  expect(edges.length).toBeGreaterThan(0);
  return { ...edges[0], edificios: doc.edificios };
}

test('la rama pendiente muestra su estado y no solicita datos', async ({ page }) => {
  test.skip(!pending, 'municipio con escena');
  const data: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/data/')) data.push(r.url());
  });
  await page.goto(preview);
  await expect(page.getByText('Escenario pendiente de datos geográficos verificados.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Bajar a la calle$/ })).toHaveCount(0);
  expect(data).toEqual([]);
});

test('WebGL 2, ratón, teclado, plano, vista aérea y colisión en escritorio', async ({ page }) => {
  // Con una escena municipal y dibujando por software carga tres veces y anda a uno o dos fotogramas por segundo.
  test.setTimeout(240_000);
  const plazo = { timeout: 60_000 };
  const errores = await iniciar(page);
  await expect(page).toHaveTitle(`${pending ? 'Escena de prueba' : municipio.nombre} en 3D`);
  await page.getByRole('button', { name: /^Bajar a la calle$/ }).click();
  await expect.poll(() => page.evaluate(() => !!document.pointerLockElement)).toBe(true);
  await expect.poll(() => angle(page)).toEqual(expect.any(Number));
  const previo = await angle(page);
  if (hardware) {
    await page.mouse.move(640, 360);
    await page.mouse.move(780, 400, { steps: 3 });
  } else {
    // Chromium headless puede capturar el puntero sin enviar deltas nativos.
    await page.evaluate(() =>
      document.pointerLockElement?.dispatchEvent(
        new MouseEvent('mousemove', {
          bubbles: true,
          movementX: 140,
          movementY: 40,
        }),
      ),
    );
  }
  await expect.poll(async () => Math.abs((await angle(page)) - previo)).toBeGreaterThan(0.1);
  await page.keyboard.press('m');
  await expect(page.getByRole('button', { name: 'Cerrar plano' })).toBeVisible();
  await page.keyboard.press('m');
  await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();

  await cargar(page, 'go');
  await expect.poll(() => position(page)).toBeTruthy();
  const spawn = await position(page);
  await page.keyboard.down('w');
  try {
    await expect.poll(async () => dist(await position(page), spawn), plazo).toBeGreaterThan(1);
  } finally {
    await page.keyboard.up('w');
  }
  await page.keyboard.press('v');
  await expect(page.getByRole('button', { name: /Bajar a la calle/ })).toBeVisible();
  await expect.poll(async () => (await position(page)).v, plazo).toBeGreaterThan(40);
  await page.keyboard.press('v');

  const { start, hit, edificios } = colision();
  const yaw = (Math.atan2(start.x - hit.x, start.z - hit.z) * 180) / Math.PI;
  await cargar(page, `go&pos=${start.x},${start.z}&yaw=${yaw}`);
  await page.keyboard.down('w');
  try {
    await expect.poll(async () => dist(await position(page), hit), plazo).toBeLessThan(0.61);
    await page.waitForTimeout(1000);
  } finally {
    await page.keyboard.up('w');
  }
  const final = await position(page);
  expect(dist(final, hit)).toBeGreaterThan(0.25);
  expect(!edificios.some((e) => inside(final, e.p))).toBe(true);
  expect(errores).toEqual([]);
});

// Prueba aparte: con una escena municipal y SwiftShader no cabe en el plazo de la de escritorio.
test('modo dron: despega, avanza y vuelve a la calle', async ({ page }) => {
  // El dron avanza por fotograma: dibujando por software hay uno o dos por segundo.
  test.setTimeout(200_000);
  const plazo = { timeout: 60_000 };
  const errores = await iniciar(page, 'go');
  await expect.poll(() => position(page)).toBeTruthy();
  const despegue = await position(page);
  await page.keyboard.press('f');
  await expect(page.getByRole('button', { name: /Reiniciar/ })).toBeVisible();
  await page.keyboard.down('w');
  try {
    await expect.poll(async () => (await position(page)).v, plazo).toBeGreaterThan(3);
  } finally {
    await page.keyboard.up('w');
  }
  await page.keyboard.press('t');
  await page.keyboard.press('o');
  await expect(page.getByRole('button', { name: 'Nivelado' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await page.keyboard.down('ArrowUp');
  try {
    await expect.poll(async () => dist(await position(page), despegue), plazo).toBeGreaterThan(2);
  } finally {
    await page.keyboard.up('ArrowUp');
  }
  await page.keyboard.press('f');
  await expect(page.getByRole('button', { name: /Reiniciar/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Vista aérea/ })).toBeVisible();
  await expect.poll(async () => (await position(page)).v, plazo).toBeLessThan(1);
  expect(errores).toEqual([]);
});

test('WebGL 2 y gestos con iPhone emulado', async ({ browser }) => {
  const context = await browser.newContext(devices['iPhone 13']);
  try {
    const page = await context.newPage();
    if (pending) {
      await page.addInitScript((nombre) => {
        const strokeText = CanvasRenderingContext2D.prototype.strokeText;
        CanvasRenderingContext2D.prototype.strokeText = function (texto, x, y, maxWidth) {
          if (texto === nombre) {
            const mitad = Math.min(this.measureText(texto).width, maxWidth ?? Infinity) / 2;
            (window as any).__rotuloVisible = x - mitad >= 2 && x + mitad <= this.canvas.clientWidth - 2;
          }
          strokeText.call(this, texto, x, y, maxWidth);
        };
      }, ROTULO_BORDE);
    }
    const errores = await iniciar(page, 'go');
    await page.getByRole('button', { name: 'Abrir plano' }).tap();
    await expect(page.getByRole('button', { name: 'Cerrar plano' })).toBeVisible();
    if (pending) await expect.poll(() => page.evaluate(() => (window as any).__rotuloVisible)).toBe(true);
    await page.getByRole('button', { name: 'Cerrar plano' }).tap();
    await page.getByRole('button', { name: 'Vista aérea', exact: true }).tap();
    await expect(page.getByRole('button', { name: 'Bajar a la calle', exact: true })).toBeVisible();

    // Los taps de Playwright y los arrastres CDP usan flujos de entrada independientes.
    await cargar(page, 'go');
    const start = await position(page);
    const cdp = await context.newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
      });
    const view = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
    const left = Math.round(view.width * 0.23),
      right = Math.round(view.width * 0.76);
    const joystick = Math.round(view.height * 0.76),
      look = Math.round(view.height * 0.62);
    await touch('touchStart', left, joystick);
    await touch('touchMove', left, joystick - 57);
    try {
      await expect.poll(async () => dist(await position(page), start)).toBeGreaterThan(0.8);
    } finally {
      await touch('touchEnd');
    }
    const a0 = await angle(page);
    await touch('touchStart', right, look);
    await touch('touchMove', right + 45, look - 5);
    await touch('touchEnd');
    await expect.poll(async () => Math.abs((await angle(page)) - a0)).toBeGreaterThan(0.1);
    await cdp.detach();
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('modo GPS: sigue la ubicación, avisa fuera del escenario y se apaga', async ({ page, context }) => {
  const { origen } = pending
    ? { origen: { lat: 40, lon: -2 } }
    : (JSON.parse(readFileSync(escenaReal, 'utf8')) as { origen: { lat: number; lon: number } });
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: origen.lat, longitude: origen.lon, accuracy: 8 });
  // Lejos del origen, para que la llegada por GPS se distinga de la salida.
  const errores = await iniciar(page, 'go&pos=20,15');
  await expect.poll(() => position(page)).toBeTruthy();
  await page.keyboard.press('g');
  await expect(page.getByRole('status')).toContainText('precisión ±8 m');
  // El origen puede caer dentro de un edificio: se admite el desvío hasta el hueco libre.
  await expect.poll(async () => dist(await position(page), { x: 0, z: 0 })).toBeLessThan(15);
  await page.keyboard.press('o');
  await expect(page.getByRole('switch', { name: /Correr/ })).toBeDisabled();
  await context.setGeolocation({ latitude: origen.lat + 1, longitude: origen.lon, accuracy: 8 });
  await expect(page.getByRole('status')).toContainText('km del escenario');
  await page.getByRole('switch', { name: /Mi ubicación/ }).click();
  await expect(page.getByRole('status')).toHaveText('');
  expect(errores).toEqual([]);
});

test('brújula: la vista sigue al móvil y se puede apagar', async ({ browser }) => {
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    permissions: ['accelerometer', 'gyroscope', 'magnetometer'],
  });
  try {
    const page = await context.newPage();
    const errores = await iniciar(page, 'go');
    await page.getByRole('button', { name: 'Ajustes', exact: true }).tap();
    const boton = page.getByRole('switch', { name: 'Brújula' });
    await boton.tap();
    await expect(page.getByRole('status')).toContainText('esperando al sensor');
    // Vertical y mirando al oeste. Un sensor real emite sin parar: se repite hasta que se escucha.
    await expect(async () => {
      await page.evaluate(() =>
        dispatchEvent(
          new DeviceOrientationEvent('deviceorientationabsolute', { alpha: 90, beta: 90, gamma: 0, absolute: true }),
        ),
      );
      await expect(page.getByRole('status')).toContainText('arrastra para ajustar', { timeout: 500 });
    }).toPass();
    await expect.poll(() => angle(page)).toBeCloseTo(-Math.PI / 2, 1);
    await boton.tap();
    await expect(page.getByRole('status')).toHaveText('');
    await expect(boton).toHaveAttribute('aria-checked', 'false');
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});
