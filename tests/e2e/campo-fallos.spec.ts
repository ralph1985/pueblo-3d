import { execFileSync } from 'node:child_process';
import { devices, expect, test, type Browser, type Locator, type Page } from '@playwright/test';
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

type Retenedor = Window & { __retener?: boolean; __soltar: () => void };

async function abrir(browser: Browser) {
  const context = await browser.newContext({ ...devices['iPhone 13'], permissions: ['camera'] });
  const page = await context.newPage();
  await instalarFixture(page);
  // Con `__retener`, lo leído de las imágenes no llega hasta llamar a `__soltar`.
  await page.addInitScript(() => {
    const w = window as unknown as Retenedor,
      pendientes: (() => void)[] = [],
      retenidas = new WeakSet<IDBTransaction>();
    w.__soltar = () => {
      w.__retener = false;
      pendientes.splice(0).forEach((f) => f());
    };
    const get = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (clave) {
      if (w.__retener && this.name === 'imagenes') retenidas.add(this.transaction);
      return get.call(this, clave);
    };
    const fin = Object.getOwnPropertyDescriptor(IDBTransaction.prototype, 'oncomplete')!;
    Object.defineProperty(IDBTransaction.prototype, 'oncomplete', {
      ...fin,
      set(f: (e: Event) => void) {
        fin.set!.call(this, (e: Event) => {
          if (retenidas.has(this)) pendientes.push(() => f(e));
          else f(e);
        });
      },
    });
  });
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await page.goto(`${scene}/?campo&go&calidad=baja`);
  await page.getByRole('button', { name: 'Empezar' }).tap();
  await expect(disparo(page)).toBeEnabled();
  return { context, page, errores };
}
const disparo = (page: Page) => page.getByRole('button', { name: 'Hacer foto' });
/** Aquí no hay brújula: cada foto de una casa pide tocarla antes. */
const fotografiar = async (page: Page) => {
  const c = (await page.locator('.campo-maqueta').boundingBox())!;
  await page.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2 - 5);
  await expect(page.locator('.campo-casa p')).toContainText('elegida');
  await disparo(page).tap();
};
const hoja = (page: Page) => page.getByRole('dialog', { name: 'Fotos' });
const guardada = (page: Page) => expect(page.getByRole('status', { name: 'Fotos' })).toContainText('Foto guardada');

/** El segundo toque llega antes de que termine de guardarse el primero. */
const dosToques = (boton: Locator) =>
  boton.evaluate(async (b: HTMLButtonElement) => {
    b.click();
    await Promise.resolve();
    b.click();
  });

test.beforeEach(() => test.skip(!pending, 'usa la escena mínima'));

