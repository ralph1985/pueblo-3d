import { devices, expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { escenaPrueba, instalarFixture } from './fixture';
import { hardware, pending, scene } from './settings';

// Sin lo recordado: los tutoriales salen como la primera vez.
test.use({
  storageState: { cookies: [], origins: [] },
  launchOptions: {
    args: [
      ...(hardware
        ? ['--use-gl=angle', '--use-angle=gl-egl']
        : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  },
});

// Un muro delante de quien empieza, mirando al norte.
const escena = { ...escenaPrueba, tapias: [[-12, -3, 0.8, -3]], tapiaTipos: [{ tipo: 'piedra', alto: 2 }] };
const CON_PERMISOS = {
  permissions: ['camera', 'geolocation', 'accelerometer', 'gyroscope', 'magnetometer'],
  geolocation: { latitude: 40, longitude: -2, accuracy: 8 },
};

async function abrir(browser: Browser, extra: object = CON_PERMISOS, antes?: (p: Page) => Promise<unknown>) {
  const context = await browser.newContext({ ...devices['iPhone 13'], ...extra });
  const page = await context.newPage();
  await instalarFixture(page);
  await page.route('**/data/pueblo.json', (r) => r.fulfill({ json: escena }));
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await antes?.(page);
  await page.goto(`${scene}/?campo&go&calidad=baja`);
  return { context, page, errores };
}

const tutorial = (page: Page) => page.getByRole('region', { name: 'Tutorial' });
const paso = (page: Page, titulo: string) =>
  expect(tutorial(page).getByRole('heading', { name: titulo })).toBeVisible();
const siguiente = (page: Page) =>
  tutorial(page)
    .getByRole('button', { name: /^(Siguiente|Terminar)$/ })
    .tap();
const empezar = (page: Page) => page.getByRole('button', { name: 'Empezar' }).tap();
const soloMuros = (page: Page) => page.getByRole('button', { name: 'Solo muros, sin cámara' }).tap();
const guardado = (page: Page) => page.evaluate(() => localStorage.getItem('pueblo-campo-tutorial'));
const repetir = (page: Page) => page.getByRole('checkbox', { name: 'Ver el tutorial al entrar' });

/** Arrastra la palanca y la suelta. */
async function palanca(context: BrowserContext, page: Page, nombre: RegExp) {
  const cdp = await context.newCDPSession(page);
  const c = (await page.getByRole('group', { name: nombre }).boundingBox())!;
  const x = c.x + c.width / 2,
    y = c.y + c.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y + 30 }] });
  await page.waitForTimeout(400);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.beforeEach(() => test.skip(!pending, 'usa la escena mínima'));

