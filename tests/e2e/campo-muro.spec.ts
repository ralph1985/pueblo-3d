import { execFileSync } from 'node:child_process';
import { devices, expect, test, type Browser, type Page } from '@playwright/test';
import { escenaPrueba, instalarFixture } from './fixture';
import { hardware, pending, scene } from './settings';

test.use({ launchOptions: { args: [...(hardware ? ['--use-gl=angle', '--use-angle=gl-egl'] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']),
  '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

// Un muro delante de quien empieza, mirando al norte; a la derecha se acaba.
const escena = { ...escenaPrueba, tapias: [[-12, -3, 0.8, -3]], tapiaTipos: [{ tipo: 'piedra', alto: 2 }] };

async function abrir(browser: Browser) {
  const context = await browser.newContext({ ...devices['iPhone 13'], permissions: ['camera'] });
  const page = await context.newPage();
  await instalarFixture(page);
  await page.route('**/data/pueblo.json', (r) => r.fulfill({ json: escena }));
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await page.goto(`${scene}/?campo&go&calidad=baja`);
  await page.getByRole('button', { name: 'Empezar' }).tap();
  await expect(page.getByRole('button', { name: 'Hacer foto' })).toBeEnabled();
  return { context, page, errores };
}

/** Un toque en la maqueta: `dy` en píxeles desde su centro. */
async function tocar(page: Page, dx = 0, dy = 12) {
  const c = (await page.locator('.campo-maqueta').boundingBox())!;
  await page.touchscreen.tap(c.x + c.width / 2 + dx, c.y + c.height / 2 + dy);
}
const panel = (page: Page) => page.getByRole('region', { name: 'Muro' });
const boton = (page: Page, name: string) => panel(page).getByRole('button', { name, exact: true });

async function exportar(page: Page) {
  await page.getByRole('button', { name: /^Fotos ·/ }).tap();
  await page.getByText('Opciones avanzadas').tap();
  await page.getByRole('button', { name: 'Exportar lote' }).tap();
  await expect(page.getByRole('status', { name: 'Estado del lote' })).toContainText('Lote listo');
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Guardar o compartir el ZIP' }).tap();
  const ruta = await (await descarga).path();
  return JSON.parse(execFileSync('python3', ['-I', '-c', 'import sys,zipfile; print(zipfile.ZipFile(sys.argv[1]).read("lote.json").decode())', ruta]).toString());
}

test.beforeEach(() => test.skip(!pending, 'usa la escena mínima'));

test('tocar un muro, responder, recordarlo y exportarlo', async ({ browser }) => {
  test.setTimeout(200_000);
  const { context, page, errores } = await abrir(browser);
  try {
    await tocar(page);
    await expect(panel(page)).toContainText('Muro elegido');
    await expect(page.getByRole('button', { name: 'Muro', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(boton(page, 'Todo (13 m)')).toBeVisible();
    await boton(page, '3 m').tap();
    for (const b of await panel(page).getByRole('button').all()) {
      const caja = (await b.boundingBox())!;
      expect(Math.min(caja.width, caja.height)).toBeGreaterThanOrEqual(44);
    }
    await boton(page, 'No existe').tap();
    await expect(panel(page)).toContainText('Anotado: no existe');
    await boton(page, 'Es distinto').tap();
    await panel(page).getByRole('combobox', { name: 'Tipo de muro' }).selectOption('verja');
    await panel(page).getByRole('textbox', { name: 'Nota sobre el muro' }).fill('es una verja');
    await boton(page, 'Guardar con foto').tap();
    await expect(page.getByRole('status', { name: 'Fotos' })).toContainText('Foto guardada');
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
    await tocar(page, 85);
    await expect(panel(page)).toContainText('Aquí no hay muro dibujado');
    await boton(page, 'Aquí hay un muro (hace una foto)').tap();
    await expect(panel(page)).toContainText('Anotado: falta un muro');
    await boton(page, 'Cerrar').tap();

    const lote = await exportar(page);
    expect(lote.formatoRespuestas).toBe(1);
    expect(lote.respuestas).toHaveLength(2);
    const [distinto, falta] = lote.respuestas;
    expect(distinto).toMatchObject({ tipo: 'muro', respuesta: 'distinto', clase: 'tapia', material: 'verja', nota: 'es una verja' });
    expect(distinto.linea).toHaveLength(4);
    expect(distinto.linea[1]).toBe(-3);
    expect(distinto.linea[2] - distinto.linea[0]).toBeCloseTo(3, 1);
    expect(distinto.geo).toHaveLength(2);
    expect(falta).toMatchObject({ respuesta: 'falta', clase: null });
    expect(lote.fotos.map((f: any) => [f.respuesta, f.referencia])).toEqual([[distinto.id, null], [falta.id, null]]);
    expect(errores).toEqual([]);
  } finally { await context.close(); }
});

test('un envío puede llevar solo respuestas y queda marcado', async ({ browser }) => {
  const { context, page, errores } = await abrir(browser);
  try {
    await page.evaluate(() => {
      navigator.canShare = () => true;
      navigator.share = async (d) => { (window as any).__enviado = { titulo: d!.title, archivos: d!.files!.map((f) => f.name) }; };
    });
    await tocar(page);
    await boton(page, 'Está bien').tap();
    await boton(page, 'Cerrar').tap();
    await page.getByRole('button', { name: 'Fotos · 0' }).tap();
    await expect(page.getByText('Con 1 respuesta sobre muros y otros sitios.')).toBeVisible();
    await page.getByRole('button', { name: 'Enviar por correo' }).tap();
    await page.getByRole('button', { name: 'Acepto, continuar' }).tap();
    await expect(page.getByRole('status', { name: 'Preparación' })).toContainText('1 respuesta');
    await page.getByRole('button', { name: 'Compartir' }).tap();
    await expect(page.getByText('No queda nada por compartir')).toBeVisible();
    expect(await page.evaluate(() => (window as any).__enviado.titulo)).toBe('Respuestas sobre Escena de prueba: 1 respuesta');
    await page.getByRole('button', { name: 'Volver', exact: true }).tap();
    await expect(page.getByText(/Compartida el/)).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Enviar por correo' })).toBeDisabled();
    // Una foto añadida después devuelve la respuesta a las pendientes.
    await page.getByRole('button', { name: 'Cerrar', exact: true }).tap();
    await tocar(page);
    await boton(page, 'Añadir foto').tap();
    await expect(page.getByRole('status', { name: 'Fotos' })).toContainText('Foto guardada');
    await boton(page, 'Cerrar').tap();
    await page.getByRole('button', { name: 'Fotos · 1' }).tap();
    await expect(page.getByText('Con 1 respuesta sobre muros y otros sitios.')).toBeVisible();
    expect(errores).toEqual([]);
  } finally { await context.close(); }
});

test('las fotos de la primera versión del almacén siguen tras la migración', async ({ browser }) => {
  const context = await browser.newContext({ ...devices['iPhone 13'] });
  try {
    const page = await context.newPage();
    await instalarFixture(page);
    await page.goto(`${scene}/?go&calidad=baja`);
    await page.evaluate(() => new Promise<void>((bien) => {
      const p = indexedDB.open('pueblo-campo', 1);
      p.onupgradeneeded = () => {
        p.result.createObjectStore('fichas', { keyPath: 'id' }).createIndex('municipio', 'municipio');
        p.result.createObjectStore('imagenes');
      };
      p.onsuccess = () => {
        const t = p.result.transaction(['fichas', 'imagenes'], 'readwrite');
        t.objectStore('fichas').put({ id: '1', municipio: 'fixture', fecha: '2026-05-01T10:00:00.000Z', referencia: 'vieja', parte: 'vieja', nota: '' });
        t.objectStore('imagenes').put(new ArrayBuffer(4), '1');
        t.oncomplete = () => { p.result.close(); bien(); };
      };
    }));
    await page.goto(`${scene}/?campo&go&calidad=baja`);
    await page.getByRole('button', { name: 'Empezar' }).tap();
    await page.getByRole('button', { name: 'Fotos · 1' }).tap();
    await expect(page.getByRole('dialog', { name: 'Fotos' })).toContainText('vieja');
    expect(await page.evaluate(async () => (await indexedDB.databases())[0].version)).toBe(2);
  } finally { await context.close(); }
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
    await expect(page.getByRole('button', { name: 'Fotos · 1' })).toBeVisible();
    const lote = await exportar(page);
    expect(lote.respuestas[0]).toMatchObject({ tipo: 'punto', categoria: 'arbol', nota: 'falta un olmo' });
    expect(lote.respuestas[0].punto.z).toBeLessThan(-2);
    expect(lote.fotos[0]).toMatchObject({ respuesta: lote.respuestas[0].id, referencia: null });
    await expect(page.getByRole('dialog', { name: 'Fotos' })).toContainText('Árbol');
    expect(errores).toEqual([]);
  } finally { await context.close(); }
});
