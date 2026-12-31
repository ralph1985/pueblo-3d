import { execFileSync } from 'node:child_process';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { instalarFixture, norte } from './fixture';
import { hardware, pending, scene } from './settings';

test.use({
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

async function movil(browser: Browser, extra: object = {}) {
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    permissions: ['camera', 'geolocation', 'accelerometer', 'gyroscope', 'magnetometer'],
    geolocation: { latitude: 40, longitude: -2, accuracy: 8 },
    ...extra,
  });
  const page = await context.newPage();
  await instalarFixture(page);
  const errores: string[] = [],
    fuera: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('request', (r) => {
    if (r.method() !== 'GET' || !/^(http:\/\/127\.0\.0\.1|blob:|data:)/.test(r.url())) fuera.push(r.url());
  });
  return { context, page, errores, fuera };
}

const posicion = (page: Page) =>
  page.evaluate(() => {
    const { x, z } = (window as any).__jugador;
    return { x, z } as { x: number; z: number };
  });
const casa = (page: Page) => page.locator('.campo-casa p');
test.beforeEach(() => test.skip(!pending, 'usa la escena mínima'));

test('sin ?campo no se descarga nada del modo campo', async ({ browser }) => {
  const { context, page } = await movil(browser);
  try {
    const pedidas: string[] = [];
    page.on('request', (r) => pedidas.push(r.url()));
    await page.goto(`${scene}/?go`);
    await expect(page.getByRole('button', { name: 'Abrir plano' })).toBeVisible();
    expect(pedidas.filter((u) => /campo|estado-/i.test(u))).toEqual([]);
  } finally {
    await context.close();
  }
});