test('al quitar la respuesta de otro sitio, su foto no pasa a llamarse muro', async ({ browser }) => {
  const { context, page, errores } = await abrir(browser);
  try {
    await page.getByRole('button', { name: 'Otra cosa' }).tap();
    await disparo(page).tap();
    await guardada(page);
    await page.getByRole('button', { name: /^Enviar ·/ }).tap();
    const foto = hoja(page)
      .getByRole('listitem')
      .filter({ has: page.locator('img') });
    await expect(foto.locator('strong')).toHaveText('Otro sitio');
    await hoja(page)
      .getByRole('button', { name: /^Quitar la respuesta/ })
      .tap();
    await expect(hoja(page).getByRole('listitem')).toHaveCount(1);
    await expect(foto.locator('strong')).toHaveText('Sin casa');
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('una foto borrada mientras se prepara el lote no sale en él', async ({ browser }) => {
  const { context, page, errores } = await abrir(browser);
  try {
    await fotografiar(page);
    await guardada(page);
    await fotografiar(page);
    await page.getByRole('button', { name: 'Enviar · 2' }).tap();
    await hoja(page).getByText('Opciones avanzadas').tap();
    await page.evaluate(() => {
      (window as unknown as Retenedor).__retener = true;
    });
    await hoja(page).getByRole('button', { name: 'Exportar lote' }).tap();
    page.once('dialog', (d) => void d.accept());
    await hoja(page)
      .getByRole('button', { name: /^Borrar la foto/ })
      .last()
      .tap();
    await expect(page.getByRole('heading', { name: 'Fotos · 1' })).toBeVisible();
    await page.evaluate(() => (window as unknown as Retenedor).__soltar());

    // Lo preparado con la foto borrada no se ofrece y se puede volver a exportar.
    await expect(hoja(page).getByRole('button', { name: 'Exportar lote' })).toBeEnabled();
    await expect(hoja(page)).not.toContainText(/Lote listo|No se ha podido|Preparando/);
    await hoja(page).getByRole('button', { name: 'Exportar lote' }).tap();
    await expect(hoja(page).getByRole('status', { name: 'Estado del lote' })).toContainText('Lote listo: 1 foto');
    const descarga = page.waitForEvent('download');
    await hoja(page).getByRole('button', { name: 'Guardar o compartir el ZIP' }).tap();
    const nombres = execFileSync('python3', [
      '-I',
      '-c',
      'import sys,zipfile; print(len(zipfile.ZipFile(sys.argv[1]).namelist()))',
      await (await descarga).path(),
    ]);
    expect(nombres.toString().trim()).toBe('2'); // lote.json y la foto que queda
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('dos toques seguidos en «Otra cosa» anotan un solo sitio', async ({ browser }) => {
  const { context, page, errores } = await abrir(browser);
  try {
    await page.getByRole('button', { name: 'Otra cosa' }).tap();
    await dosToques(disparo(page));
    await guardada(page);
    await expect(disparo(page)).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Enviar · 2' })).toBeVisible();
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('dos toques seguidos sobre un muro anotan una sola respuesta', async ({ browser }) => {
  const context = await browser.newContext(devices['iPhone 13']);
  try {
    const page = await context.newPage();
    await instalarFixture(page);
    // Un muro delante de quien empieza.
    await page.route('**/data/pueblo.json', (r) =>
      r.fulfill({ json: { ...escenaPrueba, tapias: [[-12, -3, 0.8, -3]], tapiaTipos: [{ tipo: 'piedra', alto: 2 }] } }),
    );
    await page.goto(`${scene}/?campo&go&calidad=baja`);
    await page.getByRole('button', { name: 'Solo muros, sin cámara' }).tap();
    const caja = (await page.locator('.campo-maqueta').boundingBox())!;
    await page.touchscreen.tap(caja.x + caja.width / 2, caja.y + caja.height / 2 + 12);
    const panel = page.getByRole('region', { name: 'Muro' });
    await dosToques(panel.getByRole('button', { name: 'Está bien' }));
    await expect(panel).toContainText('Anotado: está bien');
    await panel.getByRole('button', { name: 'Cerrar' }).tap();
    await expect(page.getByRole('button', { name: 'Enviar · 1' })).toBeVisible();
  } finally {
    await context.close();
  }
});

test('dos toques seguidos en «Reintentar» guardan una sola foto', async ({ browser }) => {
  const { context, page, errores } = await abrir(browser);
  try {
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = () => {
        throw new DOMException('lleno', 'QuotaExceededError');
      };
      (window as unknown as { __liberar: () => void }).__liberar = () => {
        IDBObjectStore.prototype.put = put;
      };
    });
    await fotografiar(page);
    const reintentar = page
      .getByRole('alertdialog', { name: 'Foto sin guardar' })
      .getByRole('button', { name: 'Reintentar' });
    await expect(reintentar).toBeEnabled();
    await page.evaluate(() => (window as unknown as { __liberar: () => void }).__liberar());
    await dosToques(reintentar);
    await guardada(page);
    await expect(page.getByRole('button', { name: 'Enviar · 1' })).toBeVisible();
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});