test('con cámara: sale la primera vez, avanza al hacer cada cosa y no vuelve', async ({ browser }) => {
  test.setTimeout(200_000);
  // Sin muros delante: el toque tiene que dar en la casa.
  const { context, page, errores } = await abrir(browser, CON_PERMISOS, (p) =>
    p.route('**/data/pueblo.json', (r) => r.fulfill({ json: escenaPrueba })),
  );
  try {
    await expect(repetir(page)).toHaveCount(0);
    await empezar(page);
    await paso(page, 'Casa');
    await expect(tutorial(page)).toBeFocused();
    const c = (await page.locator('.campo-maqueta').boundingBox())!;
    await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2 - 5);
    await paso(page, 'Foto');
    // El tutorial no hace fotos ni anota nada por su cuenta.
    await expect(page.getByRole('button', { name: 'Enviar · 0' })).toBeVisible();
    await page.getByRole('button', { name: 'Hacer foto' }).tap();
    await paso(page, 'Colocar');
    await palanca(context, page, /Corregir la posición|Andar/);
    await paso(page, 'Enviar');
    await page.getByRole('button', { name: 'Enviar · 1' }).tap();
    await expect(tutorial(page)).toHaveCount(0);
    expect(await guardado(page)).toBe('camara');
    await page.getByRole('button', { name: 'Cerrar' }).tap();
    await expect(tutorial(page)).toHaveCount(0);

    await page.reload();
    await empezar(page);
    await expect(page.getByRole('button', { name: 'Hacer foto' })).toBeEnabled();
    await expect(tutorial(page)).toHaveCount(0);
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('se salta, no vuelve y se puede repetir', async ({ browser }) => {
  test.setTimeout(200_000);
  const { context, page, errores } = await abrir(browser);
  try {
    await empezar(page);
    await tutorial(page).getByRole('button', { name: 'Saltar' }).tap();
    await expect(tutorial(page)).toHaveCount(0);
    expect(await guardado(page)).toBe('camara');

    // Desde la pantalla inicial, pidiéndolo.
    await page.reload();
    await repetir(page).check();
    await empezar(page);
    await paso(page, 'Casa');
    await page.keyboard.press('Escape');
    await expect(tutorial(page)).toHaveCount(0);
    // Y con el foco en algún sitio útil.
    await expect(page.getByRole('button', { name: 'Casa', exact: true })).toBeFocused();

    // Desde dentro, en «Enviar».
    await page.getByRole('button', { name: /^Enviar ·/ }).tap();
    await page.getByRole('button', { name: 'Ver tutorial' }).tap();
    await paso(page, 'Casa');
    // Todo con el teclado: de la tarjeta a «Saltar» y «Siguiente».
    await expect(tutorial(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await paso(page, 'Foto');
    // En otra pantalla espera, y al volver sigue donde estaba.
    await page.getByRole('button', { name: 'Muro', exact: true }).tap();
    await expect(tutorial(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Casa', exact: true }).tap();
    await paso(page, 'Foto');
    // Pedirlo a medias lo empieza de cero.
    await page.getByRole('button', { name: /^Enviar ·/ }).tap();
    await page.getByRole('button', { name: 'Ver tutorial' }).tap();
    await paso(page, 'Casa');
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('solo muros: sin cámara ni permisos, hasta el final, y el de cámara sigue pendiente', async ({ browser }) => {
  test.setTimeout(200_000);
  const { context, page, errores } = await abrir(browser);
  try {
    await soloMuros(page);
    const textos: string[] = [];
    const leer = async (titulo: string) => {
      await paso(page, titulo);
      textos.push(await tutorial(page).innerText());
    };
    await leer('Elegir');
    await expect(page.getByRole('button', { name: /^Enviar ·/ })).toHaveText('Enviar · 0');
    const c = (await page.locator('.campo-maqueta').boundingBox())!;
    await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2 + 12);
    await leer('Responder');
    await page.getByRole('region', { name: 'Muro' }).getByRole('button', { name: 'No existe' }).tap();
    await leer('Moverse');
    await expect(page.getByRole('button', { name: 'Deshacer' })).toBeVisible();
    await palanca(context, page, /Andar/);
    await leer('Enviar');
    await siguiente(page);
    await expect(tutorial(page)).toHaveCount(0);
    expect(textos.join(' ')).not.toMatch(/cámara|foto|permiso/i);
    expect(await guardado(page)).toBe('muros');

    await page.reload();
    await soloMuros(page);
    await expect(page.getByRole('button', { name: /^Enviar ·/ })).toBeVisible();
    await expect(tutorial(page)).toHaveCount(0);
    // La primera vez con cámara sale el suyo.
    await page.reload();
    await empezar(page);
    await paso(page, 'Casa');
    await tutorial(page).getByRole('button', { name: 'Saltar' }).tap();
    expect(await guardado(page)).toBe('muros camara');
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('los permisos se piden dentro del toque y sin ellos no se atasca', async ({ browser }) => {
  const { context, page, errores } = await abrir(browser, { permissions: [] }, (p) =>
    p.addInitScript(() => {
      const w = window as any;
      w.__pedido = [];
      w.DeviceOrientationEvent.requestPermission = () => {
        w.__pedido.push(`orientación ${navigator.userActivation.isActive}`);
        return Promise.resolve('denied');
      };
      navigator.geolocation.watchPosition = (_bien, mal) => {
        w.__pedido.push(`ubicación ${navigator.userActivation.isActive}`);
        setTimeout(() => mal?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError));
        return 1;
      };
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
    }),
  );
  try {
    await empezar(page);
    await paso(page, 'Casa');
    expect(await page.evaluate(() => (window as any).__pedido)).toEqual(['orientación true', 'ubicación true']);
    // El aviso de la cámara y su botón quedan a la vista.
    await expect(page.getByRole('alert')).toContainText('No hay permiso para usar la cámara');
    await page.getByRole('button', { name: 'Reintentar', exact: true }).tap({ trial: true });
    for (const titulo of ['Foto', 'Colocar', 'Enviar']) {
      await siguiente(page);
      await paso(page, titulo);
    }
    await siguiente(page);
    await expect(tutorial(page)).toHaveCount(0);
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('sin almacenamiento el tutorial sale y se puede saltar', async ({ browser }) => {
  const { context, page, errores } = await abrir(browser, CON_PERMISOS, (p) =>
    p.addInitScript(() => {
      Storage.prototype.getItem = Storage.prototype.setItem = () => {
        throw new DOMException('bloqueado', 'SecurityError');
      };
    }),
  );
  try {
    await soloMuros(page);
    await paso(page, 'Elegir');
    await tutorial(page).getByRole('button', { name: 'Saltar' }).tap();
    await expect(tutorial(page)).toHaveCount(0);
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

const caja = async (l: Locator) => (await l.boundingBox())!;
const pisa = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const [width, height] of [
  [390, 664],
  [320, 568],
  [750, 342],
]) {
  test(`cabe en ${width}×${height} sin tapar lo que explica`, async ({ browser }) => {
    test.setTimeout(200_000);
    const { context, page, errores } = await abrir(browser, { ...CON_PERMISOS, viewport: { width, height } });
    const revisar = async (control: Locator) => {
      const t = await caja(tutorial(page));
      expect(t.x).toBeGreaterThanOrEqual(0);
      expect(t.y).toBeGreaterThanOrEqual(0);
      expect(t.x + t.width).toBeLessThanOrEqual(width);
      expect(t.y + t.height).toBeLessThanOrEqual(height);
      expect(pisa(t, await caja(control))).toBe(false);
      for (const b of await tutorial(page).getByRole('button').all()) {
        const c = await caja(b);
        expect(Math.min(c.width, c.height)).toBeGreaterThanOrEqual(44);
      }
    };
    try {
      await empezar(page);
      await paso(page, 'Casa');
      await revisar(page.locator('.campo-casa p'));
      await siguiente(page);
      await revisar(page.getByRole('button', { name: 'Hacer foto' }));
      await siguiente(page);
      await revisar(page.locator('.campo-palanca'));
      await siguiente(page);
      await revisar(page.getByRole('button', { name: /^Enviar ·/ }));

      await page.reload();
      await soloMuros(page);
      await paso(page, 'Elegir');
      await revisar(page.locator('.campo-modos'));
      const c = await caja(page.locator('.campo-maqueta'));
      // Se avanza con el botón y se abre el panel: en apaisado la tarjeta puede tapar el centro.
      await siguiente(page);
      await page.touchscreen.tap(c.x + c.width / 2, c.y + 70 + (c.height - 70) * 0.2);
      if (!(await page.getByRole('region', { name: 'Muro' }).count()))
        await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2 + 12);
      await revisar(page.getByRole('region', { name: 'Muro' }));
      await siguiente(page);
      await paso(page, 'Moverse');
      await revisar(page.locator('.campo-palanca'));
      await siguiente(page);
      await revisar(page.getByRole('button', { name: /^Enviar ·/ }));
      expect(errores).toEqual([]);
    } finally {
      await context.close();
    }
  });
}