test('modo campo: corregir, elegir casa, disparar, borrar y exportar', async ({ browser }) => {
  test.setTimeout(200_000);
  const { context, page, errores, fuera } = await movil(browser);
  try {
    await page.goto(`${scene}/?campo&go&calidad=baja&tiempo=decorativo`);
    await expect(page.getByText('solo salen si tú las envías')).toBeVisible();
    await page.getByRole('button', { name: 'Empezar' }).tap();
    await norte(page);
    await expect(page.getByText('precisión ±8 m')).toBeVisible();
    const disparo = page.getByRole('button', { name: 'Hacer foto' });
    await expect(disparo).toBeEnabled();
    // El lienzo ocupa solo su mitad y no se deforma.
    const lienzo = () =>
      page.evaluate(() => {
        const c = document.querySelector<HTMLCanvasElement>('canvas[data-engine]')!,
          r = c.getBoundingClientRect();
        return {
          ancho: r.width,
          alto: r.height,
          arriba: r.top,
          deforma: Math.abs(c.width / c.height - r.width / r.height),
          pantalla: innerHeight,
        };
      });
    await expect.poll(async () => (await lienzo()).deforma).toBeLessThan(0.02);
    const vertical = await lienzo();
    expect(vertical.arriba).toBeGreaterThan(vertical.pantalla * 0.45);

    await expect(casa(page)).toContainText('muro-prueba');
    await expect(casa(page)).toContainText('automática');
    // Tocar la casa en la maqueta la elige.
    await page.touchscreen.tap(vertical.ancho / 2, vertical.arriba + vertical.alto / 2 - 5);
    await expect(casa(page)).toContainText('elegida');
    await page.getByRole('button', { name: 'Volver a automática' }).tap();
    await expect(casa(page)).toContainText('automática');

    // Arrastrar corrige el rumbo y la palanca, la posición.
    const cdp = await context.newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
    const medio = vertical.arriba + vertical.alto * 0.42;
    await touch('touchStart', 250, medio);
    await touch('touchMove', 235, medio);
    await touch('touchEnd');
    await page.waitForTimeout(1500);
    const antes = await posicion(page);
    const caja = (await page.getByRole('group', { name: 'Corregir la posición' }).boundingBox())!;
    const x = caja.x + caja.width / 2,
      y = caja.y + caja.height / 2;
    await touch('touchStart', x, y);
    await touch('touchMove', x, y + 60);
    try {
      await expect.poll(async () => (await posicion(page)).z - antes.z, { timeout: 60_000 }).toBeGreaterThan(1);
    } finally {
      await touch('touchEnd');
    }
    await page.waitForTimeout(1500);
    const corregida = await posicion(page);
    expect(Math.hypot(corregida.x, corregida.z)).toBeLessThanOrEqual(8.1);
    // Se conserva con la siguiente lectura.
    await context.setGeolocation({ latitude: 40, longitude: -1.99999, accuracy: 8 });
    await expect.poll(async () => (await posicion(page)).x).toBeGreaterThan(corregida.x + 0.5);
    expect((await posicion(page)).z).toBeCloseTo(corregida.z, 0);

    await page.getByRole('button', { name: 'Nota' }).tap();
    await page.getByRole('textbox', { name: /Nota para la próxima foto/ }).fill('puerta verde');
    await disparo.tap();
    await expect(page.getByRole('status', { name: 'Fotos' })).toContainText('Foto guardada');
    await disparo.tap();
    await expect(page.getByRole('button', { name: 'Enviar · 2' })).toBeVisible();

    // Lo guardado sigue ahí al recargar.
    await page.reload();
    await page.getByRole('button', { name: 'Empezar' }).tap();
    await page.getByRole('button', { name: 'Enviar · 2' }).tap();
    page.once('dialog', (d) => void d.accept());
    await page
      .getByRole('button', { name: /^Borrar la foto/ })
      .first()
      .tap();
    await expect(page.getByRole('heading', { name: 'Fotos · 1' })).toBeVisible();

    await page.getByText('Opciones avanzadas').tap();
    await page.getByRole('button', { name: 'Exportar lote' }).tap();
    await expect(page.getByRole('status', { name: 'Estado del lote' })).toContainText('Lote listo: 1 foto');
    const descarga = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Guardar o compartir el ZIP' }).tap();
    const ruta = await (await descarga).path();
    const zip = JSON.parse(
      execFileSync('python3', [
        '-I',
        '-c',
        [
          'import base64,json,sys,zipfile',
          'z=zipfile.ZipFile(sys.argv[1])',
          'assert z.testzip() is None',
          'l=json.loads(z.read("lote.json"))',
          'print(json.dumps({"nombres":z.namelist(),"lote":l,"jpeg":base64.b64encode(z.read(l["fotos"][0]["archivo"])[:3]).decode()}))',
        ].join('\n'),
        ruta,
      ]).toString(),
    );
    expect(zip.jpeg).toBe(Buffer.from([0xff, 0xd8, 0xff]).toString('base64'));
    expect(zip.lote).toMatchObject({ version: 1, municipio: 'fixture' });
    const [foto] = zip.lote.fotos;
    expect(zip.nombres).toEqual(['lote.json', foto.archivo]);
    expect(foto).toMatchObject({
      parte: 'muro-prueba',
      referencia: 'muro-prueba',
      seleccion: 'automatica',
      nota: 'puerta verde',
    });
    expect(foto.ancho).toBeGreaterThan(300);
    expect(foto.gps.precision).toBe(8);
    expect(Math.hypot(foto.posicion.x - foto.gps.x, foto.posicion.z - foto.gps.z)).toBeGreaterThan(0.8);
    // Exportar no borra nada.
    await page.getByRole('button', { name: 'Cerrar' }).tap();
    await expect(page.getByRole('button', { name: 'Enviar · 1' })).toBeVisible();
    expect(errores).toEqual([]);
    expect(fuera).toEqual([]);
  } finally {
    await context.close();
  }
});

