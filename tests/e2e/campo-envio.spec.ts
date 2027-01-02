import { readFileSync } from 'node:fs';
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

/** `acepta` son los tipos que admite canShare; `fin`, cómo termina share. */
async function movil(browser: Browser, acepta: string[], extra: object = {}) {
  const context = await browser.newContext({ ...devices['iPhone 13'], ...extra });
  const page = await context.newPage();
  await instalarFixture(page);
  await page.addInitScript((tipos) => {
    const w = window as any;
    w.__orden = [];
    w.__compartido = [];
    w.__fin = 'bien';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: async (t: string) => {
          w.__orden.push(`copiar ${t}`);
          if (w.__sinPortapapeles) throw new Error('no');
        },
      },
    });
    navigator.canShare = (d) => (d?.files ?? []).every((f) => tipos.includes(f.type));
    navigator.share = async (d) => {
      w.__archivos = d!.files;
      w.__orden.push(`compartir ${navigator.userActivation.isActive}`);
      w.__compartido.push({
        titulo: d!.title,
        texto: d!.text,
        archivos: d!.files!.map((f) => ({ nombre: f.name, tipo: f.type, bytes: f.size })),
      });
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
  await page.evaluate(
    async ({ mb, ancho, alto }) => {
      const lienzo = document.createElement('canvas');
      lienzo.width = ancho;
      lienzo.height = alto;
      lienzo.getContext('2d')!.fillRect(0, 0, ancho / 2, alto);
      const jpeg = new Uint8Array(
        await (await new Promise<Blob>((bien) => lienzo.toBlob((b) => bien(b!), 'image/jpeg'))).arrayBuffer(),
      );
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
            t.objectStore('fichas').put({
              id,
              municipio: 'fixture',
              fecha: '2026-05-01T10:00:00.000Z',
              referencia: `casa${i}`,
              parte: `casa${i}`,
              ancho,
              alto,
              nota: '',
            });
            t.objectStore('imagenes').put(datos.buffer, id);
          });
          t.oncomplete = () => {
            p.result.close();
            bien();
          };
          t.onerror = () => mal(t.error);
        };
      });
    },
    { mb, ancho, alto },
  );
  await page.goto(`${scene}/?campo&go&calidad=baja`);
}

async function abrir(page: Page, n: number) {
  await page.getByRole('button', { name: 'Empezar' }).tap();
  await page.getByRole('button', { name: `Enviar · ${n}` }).tap();
}
const hoja = (page: Page) => page.getByRole('dialog', { name: 'Fotos' });
const estado = (page: Page, nombre: string) => hoja(page).getByRole('status', { name: nombre });
const boton = (page: Page, name: string | RegExp) =>
  hoja(page).getByRole('button', { name, exact: typeof name === 'string' });
const leer = (page: Page, clave: '__orden' | '__compartido') => page.evaluate((k) => (window as any)[k], clave);
const fin = (page: Page, valor: string) =>
  page.evaluate((v) => {
    (window as any).__fin = v;
  }, valor);
/** El texto de lo último compartido: el ZIP va sin comprimir, así que `lote.json` se lee tal cual. */
const contenido = (page: Page) => page.evaluate(async () => (await (window as any).__archivos[0].text()) as string);
const colaborador = (texto: string) => texto.match(/"colaborador": (\{[^}]*\})/)?.[1];
const casilla = (page: Page) => hoja(page).getByRole('checkbox', { name: 'Quiero salir en los créditos' });
const campo = (page: Page) => hoja(page).getByRole('textbox', { name: 'Nombre o apodo' });
async function compartir(page: Page) {
  await boton(page, /^(Volver a c|C)ompartir$/).tap();
  await expect(estado(page, 'Envío')).toContainText('Compartidas');
  return contenido(page);
}

test.beforeEach(() => test.skip(!pending, 'usa la escena mínima'));

