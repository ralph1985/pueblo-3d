import { expect, test } from '@playwright/test';
import { vistasDeEscena } from '../capturas/vistas.mjs';
import { capturar, CONDICIONES, diferencia } from './capturas';
import { escenaPrueba, fin } from './fixture';
import { hardware, pending, scene } from './settings';

// Tres casas inventadas en terreno llano. No representa ningún municipio.
const casa = (id: string, x: number, z: number, color = '#b0764f', plantas = 2) => ({
  id,
  p: [x, z, x, z + 8, x + 9, z + 8, x + 9, z],
  plantas,
  h0: 0,
  h1: 0,
  color,
  uso: 'residencial',
});
const escena = (objetivo = casa('objetivo', -4, -20)) => ({
  ...escenaPrueba,
  edificios: [casa('oeste', -18, -20), objetivo, casa('este', 10, -20)],
});
const TAMANO = { ...CONDICIONES, ancho: 320, alto: 200 };

test.describe('capturas con cámara fija', () => {
  test.skip(!pending || hardware, 'escena sintética con SwiftShader');

  test('dos pasadas coinciden y se detectan los cambios de geometría y de material', async ({ browser }) => {
    const [vista] = vistasDeEscena(escena(), [{ id: 'objetivo' }], new Map(), { suelo: () => 0, aspecto: 1.6 });
    // Cada pasada cierra su página: una escena dibujándose de fondo frena mucho a la siguiente.
    const pasada = async (datos: ReturnType<typeof escena>) => {
      const context = await browser.newContext({
        viewport: { width: TAMANO.ancho, height: TAMANO.alto },
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
      });
      try {
        const page = await context.newPage();
        await page.route('**/data/pueblo.json', (route) => route.fulfill({ json: datos }));
        await page.route('**/data/terreno.bin', (route) =>
          route.fulfill({ contentType: 'application/octet-stream', body: Buffer.alloc(fin) }),
        );
        return await capturar(page, scene, vista, TAMANO);
      } finally {
        await context.close();
      }
    };
    const antes = await pasada(escena());
    const lienzo = await browser.newPage();
    const comparar = async (datos: ReturnType<typeof escena>) => {
      const { distintos, parte, maximo } = await diferencia(lienzo, antes, await pasada(datos));
      test.info().annotations.push({ type: 'diferencia', description: `${distintos} píxeles, máximo ${maximo}` });
      console.log(`      ${distintos} píxeles distintos (${(parte * 100).toFixed(3)} %), máximo ${maximo}`);
      return parte;
    };
    // En la misma máquina SwiftShader repite la imagen: se deja un margen de 1 píxel de cada 5000.
    expect(await comparar(escena()), 'sin cambios').toBeLessThanOrEqual(0.0002);
    // Cambios pequeños a propósito, de la escala de un retoque.
    expect(await comparar(escena(casa('objetivo', -4, -20, '#b0764f', 3))), 'una planta más').toBeGreaterThan(0.01);
    expect(await comparar(escena(casa('objetivo', -4, -20, '#d8d2c4'))), 'otro revoco').toBeGreaterThan(0.01);
    await lienzo.close();
  });
});