test('sin cámara o sin espacio se avisa y la maqueta sigue', async ({ browser }) => {
  const { context, page, errores } = await movil(browser);
  try {
    await page.addInitScript(() => {
      if (sessionStorage.getItem('camara')) return;
      navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
    });
    await page.goto(`${scene}/?campo&go&calidad=baja&tiempo=decorativo`);
    await page.getByRole('button', { name: 'Empezar' }).tap();
    await expect(page.getByRole('alert')).toContainText('No hay permiso para usar la cámara');
    await expect(page.getByRole('button', { name: 'Hacer foto' })).toBeDisabled();
    await norte(page);
    await expect(casa(page)).toContainText('muro-prueba');

    await page.evaluate(() => sessionStorage.setItem('camara', '1'));
    await page.reload();
    await page.getByRole('button', { name: 'Empezar' }).tap();
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      (window as any).__llenar = (si: boolean) => {
        IDBObjectStore.prototype.put = si
          ? () => {
              throw new DOMException('lleno', 'QuotaExceededError');
            }
          : put;
      };
      (window as any).__llenar(true);
    });
    await norte(page);
    await expect(casa(page)).toContainText('muro-prueba');
    await page.getByRole('button', { name: 'Hacer foto' }).tap();
    await expect(page.getByRole('alertdialog')).toContainText('La foto no se ha guardado');
    await page.evaluate(() => (window as any).__llenar(false));
    await page.getByRole('button', { name: 'Reintentar', exact: true }).tap();
    await expect(page.getByRole('button', { name: 'Enviar · 1' })).toBeVisible();

    // Al ocultar la página se apaga la cámara, y vuelve al mostrarla.
    const viva = () =>
      page.evaluate(
        () =>
          (document.querySelector('video')!.srcObject as MediaStream | null)?.getVideoTracks()[0].readyState ??
          'apagada',
      );
    await expect.poll(viva).toBe('live');
    const ocultar = (si: boolean) =>
      page.evaluate((h) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
        document.dispatchEvent(new Event('visibilitychange'));
      }, si);
    await ocultar(true);
    expect(await viva()).toBe('apagada');
    await ocultar(false);
    await expect.poll(viva).toBe('live');
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('el toque que elige una casa no pulsa el botón que aparece bajo el dedo', async ({ browser }) => {
  const { context, page } = await movil(browser);
  try {
    await page.goto(`${scene}/?campo&go&calidad=baja&tiempo=decorativo`);
    await page.getByRole('button', { name: 'Empezar' }).tap();
    await expect(casa(page)).toContainText('Sin casa elegida');
    const volver = page.getByRole('button', { name: 'Volver a automática' });
    const tarjeta = (await page.locator('.campo-casa').boundingBox())!;
    const x = tarjeta.x + 60,
      y = tarjeta.y + tarjeta.height + 22;
    await page.touchscreen.tap(x, y);
    // El clic del toque llega después de soltar el dedo: se le da tiempo de sobra.
    await page.waitForTimeout(1000);
    await expect(casa(page)).toContainText('elegida');
    await expect(casa(page)).toContainText('muro-prueba');
    const b = (await volver.boundingBox())!;
    expect(x > b.x && x < b.x + b.width && y > b.y && y < b.y + b.height, 'el botón sale bajo el dedo').toBe(true);
    // Un toque aparte sí lo pulsa.
    await page.touchscreen.tap(x, y);
    await expect(casa(page)).toContainText('Sin casa elegida');
  } finally {
    await context.close();
  }
});