test('aceptar, compartir un correo y dejar el resto pendiente; marcar y borrar las compartidas', async ({
  browser,
}) => {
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
    await page.evaluate(() => {
      (window as any).__sinPortapapeles = true;
    });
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
  } finally {
    await context.close();
  }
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
  } finally {
    await context.close();
  }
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
    const medidas = await page.evaluate(
      () =>
        new Promise<number[]>((bien) => {
          indexedDB.open('pueblo-campo').onsuccess = (e) => {
            const p = (e.target as IDBOpenDBRequest).result.transaction('imagenes').objectStore('imagenes').getAll();
            p.onsuccess = async () => {
              const i = await createImageBitmap(new Blob([p.result[0]]));
              bien([i.width, i.height, p.result[0].byteLength]);
            };
          };
        }),
    );
    expect(medidas.slice(0, 2)).toEqual([4032, 3024]);
    expect(archivos[1].bytes).toBeLessThan(medidas[2]);
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('desde la tercera foto de una casa se avisa, y al llegar a quince sin enviar se recuerda', async ({ browser }) => {
  const { context, page } = await movil(browser, TODO, {
    permissions: ['camera', 'accelerometer', 'gyroscope', 'magnetometer'],
  });
  try {
    await sembrar(page, Array(12).fill(0));
    await page.getByRole('button', { name: 'Empezar' }).tap();
    const aviso = page.getByRole('status', { name: 'Fotos' }),
      disparo = page.getByRole('button', { name: 'Hacer foto' });
    await norte(page);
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
  } finally {
    await context.close();
  }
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
  } finally {
    await context.close();
  }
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
  } finally {
    await context.close();
  }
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
  } finally {
    await context.close();
  }
});

