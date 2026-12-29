import { expect, test, type Page } from '@playwright/test';
import { instalarFixture } from './fixture';
import { pending, scene } from './settings';

test.use({ viewport: { width: 640, height: 360 } });
test.skip(!pending, 'usa la escena mínima, de terreno llano');
test.setTimeout(200_000);

// El visor no expone la cámara sin ?perf, y ?perf no tiene vuelo: su altura se lee de la
// matriz de vista que se envía a WebGL. El terreno de la escena mínima está a cota cero.
async function cargar(page: Page, params = '') {
  await instalarFixture(page);
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    const vistas = new WeakSet<WebGLUniformLocation>();
    const alturas: number[] = [];
    Object.assign(window, { __alturas: alturas });
    const localizar = gl.getUniformLocation,
      subir = gl.uniformMatrix4fv;
    gl.getUniformLocation = function (programa, nombre) {
      const sitio = localizar.call(this, programa, nombre);
      if (sitio && nombre === 'viewMatrix') vistas.add(sitio);
      return sitio;
    };
    gl.uniformMatrix4fv = function (this: WebGL2RenderingContext, sitio: WebGLUniformLocation | null, ...resto: any[]) {
      if (sitio && vistas.has(sitio)) {
        const m = resto[1] as Float32Array;
        alturas.push(-(m[4] * m[12] + m[5] * m[13] + m[6] * m[14]));
      }
      return (subir as Function).call(this, sitio, ...resto);
    };
  });
  // En calidad baja no hay sombras, así que no se cuela la cámara del sol.
  await page.goto(`${scene}/?calidad=baja&${params}`);
  // ?go arranca dentro; en los demás casos se espera al botón de la portada.
  await expect(
    params === 'go'
      ? page.getByRole('button', { name: 'Abrir plano' })
      : page.getByRole('button', { name: /^Bajar a la calle$/ }),
  ).toBeEnabled({ timeout: 60_000 });
  await expect.poll(() => altura(page), { timeout: 60_000 }).toEqual(expect.any(Number));
}

const alturas = (page: Page) => page.evaluate(() => (window as any).__alturas as number[]);
const altura = async (page: Page) => (await alturas(page)).at(-1);
const enLaCalle = (page: Page) => expect.poll(() => altura(page), { timeout: 90_000 }).toBeCloseTo(1.65, 1);
const bajar = (page: Page) => page.getByRole('button', { name: /^Bajar a la calle$/ }).click({ timeout: 60_000 });
const intermedias = async (page: Page) => (await alturas(page)).filter((y) => y > 5 && y < 55).length;

test('la portada mira desde lo alto y al bajar la cámara llega a la calle poco a poco', async ({ page }) => {
  await cargar(page);
  expect(await altura(page)).toBeGreaterThan(50);
  expect(await intermedias(page)).toBe(0);
  await bajar(page);
  await enLaCalle(page);
  expect(await intermedias(page)).toBeGreaterThan(3);
});

test.describe('con movimiento reducido', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('la bajada es un corte', async ({ page }) => {
    await cargar(page);
    expect(await altura(page)).toBeGreaterThan(50);
    await bajar(page);
    await enLaCalle(page);
    expect(await intermedias(page)).toBe(0);
  });
});

test('con ?go, ?pos o ?perf la cámara está en la calle desde el principio', async ({ page }) => {
  for (const params of ['go', 'pos=0,8', 'perf']) {
    await cargar(page, params);
    await enLaCalle(page);
    expect(
      (await alturas(page)).every((y) => Math.abs(y - 1.65) < 0.1),
      params,
    ).toBe(true);
  }
});
