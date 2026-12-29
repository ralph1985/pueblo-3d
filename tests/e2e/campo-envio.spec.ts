import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { instalarFixture } from './fixture';
import { hardware, pending, scene } from './settings';

test.use({ launchOptions: { args: [...(hardware ? ['--use-gl=angle', '--use-angle=gl-egl'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
  '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

/** `acepta` son los tipos que admite canShare; `fin`, cómo termina share. */
async function movil(browser: Browser, acepta: string[], extra: object = {}) {
  const context = await browser.newContext({ ...devices['iPhone 13'], ...extra });
  const page = await context.newPage();
  await instalarFixture(page);
  await page.addInitScript((tipos) => {
    const w = window as any;
    w.__orden = []; w.__compartido = []; w.__fin = 'bien';
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
      writeText: async (t: string) => { w.__orden.push(`copiar ${t}`); if (w.__sinPortapapeles) throw new Error('no'); },
    } });
    navigator.canShare = (d) => (d?.files ?? []).every((f) => tipos.includes(f.type));
    navigator.share = async (d) => {
      w.__orden.push(`compartir ${navigator.userActivation.isActive}`);
      w.__compartido.push({ titulo: d!.title, texto: d!.text, archivos: d!.files!.map((f) => ({ nombre: f.name, tipo: f.type, bytes: f.size })) });
      if (w.__fin !== 'bien') throw new DOMException('no', w.__fin);
    };
  }, acepta);
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  return { context, page, errores };
}

const TODO = ['application/zip', 'image/jpeg', 'text/plain'];

/**
 * Fotos sembradas en el almacén con el formato de la primera versión: sin marca de compartida. Cada una es un
 * JPEG de verdad de `ancho` x `alto`, con relleno detrás hasta los `mb` pedidos.
 */
async function sembrar(page: Page, mb: number[], ancho = 320, alto = 240) {
  // Sin ?campo la base no se abre: así se crea la versión anterior.
  await page.goto(`${scene}/?go&calidad=baja`);
  await page.evaluate(async ({ mb, ancho, alto }) => {
    const lienzo = document.createElement('canvas');
    lienzo.width = ancho; lienzo.height = alto;
    lienzo.getContext('2d')!.fillRect(0, 0, ancho / 2, alto);
    const jpeg = new Uint8Array(await (await new Promise<Blob>((bien) => lienzo.toBlob((b) => bien(b!), 'image/jpeg'))).arrayBuffer());
    await new Promise<void>((bien, mal) => {
      const p = indexedDB.open('pueblo-campo', 1);
      p.onupgradeneeded = () => {
        p.result.createObjectStore('fichas', { keyPath: 'id' }).createIndex('municipio', 'municipio');
        p.result.createObjectStore('imagenes');
      };
      p.onerror = () => mal(p.error);
      p.onsuccess = () => {
        const t = p.result.transaction(['fichas', 'imagenes'], 'readwrite');
        mb.forEach((n, i) => {
          const id = `202605011000${String(i).padStart(5, '0')}-0000`;
          const datos = new Uint8Array(Math.max(jpeg.length, n * 1e6));
          datos.set(jpeg);
          t.objectStore('fichas').put({ id, municipio: 'fixture', fecha: '2026-05-01T10:00:00.000Z', referencia: `casa${i}`, parte: `casa${i}`, ancho, alto, nota: '' });
          t.objectStore('imagenes').put(datos.buffer, id);
        });
        t.oncomplete = () => { p.result.close(); bien(); };
        t.onerror = () => mal(t.error);
      };
    });
  }, { mb, ancho, alto });
  await page.goto(`${scene}/?campo&go&calidad=baja`);
}

async function abrir(page: Page, n: number) {
  await page.getByRole('button', { name: 'Empezar' }).tap();
  await page.getByRole('button', { name: `Enviar · ${n}` }).tap();
}
const hoja = (page: Page) => page.getByRole('dialog', { name: 'Fotos' });
const estado = (page: Page, nombre: string) => hoja(page).getByRole('status', { name: nombre });
const boton = (page: Page, name: string | RegExp) => hoja(page).getByRole('button', { name, exact: typeof name === 'string' });
const leer = (page: Page, clave: '__orden' | '__compartido') => page.evaluate((k) => (window as any)[k], clave);
const fin = (page: Page, valor: string) => page.evaluate((v) => { (window as any).__fin = v; }, valor);

test.beforeEach(() => test.skip(!pending, 'usa la escena mínima'));

test('aceptar, compartir un correo y dejar el resto pendiente; marcar y borrar las compartidas', async ({ browser }) => {
  const { context, page, errores } = await movil(browser, TODO);
  try {
    await sembrar(page, [10, 7, 10]);
    await abrir(page, 3);
    await boton(page, 'Enviar por correo').tap();
    await expect(hoja(page)).toContainText('Procura que no salgan personas ni matrículas.');
    await expect(hoja(page)).toContainText('Solo pueden enviar los mayores de 18 años.');
    await expect(boton(page, 'Compartir')).toHaveCount(0);
    await boton(page, 'Tengo 18 años o más y acepto').tap();
    await expect(estado(page, 'Preparación')).toContainText('2 fotos, 17 MB');
    await expect(hoja(page)).toContainText('Queda 1 foto pendiente para el siguiente correo.');

    // Cancelar no marca nada.
    await fin(page, 'AbortError');
    await boton(page, 'Compartir').tap();
    await expect(estado(page, 'Envío')).toContainText('No se ha compartido nada');
    await expect(estado(page, 'Copia')).toContainText('Dirección copiada');
    expect((await leer(page, '__orden')).slice(0, 2)).toEqual(['copiar hola@conquense.dev', 'compartir true']);

    await fin(page, 'bien');
    await boton(page, 'Compartir').tap();
    await expect(estado(page, 'Envío')).toContainText('no puede saber si el correo ha salido');
    const [, primero] = await leer(page, '__compartido');
    expect(primero.titulo).toBe('Fotos de casas de Escena de prueba: 2 fotos');
    expect(primero.texto).toContain('Para: hola@conquense.dev');
    expect(primero.archivos).toHaveLength(1);
    expect(primero.archivos[0].nombre).toMatch(/^fotos-fixture-\d{8}-\d{4}\.zip$/);
    expect(primero.archivos[0].bytes).toBeLessThan(18_100_000);

    await boton(page, 'Volver').tap();
    await expect(hoja(page).getByText(/Compartida el/)).toHaveCount(2);
    await expect(hoja(page)).toContainText('Se enviará 1 foto');
    await page.evaluate(() => { (window as any).__sinPortapapeles = true; });
    await boton(page, 'Enviar por correo').tap();
    await boton(page, 'Compartir').tap();
    await expect(hoja(page)).toContainText('No queda nada por compartir');
    await expect(estado(page, 'Copia')).toContainText('No se ha podido copiar');

    await boton(page, 'Volver').tap();
    await expect(hoja(page).getByText(/Compartida el/)).toHaveCount(3);
    await expect(boton(page, 'Enviar por correo')).toBeDisabled();
    await hoja(page).getByRole('checkbox', { name: 'Incluir lo ya compartido (3)' }).check();
    await expect(boton(page, 'Enviar por correo')).toBeEnabled();

    // La marca y la aceptación se recuerdan.
    await page.reload();
    await abrir(page, 0);
    await expect(hoja(page).getByText(/Compartida el/)).toHaveCount(3);
    await hoja(page).getByRole('checkbox').check();
    await boton(page, 'Enviar por correo').tap();
    await expect(estado(page, 'Preparación')).toContainText('2 fotos');
    await boton(page, 'Volver').tap();
    page.once('dialog', (d) => void d.dismiss());
    await boton(page, 'Borrar lo ya compartido').tap();
    await expect(hoja(page).getByRole('heading', { name: 'Fotos · 3' })).toBeVisible();
    page.once('dialog', (d) => void d.accept());
    await boton(page, 'Borrar lo ya compartido').tap();
    await expect(hoja(page).getByRole('heading', { name: 'Fotos · 0' })).toBeVisible();
    expect(errores).toEqual([]);
  } finally { await context.close(); }
});

test('lo aceptado antes del límite de 18 años obliga a ver las condiciones otra vez', async ({ browser }) => {
  const { context, page, errores } = await movil(browser, TODO);
  try {
    await sembrar(page, [1]);
    await page.evaluate(() => localStorage.setItem('pueblo-campo-envio', '1'));
    await page.reload();
    await abrir(page, 1);
    await boton(page, 'Enviar por correo').tap();
    await expect(hoja(page).getByRole('heading', { name: 'Antes de enviar' })).toBeVisible();
    await boton(page, 'Tengo 18 años o más y acepto').tap();
    await boton(page, 'Volver').tap();
    await boton(page, 'Enviar por correo').tap();
    await expect(hoja(page).getByRole('heading', { name: 'Enviar por correo' })).toBeVisible();
    expect(errores).toEqual([]);
  } finally { await context.close(); }
});

test('la copia que se envía se reduce y la original sigue entera', async ({ browser }) => {
  const { context, page, errores } = await movil(browser, ['image/jpeg', 'text/plain']);
  try {
    await sembrar(page, [0], 4032, 3024);
    await abrir(page, 1);
    await boton(page, 'Enviar por correo').tap();
    await boton(page, 'Tengo 18 años o más y acepto').tap();
    await boton(page, 'Compartir').tap();
    await expect(estado(page, 'Envío')).toContainText('Compartidas');
    const [{ archivos }] = await leer(page, '__compartido');
    const medidas = await page.evaluate(() => new Promise<number[]>((bien) => {
      indexedDB.open('pueblo-campo').onsuccess = (e) => {
        const p = (e.target as IDBOpenDBRequest).result.transaction('imagenes').objectStore('imagenes').getAll();
        p.onsuccess = async () => {
          const i = await createImageBitmap(new Blob([p.result[0]]));
          bien([i.width, i.height, p.result[0].byteLength]);
        };
      };
    }));
    expect(medidas.slice(0, 2)).toEqual([4032, 3024]);
    expect(archivos[1].bytes).toBeLessThan(medidas[2]);
    expect(errores).toEqual([]);
  } finally { await context.close(); }
});

test('desde la tercera foto de una casa se avisa, y al llegar a quince sin enviar se recuerda', async ({ browser }) => {
  const { context, page } = await movil(browser, TODO, { permissions: ['camera'] });
  try {
    await sembrar(page, Array(12).fill(0));
    await page.getByRole('button', { name: 'Empezar' }).tap();
    const aviso = page.getByRole('status', { name: 'Fotos' }), disparo = page.getByRole('button', { name: 'Hacer foto' });
    await expect(page.locator('.campo-casa p')).toContainText('muro-prueba');
    for (let n = 13; n <= 14; n++) {
      await disparo.tap();
      await expect(page.getByRole('button', { name: `Enviar · ${n}` })).toBeVisible();
    }
    await expect(aviso).not.toContainText('de esta casa');
    await disparo.tap();
    await expect(aviso).toContainText('Ya van 15 sin enviar');
    await disparo.tap();
    await expect(aviso).toContainText('Ya van 4 de esta casa');
    await expect(disparo).toBeEnabled();
    // Al final de una lista larga, «Cerrar» sigue a mano y no se confunde con salir.
    await page.getByRole('button', { name: 'Enviar · 16' }).tap();
    const hoja = page.getByRole('dialog', { name: 'Fotos' });
    await hoja.getByRole('link', { name: 'Salir del modo campo' }).scrollIntoViewIfNeeded();
    await expect(hoja.getByRole('button', { name: 'Cerrar' })).toBeInViewport({ ratio: 1 });
    await hoja.getByRole('button', { name: 'Cerrar' }).tap();
    await expect(hoja).toHaveCount(0);
    await expect(disparo).toBeEnabled();
  } finally { await context.close(); }
});

test('sin compartir archivos: descarga, mailto y confirmación a mano', async ({ browser }) => {
  const { context, page, errores } = await movil(browser, []);
  try {
    await sembrar(page, [1]);
    await abrir(page, 1);
    await boton(page, 'Enviar por correo').tap();
    await boton(page, 'Tengo 18 años o más y acepto').tap();
    await expect(hoja(page).getByRole('link', { name: 'Abrir el correo' })).toHaveCount(0);
    const descarga = page.waitForEvent('download');
    await boton(page, 'Descargar las fotos').tap();
    const nombre = (await descarga).suggestedFilename();
    const href = await hoja(page).getByRole('link', { name: 'Abrir el correo' }).getAttribute('href');
    expect(href).toMatch(/^mailto:hola@conquense\.dev\?subject=Fotos%20de%20casas/);
    expect(decodeURIComponent(href!)).toContain(nombre);
    await boton(page, 'Volver').tap();
    await expect(hoja(page).getByText(/Compartida el/)).toHaveCount(0);
    await boton(page, 'Enviar por correo').tap();
    await boton(page, 'Descargar las fotos').tap();
    await boton(page, 'Ya he enviado el correo').tap();
    await boton(page, 'Volver').tap();
    await expect(hoja(page).getByText(/Compartida el/)).toHaveCount(1);
    expect(errores).toEqual([]);
  } finally { await context.close(); }
});

test('sin ZIP compartible, van las fotos sueltas', async ({ browser }) => {
  const { context, page } = await movil(browser, ['image/jpeg', 'text/plain']);
  try {
    await sembrar(page, Array(11).fill(0));
    await abrir(page, 11);
    await boton(page, 'Enviar por correo').tap();
    await boton(page, 'Tengo 18 años o más y acepto').tap();
    await expect(estado(page, 'Preparación')).toContainText('9 fotos');
    await expect(hoja(page)).toContainText('Quedan 2 fotos pendientes');
    await boton(page, 'Compartir').tap();
    await expect(estado(page, 'Envío')).toContainText('Compartidas');
    const [{ archivos }] = await leer(page, '__compartido');
    expect(archivos).toHaveLength(10);
    expect(archivos[0].tipo).toBe('text/plain');
    expect(archivos[1].nombre).toMatch(/^2026.*\.jpg$/);
  } finally { await context.close(); }
});

test('si compartir falla, se pasa a descargar', async ({ browser }) => {
  const { context, page } = await movil(browser, TODO);
  try {
    await sembrar(page, [1]);
    await abrir(page, 1);
    await boton(page, 'Enviar por correo').tap();
    await boton(page, 'Tengo 18 años o más y acepto').tap();
    await fin(page, 'NotAllowedError');
    await boton(page, 'Compartir').tap();
    await expect(estado(page, 'Envío')).toContainText('no ha podido compartir');
    await expect(boton(page, 'Descargar las fotos')).toBeEnabled();
    await boton(page, 'Volver').tap();
    await expect(hoja(page).getByText(/Compartida el/)).toHaveCount(0);
  } finally { await context.close(); }
});

test('la fila de Ajustes lleva al modo campo solo en el móvil con cámara', async ({ browser }) => {
  const fila = (page: Page) => page.getByRole('link', { name: 'Fotografiar casas' });
  const { context, page } = await movil(browser, TODO);
  try {
    await page.addInitScript(() => { navigator.mediaDevices.enumerateDevices = async () => [{ kind: 'videoinput' } as MediaDeviceInfo]; });
    await page.goto(`${scene}/?go&calidad=baja`);
    await page.getByRole('button', { name: /^Ajustes/ }).tap();
    await fila(page).tap();
    await expect(page.getByRole('heading', { name: 'Fotografiar casas' })).toBeVisible();
    expect(new URL(page.url()).searchParams.get('calidad')).toBe('baja');
    await expect(page.getByRole('link', { name: 'Salir del modo campo' })).toHaveAttribute('href', /^(?!.*campo).*calidad=baja/);
    // Apaisado: los dos botones caben sin desplazarse.
    await page.setViewportSize({ width: 844, height: 340 });
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('link', { name: 'Salir del modo campo' })).toBeInViewport({ ratio: 1 });
  } finally { await context.close(); }
  const escritorio = await browser.newContext();
  try {
    const otra = await escritorio.newPage();
    await instalarFixture(otra);
    await otra.goto(`${scene}/?go&calidad=baja`);
    await otra.getByRole('button', { name: /^Ajustes/ }).click();
    await expect(otra.getByRole('dialog', { name: 'Ajustes' })).toContainText('Privacidad');
    await expect(fila(otra)).toHaveCount(0);
  } finally { await escritorio.close(); }
});

test('los permisos denegados se pueden reintentar sin recargar', async ({ browser }) => {
  const { context, page } = await movil(browser, TODO);
  try {
    await page.addInitScript(() => {
      const w = window as any;
      w.__pedidas = 0;
      (DeviceOrientationEvent as any).requestPermission = async () => { w.__pedidas++; return 'denied'; };
    });
    await page.goto(`${scene}/?campo&go&calidad=baja`);
    await page.getByRole('button', { name: 'Empezar' }).tap();
    // Sin permiso de ubicación en el contexto, el GPS también se deniega.
    for (const name of ['Reintentar GPS', 'Reintentar brújula']) await expect(page.getByRole('button', { name })).toBeVisible();
    await page.getByRole('button', { name: 'Reintentar brújula' }).tap();
    await expect.poll(() => page.evaluate(() => (window as any).__pedidas)).toBe(2);
    await expect(page.getByRole('button', { name: 'Reintentar brújula' })).toBeVisible();
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 40, longitude: -2, accuracy: 8 });
    await page.getByRole('button', { name: 'Reintentar GPS' }).tap();
    await expect(page.getByText('precisión ±8 m')).toBeVisible();
  } finally { await context.close(); }
});