test('quien quiere sale en el lote con su nombre; sin marcar o sin nombre no viaja nada', async ({ browser }) => {
  const { context, page, errores } = await movil(browser, TODO);
  try {
    await page.addInitScript(() => {
      const w = window as any,
        toBlob = HTMLCanvasElement.prototype.toBlob;
      w.__reducidas = 0;
      HTMLCanvasElement.prototype.toBlob = function (...a) {
        w.__reducidas++;
        return toBlob.apply(this, a);
      };
    });
    await sembrar(page, [0], 4032, 3024);
    await abrir(page, 1);
    await boton(page, 'Enviar por correo').tap();
    await boton(page, 'Tengo 18 años o más y acepto').tap();
    await expect(casilla(page)).not.toBeChecked();
    await expect(campo(page)).toHaveCount(0);
    expect(colaborador(await compartir(page))).toBeUndefined();

    await casilla(page).check();
    await expect(hoja(page)).toContainText('Será público en la web y en el historial del proyecto en GitHub.');
    await expect(hoja(page)).toContainText('Sin nombre no saldrás en los créditos. Puedes enviar igual.');
    expect(colaborador(await compartir(page))).toBeUndefined();

    const reducidas = await page.evaluate(() => (window as any).__reducidas);
    await campo(page).fill('  Vecina   Inventada ');
    // Hasta que el archivo lleve el nombre no se puede compartir.
    await expect(boton(page, /^(Volver a c|C)ompartir$/)).toBeDisabled();
    await expect(boton(page, /^(Volver a c|C)ompartir$/)).toBeEnabled();
    await expect(hoja(page)).not.toContainText('Sin nombre no saldrás');
    const texto = await compartir(page);
    expect(JSON.parse(colaborador(texto)!)).toMatchObject({ nombre: 'Vecina Inventada', permiso: true });
    const ultimo = (await leer(page, '__compartido')).at(-1);
    expect(`${ultimo.titulo} ${ultimo.texto} ${ultimo.archivos[0].nombre}`).not.toContain('Vecina');
    expect(await page.evaluate(() => (window as any).__reducidas)).toBe(reducidas);
    // Compartir sigue ocurriendo dentro del toque.
    expect((await leer(page, '__orden')).at(-1)).toBe('compartir true');

    // El ZIP de opciones avanzadas no lo lleva.
    await boton(page, 'Volver').tap();
    await hoja(page).getByText('Opciones avanzadas').tap();
    await boton(page, 'Exportar lote').tap();
    await boton(page, 'Guardar o compartir el ZIP').tap();
    await expect.poll(() => contenido(page).then((t) => t.includes('"version"') && !t.includes('Vecina'))).toBe(true);

    // Se recuerda para el siguiente envío y al desmarcar se olvida.
    await page.reload();
    await abrir(page, 0);
    await hoja(page)
      .getByRole('checkbox', { name: /Incluir lo ya compartido/ })
      .check();
    await boton(page, 'Enviar por correo').tap();
    await expect(casilla(page)).toBeChecked();
    await expect(campo(page)).toHaveValue('  Vecina   Inventada ');
    await expect(boton(page, 'Compartir')).toBeEnabled();
    expect(colaborador(await compartir(page))).toContain('Vecina Inventada');
    await casilla(page).uncheck();
    await expect(boton(page, 'Volver a compartir')).toBeEnabled();
    expect(colaborador(await compartir(page))).toBeUndefined();
    expect(await page.evaluate(() => localStorage.getItem('pueblo-campo-colaborador'))).toBeNull();
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('el nombre va también en las fotos sueltas', async ({ browser }) => {
  const { context, page } = await movil(browser, ['image/jpeg', 'text/plain']);
  try {
    await sembrar(page, [0]);
    await abrir(page, 1);
    await boton(page, 'Enviar por correo').tap();
    await boton(page, 'Tengo 18 años o más y acepto').tap();
    await casilla(page).check();
    await campo(page).fill('Vecino Inventado');
    await expect(boton(page, 'Compartir')).toBeEnabled();
    const texto = await compartir(page);
    expect(JSON.parse(texto).colaborador.nombre).toBe('Vecino Inventado');
  } finally {
    await context.close();
  }
});

test('al descargar, cambiar el nombre pide descargar otro archivo', async ({ browser }) => {
  const { context, page, errores } = await movil(browser, []);
  const bajar = async () => {
    const espera = page.waitForEvent('download');
    await boton(page, 'Descargar las fotos').tap();
    const d = await espera;
    return { nombre: d.suggestedFilename(), texto: readFileSync((await d.path())!, 'utf8') };
  };
  try {
    await sembrar(page, [0]);
    await abrir(page, 1);
    await boton(page, 'Enviar por correo').tap();
    await boton(page, 'Tengo 18 años o más y acepto').tap();
    const primero = await bajar();
    expect(colaborador(primero.texto)).toBeUndefined();
    await casilla(page).check();
    await campo(page).fill('Vecina Inventada');
    await expect(hoja(page).getByRole('link', { name: 'Abrir el correo' })).toHaveCount(0);
    await expect(boton(page, 'Descargar las fotos')).toBeEnabled();
    const segundo = await bajar();
    expect(colaborador(segundo.texto)).toContain('Vecina Inventada');
    expect(segundo.nombre).toBe(primero.nombre.replace('.zip', '-2.zip'));
    const href = await hoja(page).getByRole('link', { name: 'Abrir el correo' }).getAttribute('href');
    expect(decodeURIComponent(href!)).toContain(segundo.nombre);
    expect(errores).toEqual([]);
  } finally {
    await context.close();
  }
});

test('en 320 px la casilla y el campo caben y se pueden tocar', async ({ browser }) => {
  const { context, page } = await movil(browser, TODO, { viewport: { width: 320, height: 568 } });
  try {
    await sembrar(page, [0]);
    await abrir(page, 1);
    await boton(page, 'Enviar por correo').tap();
    await boton(page, 'Tengo 18 años o más y acepto').tap();
    await casilla(page).check();
    await campo(page).tap();
    await expect(campo(page)).toBeFocused();
    await expect(campo(page)).toBeInViewport({ ratio: 1 });
    for (const zona of [hoja(page).locator('.campo-casilla'), campo(page)])
      expect((await zona.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(await hoja(page).evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
    await campo(page).press('Enter');
    await expect(campo(page)).not.toBeFocused();
  } finally {
    await context.close();
  }
});

test('los créditos enseñan los colaboradores en orden alfabético', async ({ page }) => {
  await instalarFixture(page);
  await page.goto(`${scene}/?go&calidad=baja`);
  await page.getByRole('button', { name: /^Ajustes/ }).click();
  const panel = page.getByRole('dialog', { name: 'Ajustes' });
  await panel.getByRole('button', { name: 'Créditos' }).click();
  await expect(panel.getByRole('heading', { name: 'Colaboradores' })).toBeVisible();
  await expect(panel.locator('.colaboradores li')).toHaveText([
    'Álvaro de Mentira',
    'Nuria Inventada',
    'Ñeca Ficticia',
    'Zoe Prueba',
  ]);
});

test('la fila de Ajustes lleva al modo campo solo en el móvil con cámara', async ({ browser }) => {
  const fila = (page: Page) => page.getByRole('link', { name: 'Fotografiar casas' });
  const { context, page } = await movil(browser, TODO);
  try {
    await page.addInitScript(() => {
      navigator.mediaDevices.enumerateDevices = async () => [{ kind: 'videoinput' } as MediaDeviceInfo];
    });
    await page.goto(`${scene}/?go&calidad=baja`);
    await page.getByRole('button', { name: /^Ajustes/ }).tap();
    await fila(page).tap();
    await expect(page.getByRole('heading', { name: 'Fotografiar casas' })).toBeVisible();
    expect(new URL(page.url()).searchParams.get('calidad')).toBe('baja');
    await expect(page.getByRole('link', { name: 'Salir del modo campo' })).toHaveAttribute(
      'href',
      /^(?!.*campo).*calidad=baja/,
    );
    // Apaisado: los dos botones caben sin desplazarse.
    await page.setViewportSize({ width: 844, height: 340 });
    await expect(page.getByRole('button', { name: 'Empezar' })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('link', { name: 'Salir del modo campo' })).toBeInViewport({ ratio: 1 });
  } finally {
    await context.close();
  }
  const escritorio = await browser.newContext();
  try {
    const otra = await escritorio.newPage();
    await instalarFixture(otra);
    await otra.goto(`${scene}/?go&calidad=baja`);
    await otra.getByRole('button', { name: /^Ajustes/ }).click();
    await expect(otra.getByRole('dialog', { name: 'Ajustes' })).toContainText('Privacidad');
    await expect(fila(otra)).toHaveCount(0);
  } finally {
    await escritorio.close();
  }
});

test('Ajustes explica por qué la cámara no se puede usar por HTTP', async ({ browser }) => {
  const { context, page } = await movil(browser, TODO);
  try {
    await context.route('http://pueblo-fotos.test/**', async (route) => {
      const { pathname, search } = new URL(route.request().url());
      const response = await route.fetch({ url: `${scene}${pathname}${search}` });
      await route.fulfill({ response });
    });
    await page.goto('http://pueblo-fotos.test/?go&calidad=baja');
    expect(await page.evaluate(() => window.isSecureContext)).toBe(false);
    await page.getByRole('button', { name: /^Ajustes/ }).tap();
    const ajustes = page.getByRole('dialog', { name: 'Ajustes' });
    await expect(ajustes.getByText('Fotografiar casas requiere HTTPS para acceder a la cámara.')).toBeVisible();
    await expect(ajustes.getByRole('link', { name: 'Fotografiar casas' })).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test('los permisos denegados se pueden reintentar sin recargar', async ({ browser }) => {
  const { context, page } = await movil(browser, TODO);
  try {
    await page.addInitScript(() => {
      const w = window as any;
      w.__pedidas = 0;
      (DeviceOrientationEvent as any).requestPermission = async () => {
        w.__pedidas++;
        return 'denied';
      };
    });
    await page.goto(`${scene}/?campo&go&calidad=baja`);
    await page.getByRole('button', { name: 'Empezar' }).tap();
    // Sin permiso de ubicación en el contexto, el GPS también se deniega.
    for (const name of ['Reintentar GPS', 'Reintentar brújula'])
      await expect(page.getByRole('button', { name })).toBeVisible();
    await page.getByRole('button', { name: 'Reintentar brújula' }).tap();
    await expect.poll(() => page.evaluate(() => (window as any).__pedidas)).toBe(2);
    await expect(page.getByRole('button', { name: 'Reintentar brújula' })).toBeVisible();
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 40, longitude: -2, accuracy: 8 });
    await page.getByRole('button', { name: 'Reintentar GPS' }).tap();
    await expect(page.getByText('precisión ±8 m')).toBeVisible();
  } finally {
    await context.close();
  }
});