test('sin rumbo fiable ninguna casa se elige sola, pero se puede tocar', async ({ browser }) => {
  const { context, page, errores } = await movil(browser);
  try {
    await page.goto(`${scene}/?campo&go&calidad=baja&tiempo=decorativo`);
    await page.getByRole('button', { name: 'Empezar' }).tap();
    // Sin ninguna lectura del sensor, la maqueta se queda mirando donde estaba, con una casa en el centro.
    await expect(page.getByRole('button', { name: 'Reintentar brújula' })).toBeVisible();
    await expect(casa(page)).toContainText('La maqueta no sigue a tu móvil');
    // La casa se busca cada 400 ms: se le da tiempo de sobra para elegirse, que es lo que no debe pasar.
    await page.waitForTimeout(1500);
    await expect(casa(page)).not.toContainText('muro-prueba');
    const disparo = page.getByRole('button', { name: 'Hacer foto' });
    // Sin casa tocada no hay foto: se dice qué falta.
    const avisos = page.getByRole('status', { name: 'Fotos' });
    await disparo.tap();
    await expect(avisos).toContainText('toca la casa en la maqueta');
    await expect(page.getByRole('button', { name: 'Enviar · 0' })).toBeVisible();

    // Un giro a mano no vale como rumbo: después la persona puede girar sin que la vista lo sepa.
    const c = (await page.locator('.campo-maqueta').boundingBox())!;
    const cdp = await context.newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y: c.y + c.height / 2, id: 1 }],
      });
    await touch('touchStart', 200);
    // Acaba lejos de donde empieza: si no, contaría como un toque y elegiría la casa.
    await touch('touchMove', 230);
    await touch('touchEnd');
    await page.waitForTimeout(1500);
    await expect(casa(page)).not.toContainText('muro-prueba');

    // Tocándola sí, y sigue dicho que la maqueta no acompaña al móvil.
    await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2 - 5);
    await expect(casa(page)).toContainText('muro-prueba');
    await expect(casa(page)).toContainText('elegida');
    await expect(casa(page)).toContainText('La maqueta no sigue a tu móvil');
    await disparo.tap();
    await expect(page.getByRole('button', { name: 'Enviar · 1' })).toBeVisible();

    // La foto suelta la casa: la siguiente pide otro toque y no hereda la anterior.
    await expect(casa(page)).not.toContainText('muro-prueba');
    await disparo.tap();
    await expect(avisos).toContainText('toca la casa en la maqueta');
    await expect(page.getByRole('button', { name: 'Enviar · 1' })).toBeVisible();

    // Con lecturas sin norte la maqueta gira con el móvil, pero no se sabe hacia dónde.
    await page.getByRole('button', { name: 'Reintentar brújula' }).tap();
    await expect(async () => {
      await page.evaluate(() =>
        dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 90, gamma: 0 })),
      );
      await expect(casa(page)).toContainText('La brújula no da el norte', { timeout: 500 });
    }).toPass();
    await page.waitForTimeout(1500);
    await expect(casa(page)).not.toContainText('muro-prueba');

    // Con norte vuelve a elegirse sola, y al apagar la brújula deja de hacerlo.
    await norte(page);
    await expect(casa(page)).toContainText('muro-prueba');
    await expect(casa(page)).toContainText('automática');
    await expect(casa(page)).not.toContainText('La maqueta no sigue');
    await page.getByRole('button', { name: 'Brújula', exact: true }).tap();
    await expect(casa(page)).not.toContainText('muro-prueba');
    await disparo.tap();
    await expect(avisos).toContainText('toca la casa en la maqueta');
    await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2 - 5);
    await expect(casa(page)).toContainText('elegida');
    await disparo.tap();
    await expect(page.getByRole('button', { name: 'Enviar · 2' })).toBeVisible();

    // Todas las fotos llevan la casa que se tocó.
    await page.getByRole('button', { name: 'Enviar · 2' }).tap();
    await expect(page.getByRole('button', { name: 'Borrar la foto de muro-prueba' })).toHaveCount(2);
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('la casa elegida a mano se suelta al alejarse', async ({ browser }) => {
  const { context, page } = await movil(browser);
  try {
    await page.goto(`${scene}/?campo&go&calidad=baja&tiempo=decorativo`);
    await page.getByRole('button', { name: 'Empezar' }).tap();
    await norte(page);
    await expect(casa(page)).toContainText('automática');
    const c = (await page.locator('.campo-maqueta').boundingBox())!;
    await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2 - 5);
    await expect(casa(page)).toContainText('elegida');
    // Con brújula, la foto no la suelta: se pueden hacer varias seguidas.
    await page.getByRole('button', { name: 'Hacer foto' }).tap();
    await expect(page.getByRole('status', { name: 'Fotos' })).toContainText('Foto guardada');
    await expect(casa(page)).toContainText('elegida');
    // Unos 25 m más allá ya es otra casa.
    await context.setGeolocation({ latitude: 40, longitude: -1.9997, accuracy: 8 });
    await expect(casa(page)).not.toContainText('elegida', { timeout: 30_000 });
  } finally {
    await context.close();
  }
});
