import { expect, type Page } from '@playwright/test';

// Geometría cartesiana mínima para ejercitar el visor en ramas sin escena.
export const casco = { x0: -30, z0: -30, paso: 5, nx: 13, nz: 13, offset: 0 };
export const entorno = { x0: -100, z0: -100, paso: 25, nx: 9, nz: 9, offset: 2 * casco.nx * casco.nz };
export const fin = entorno.offset + 2 * entorno.nx * entorno.nz;
export const ROTULO_BORDE = 'Punto de interés de prueba en el borde occidental';
export const escenaPrueba = {
  origen: { nombre: 'Escena de prueba', lat: 40, lon: -2, alt: 0 },
  inicio: { x: 0, z: 0, rumbo: 0 },
  terreno: { casco, entorno },
  edificios: [{ id: 'muro-prueba', p: [-5, -9, -5, -5, 5, -5, 5, -9], plantas: 2, h0: 0, h1: 0, color: '#b08060' }],
  calles: [{ id: 1, tipo: 'residential', ancho: 5, p: [-25, 0, 0, 25, 0, 0] }],
  zonas: [],
  cauces: [],
  pois: [{ nombre: ROTULO_BORDE, tipo: 'place=square', x: -29, y: 0, z: -22 }],
  attribution: {
    texto: 'Geometría sintética local',
    fuentes: [{ nombre: 'Fuente de prueba', licencia: 'Sin licencia publicada', url: 'https://example.org/fuente' }],
  },
};

export async function instalarFixture(page: Page) {
  await page.route('**/data/pueblo.json', (route) => route.fulfill({ json: escenaPrueba }));
  await page.route('**/data/terreno.bin', (route) =>
    route.fulfill({ contentType: 'application/octet-stream', body: Buffer.alloc(fin) }),
  );
}

/** Un sensor real emite sin parar: se repite hasta que se escucha. Alpha 0: mirando al norte. */
export const norte = (page: Page) =>
  expect(async () => {
    await page.evaluate(() =>
      dispatchEvent(
        new DeviceOrientationEvent('deviceorientationabsolute', { alpha: 0, beta: 90, gamma: 0, absolute: true }),
      ),
    );
    await expect(page.getByText('arrastra para ajustar')).toBeVisible({ timeout: 500 });
  }).toPass();
