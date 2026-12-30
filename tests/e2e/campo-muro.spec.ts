import { execFileSync } from 'node:child_process';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { escenaPrueba, instalarFixture } from './fixture';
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

// Un muro delante de quien empieza, mirando al norte; a la derecha se acaba.
const escena = { ...escenaPrueba, tapias: [[-12, -3, 0.8, -3]], tapiaTipos: [{ tipo: 'piedra', alto: 2 }] };

async function abrir(browser: Browser, muros = false) {
  const context = await browser.newContext({ ...devices['iPhone 13'], permissions: ['camera'] });
  const page = await context.newPage();
  await instalarFixture(page);
  await page.route('**/data/pueblo.json', (r) => r.fulfill({ json: escena }));
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await page.goto(`${scene}/?campo&go&calidad=baja`);
  if (muros) await page.getByRole('button', { name: 'Solo muros, sin cámara' }).tap();
  else {
    await page.getByRole('button', { name: 'Empezar' }).tap();
    await expect(page.getByRole('button', { name: 'Hacer foto' })).toBeEnabled();
  }
  return { context, page, errores };
}

/** Un toque en la maqueta: `dy` en píxeles desde su centro. */
async function tocar(page: Page, dx = 0, dy = 12) {
  const c = (await page.locator('.campo-maqueta').boundingBox())!;
  await page.touchscreen.tap(c.x + c.width / 2 + dx, c.y + c.height / 2 + dy);
}
const panel = (page: Page) => page.getByRole('region', { name: 'Muro' });
const aviso = (page: Page) => page.getByRole('status', { name: 'Fotos' });
const fotografiar = async (page: Page) => {
  await page.getByRole('region', { name: 'Foto del muro' }).getByRole('button', { name: 'Hacer foto' }).tap();
  await expect(aviso(page)).toContainText('Foto guardada');
};
const viva = (page: Page) => page.evaluate(() => !!document.querySelector('video')!.srcObject);
const alto = async (page: Page) =>
  (await page.locator('.campo-maqueta').boundingBox())!.height / page.viewportSize()!.height;
const boton = (page: Page, name: string) => panel(page).getByRole('button', { name, exact: true });

async function exportar(page: Page) {
  await page.getByRole('button', { name: /^Enviar ·/ }).tap();
  await page.getByText('Opciones avanzadas').tap();
  await page.getByRole('button', { name: 'Exportar lote' }).tap();
  await expect(page.getByRole('status', { name: 'Estado del lote' })).toContainText('Lote listo');
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Guardar o compartir el ZIP' }).tap();
  const ruta = await (await descarga).path();
  return JSON.parse(
    execFileSync('python3', [
      '-I',
      '-c',
      'import sys,zipfile; print(zipfile.ZipFile(sys.argv[1]).read("lote.json").decode())',
      ruta,
    ]).toString(),
  );
}

test.beforeEach(() => test.skip(!pending, 'usa la escena mínima'));

test('tocar un muro, responder, recordarlo y exportarlo', async ({ browser }) => {
  test.setTimeout(200_000);
  const { context, page, errores } = await abrir(browser);
  try {
    await tocar(page);
    await expect(panel(page)).toContainText('Muro elegido');
    await expect(page.getByRole('button', { name: 'Muro', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(boton(page, 'Todo (13 m)')).toHaveAttribute('aria-pressed', 'true');
    await boton(page, '3 m').tap();
    for (const b of await panel(page).getByRole('button').all()) {
      const caja = (await b.boundingBox())!;
      expect(Math.min(caja.width, caja.height)).toBeGreaterThanOrEqual(44);
    }
    await boton(page, 'Es distinto').tap();
    await panel(page).getByRole('combobox', { name: 'Tipo de muro' }).selectOption('verja');
    await panel(page).getByRole('textbox', { name: 'Nota sobre el muro' }).fill('es una verja');
    await boton(page, 'Guardar con foto').tap();
    await fotografiar(page);
    await expect(panel(page)).toContainText('Anotado: es distinto');
    await boton(page, 'Cerrar').tap();

    // Sigue ahí al recargar, y tocar el mismo sitio no lo duplica.
    await page.reload();
    await page.getByRole('button', { name: 'Empezar' }).tap();
    await expect(page.getByRole('button', { name: 'Hacer foto' })).toBeEnabled();
    await tocar(page);
    await expect(panel(page)).toContainText('Anotado: es distinto');
    await boton(page, 'Cerrar').tap();

    // Donde no hay muro dibujado: «Aquí hay un muro», con foto.
    await page.getByRole('button', { name: 'Muro', exact: true }).tap();
    await expect(page.getByText('Toca un muro en la maqueta')).toBeVisible();
    await tocar(page, 150);
    await expect(panel(page)).toContainText('Aquí no hay muro dibujado');
    await boton(page, 'Aquí hay un muro').tap();
    await expect(panel(page)).toContainText('Anotado: falta un muro');
    await boton(page, 'Añadir foto').tap();
    await fotografiar(page);
    await boton(page, 'Cerrar').tap();

    const lote = await exportar(page);
    expect(lote.formatoRespuestas).toBe(1);
    expect(lote.respuestas).toHaveLength(2);
    const [distinto, falta] = lote.respuestas;
    expect(distinto).toMatchObject({
      tipo: 'muro',
      respuesta: 'distinto',
      clase: 'tapia',
      material: 'verja',
      nota: 'es una verja',
    });
    expect(distinto.linea).toHaveLength(4);
    expect(distinto.linea[1]).toBe(-3);
    expect(distinto.linea[2] - distinto.linea[0]).toBeCloseTo(3, 1);
    expect(distinto.geo).toHaveLength(2);
    expect(falta).toMatchObject({ respuesta: 'falta', clase: null });
    expect(lote.fotos.map((f: any) => [f.respuesta, f.referencia])).toEqual([
      [distinto.id, null],
      [falta.id, null],
    ]);
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('repaso de muros: pantalla completa sin cámara, quitar, deshacer y foto a petición', async ({ browser }) => {
  test.setTimeout(200_000);
  const { context, page, errores } = await abrir(browser, true);
  try {
    await expect(page.getByText('Toca un muro en la maqueta')).toBeVisible();
    expect(await alto(page)).toBe(1);
    expect(await viva(page)).toBe(false);
    // De frente al muro no se puede pasar; quitado, sí.
    const z = () => page.evaluate(() => (window as any).__jugador.z as number);
    const cdp = await context.newCDPSession(page);
    const andar = async (ms: number) => {
      const c = (await page.getByRole('group', { name: 'Andar' }).boundingBox())!;
      const [x, y] = [c.x + c.width / 2, c.y + c.height / 2];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 60, id: 1 }] });
      await page.waitForTimeout(ms);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };

    await tocar(page);
    await boton(page, 'No existe').tap();
    await expect(aviso(page)).toHaveText('Muro quitado');
    await expect(panel(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Enviar · 1' })).toBeVisible();
    await page.getByRole('button', { name: 'Deshacer' }).tap();
    await expect(page.getByRole('button', { name: 'Enviar · 0' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Deshacer' })).toHaveCount(0);
    await andar(6000);
    expect(await z()).toBeGreaterThan(-3);

    await tocar(page, 0, 60);
    await boton(page, 'No existe').tap();
    await expect(aviso(page)).toHaveText('Muro quitado');
    await expect(async () => {
      await andar(3000);
      expect(await z()).toBeLessThan(-3.5);
    }).toPass({ timeout: 60_000 });
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('un muro quitado se recupera tocando su marca, y la cámara solo se abre para la foto', async ({ browser }) => {
  const { context, page, errores } = await abrir(browser, true);
  try {
    await tocar(page);
    await boton(page, 'No existe').tap();
    await expect(panel(page)).toHaveCount(0);
    // Al recargar sigue quitado.
    await page.reload();
    await page.getByRole('button', { name: 'Solo muros, sin cámara' }).tap();
    await expect(page.getByRole('button', { name: 'Enviar · 1' })).toBeVisible();
    await expect(async () => {
      for (const dy of [215, 230, 245, 260, 275]) {
        await tocar(page, 0, dy);
        if (await boton(page, 'Quitar').count()) return;
        if (await panel(page).count()) await boton(page, 'Cerrar').tap();
      }
      throw new Error('no se toca la marca');
    }).toPass({ timeout: 30_000 });
    await expect(panel(page)).toContainText('Anotado: no existe');
    await boton(page, 'Añadir foto').tap();
    await expect.poll(() => alto(page)).toBeLessThan(0.6);
    await expect.poll(() => viva(page)).toBe(true);
    await fotografiar(page);
    await expect.poll(() => alto(page)).toBe(1);
    expect(await viva(page)).toBe(false);
    await boton(page, 'Quitar').tap();
    await expect(panel(page)).toContainText('Muro elegido');
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('un envío puede llevar solo respuestas y queda marcado', async ({ browser }) => {
  const { context, page, errores } = await abrir(browser);
  try {
    await page.evaluate(() => {
      navigator.canShare = () => true;
      navigator.share = async (d) => {
        (window as any).__enviado = { titulo: d!.title, archivos: d!.files!.map((f) => f.name) };
      };
    });
    await tocar(page);
    await boton(page, 'Está bien').tap();
    await boton(page, 'Cerrar').tap();
    await page.getByRole('button', { name: 'Enviar · 1' }).tap();
    await expect(page.getByText('Con 1 respuesta sobre muros y otros sitios.')).toBeVisible();
    await page.getByRole('button', { name: 'Enviar por correo' }).tap();
    await page.getByRole('button', { name: 'Tengo 18 años o más y acepto' }).tap();
    await expect(page.getByRole('status', { name: 'Preparación' })).toContainText('1 respuesta');
    await page.getByRole('button', { name: 'Compartir' }).tap();
    await expect(page.getByText('No queda nada por compartir')).toBeVisible();
    expect(await page.evaluate(() => (window as any).__enviado.titulo)).toBe(
      'Respuestas sobre Escena de prueba: 1 respuesta',
    );
    await page.getByRole('button', { name: 'Volver', exact: true }).tap();
    await expect(page.getByText(/Compartida el/)).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Enviar por correo' })).toBeDisabled();
    // Una foto añadida después devuelve la respuesta a las pendientes.
    await page.getByRole('button', { name: 'Cerrar', exact: true }).tap();
    await tocar(page);
    await boton(page, 'Añadir foto').tap();
    await fotografiar(page);
    await boton(page, 'Cerrar').tap();
    await page.getByRole('button', { name: 'Enviar · 2' }).tap();
    await expect(page.getByText('Con 1 respuesta sobre muros y otros sitios.')).toBeVisible();
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('las fotos de la primera versión del almacén siguen tras la migración', async ({ browser }) => {
  const context = await browser.newContext({ ...devices['iPhone 13'] });
  try {
    const page = await context.newPage();
    await instalarFixture(page);
    await page.goto(`${scene}/?go&calidad=baja`);
    await page.evaluate(
      () =>
        new Promise<void>((bien) => {
          const p = indexedDB.open('pueblo-campo', 1);
          p.onupgradeneeded = () => {
            p.result.createObjectStore('fichas', { keyPath: 'id' }).createIndex('municipio', 'municipio');
            p.result.createObjectStore('imagenes');
          };
          p.onsuccess = () => {
            const t = p.result.transaction(['fichas', 'imagenes'], 'readwrite');
            t.objectStore('fichas').put({
              id: '1',
              municipio: 'fixture',
              fecha: '2026-05-01T10:00:00.000Z',
              referencia: 'vieja',
              parte: 'vieja',
              nota: '',
            });
            t.objectStore('imagenes').put(new ArrayBuffer(4), '1');
            t.oncomplete = () => {
              p.result.close();
              bien();
            };
          };
        }),
    );
    await page.goto(`${scene}/?campo&go&calidad=baja`);
    await page.getByRole('button', { name: 'Empezar' }).tap();
    await page.getByRole('button', { name: 'Enviar · 1' }).tap();
    await expect(page.getByRole('dialog', { name: 'Fotos' })).toContainText('vieja');
    expect(await page.evaluate(async () => (await indexedDB.databases())[0].version)).toBe(2);
  } finally {
    await context.close();
  }
});

test('otra cosa: foto y nota con su categoría', async ({ browser }) => {
  const { context, page, errores } = await abrir(browser);
  try {
    await page.getByRole('button', { name: 'Otra cosa' }).tap();
    await page.getByRole('combobox', { name: 'Qué es' }).selectOption('arbol');
    await page.getByRole('button', { name: 'Nota' }).tap();
    await page.getByRole('textbox', { name: /Nota para la próxima foto/ }).fill('falta un olmo');
    await tocar(page, -60, 55);
    await expect(page.getByText('Punto marcado. Haz la foto.')).toBeVisible();
    await page.getByRole('button', { name: 'Hacer foto' }).tap();
    await expect(page.getByRole('button', { name: 'Enviar · 2' })).toBeVisible();
    const lote = await exportar(page);
    expect(lote.respuestas[0]).toMatchObject({ tipo: 'punto', categoria: 'arbol', nota: 'falta un olmo' });
    expect(lote.respuestas[0].punto.z).toBeLessThan(-2);
    expect(lote.fotos[0]).toMatchObject({ respuesta: lote.respuestas[0].id, referencia: null });
    await expect(page.getByRole('dialog', { name: 'Fotos' })).toContainText('Árbol');
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('solo muros empieza sin pedir ubicación ni orientación, y se encienden y apagan a mano', async ({ browser }) => {
  const context = await browser.newContext({
    ...devices['iPhone 13'],
    permissions: ['camera', 'geolocation', 'accelerometer', 'gyroscope', 'magnetometer'],
    geolocation: { latitude: 40, longitude: -1.9999, accuracy: 8 },
  });
  const page = await context.newPage();
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  try {
    await instalarFixture(page);
    await page.addInitScript(() => {
      const w = window as any,
        seguir = navigator.geolocation.watchPosition.bind(navigator.geolocation);
      w.__pedidos = [];
      navigator.geolocation.watchPosition = (...a) => {
        w.__pedidos.push('gps');
        return seguir(...a);
      };
      (DeviceOrientationEvent as any).requestPermission = async () => {
        w.__pedidos.push('brujula');
        return 'granted';
      };
    });
    const pedidos = () => page.evaluate(() => (window as any).__pedidos);
    const sitio = () =>
      page.evaluate(() => {
        const { x, z } = (window as any).__jugador;
        return { x, z } as { x: number; z: number };
      });
    const x = async () => (await sitio()).x;
    const girar = (alpha: number) =>
      page.evaluate(
        (a) =>
          dispatchEvent(
            new DeviceOrientationEvent('deviceorientationabsolute', { alpha: a, beta: 90, gamma: 0, absolute: true }),
          ),
        alpha,
      );
    await page.goto(`${scene}/?campo&go&calidad=baja`);
    await page.getByRole('button', { name: 'Solo muros, sin cámara' }).tap();
    const gps = page.getByRole('button', { name: 'GPS', exact: true }),
      brujula = page.getByRole('button', { name: 'Brújula', exact: true });
    await expect(gps).toHaveAttribute('aria-pressed', 'false');
    await expect(brujula).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('group', { name: 'Andar' })).toBeVisible();
    expect(await pedidos()).toEqual([]);
    const inicio = await x();

    await gps.tap();
    await expect(gps).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('group', { name: 'Corregir la posición' })).toBeVisible();
    await expect.poll(async () => (await x()) - inicio).toBeGreaterThan(5);
    await page.waitForTimeout(1500);
    // Al apagarlo se sigue en el mismo sitio, aunque el móvil se mueva.
    const antes = await x();
    await gps.tap();
    await expect(page.getByRole('group', { name: 'Andar' })).toBeVisible();
    await expect(page.getByText('precisión ±8 m')).toHaveCount(0);
    await context.setGeolocation({ latitude: 40, longitude: -1.9998, accuracy: 8 });
    await page.waitForTimeout(1000);
    expect(Math.abs((await x()) - antes)).toBeLessThan(0.5);

    await brujula.tap();
    await expect(async () => {
      await girar(90);
      await expect(page.getByText('arrastra para ajustar')).toBeVisible({ timeout: 500 });
    }).toPass();
    // Unos fotogramas para que la vista llegue al oeste.
    await page.waitForTimeout(1500);
    await brujula.tap();
    await expect(brujula).toHaveAttribute('aria-pressed', 'false');
    // Ya no gira con el móvil: la palanca hacia delante sigue andando al oeste.
    await girar(0);
    const caja = (await page.getByRole('group', { name: 'Andar' }).boundingBox())!,
      cdp = await context.newCDPSession(page);
    const px = caja.x + caja.width / 2,
      py = caja.y + caja.height / 2,
      desde = await sitio();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: px, y: py, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: px, y: py - 40, id: 1 }] });
    try {
      await expect.poll(async () => desde.x - (await sitio()).x, { timeout: 30_000 }).toBeGreaterThan(1.5);
    } finally {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
    expect(Math.abs((await sitio()).z - desde.z)).toBeLessThan(1);
    expect(await pedidos()).toEqual(['gps', 'brujula']);

    // Al pasar a las fotos se recuerda que están apagados.
    await page.getByRole('button', { name: 'Casa', exact: true }).tap();
    await expect(aviso(page)).toContainText('GPS y brújula apagados');
    await gps.tap();
    await expect(aviso(page)).toBeEmpty();
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});
