// Orden `npm run capturas`: no es una prueba y no entra en la CI. Ver docs/pruebas.md.
import { expect, test } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { capturar, CONDICIONES, diferencia, type Condiciones } from '../e2e/capturas';
import { municipio, pending } from '../e2e/settings';
import { resolverVistas, type Vista } from './vistas.mjs';

const { IDS, VISTAS, CONTRA, SALIDA = 'capturas/actual', HORA, MODELO } = process.env;

type Lista = { condiciones?: Partial<Condiciones>; vistas?: Vista[] };

test('capturas del municipio', async ({ browser, baseURL }) => {
  test.setTimeout(0);
  expect(pending, `${municipio.id} no tiene escena: ejecútalo en la rama de un municipio`).toBe(false);
  expect(CONTRA && resolve(CONTRA), 'SALIDA y CONTRA deben ser carpetas distintas').not.toBe(resolve(SALIDA));
  // Contra una tanda anterior se repiten sus cámaras, para que solo cambie la escena.
  const archivo = VISTAS ?? (CONTRA ? join(CONTRA, 'camaras.json') : undefined);
  const lista: Lista = archivo ? JSON.parse(await readFile(archivo, 'utf8')) : {};
  const condiciones = { ...CONDICIONES, ...lista.condiciones, ...(HORA && { hora: HORA }), ...(MODELO && { modelo: MODELO as Condiciones['modelo'] }) };
  // `IDS` elige de la lista por nombre o id; lo que no esté en ella se encuadra solo.
  const pedidas = IDS?.split(',').flatMap((id) => {
    const suyas = lista.vistas?.filter((v) => v.nombre === id || v.id === id);
    return suyas?.length ? suyas : [{ id }];
  });
  const vistas = await resolverVistas(new URL('../..', import.meta.url), pedidas ?? lista.vistas,
    { aspecto: condiciones.ancho / condiciones.alto });
  await mkdir(SALIDA, { recursive: true });
  await writeFile(join(SALIDA, 'camaras.json'), `${JSON.stringify({ condiciones, vistas }, null, 2)}\n`);

  const cambios: Record<string, unknown> = {};
  for (const vista of vistas) {
    const nombre = vista.nombre.replace(/[^\p{L}\p{N}._-]+/gu, '_');
    const context = await browser.newContext({
      baseURL, viewport: { width: condiciones.ancho, height: condiciones.alto }, deviceScaleFactor: 1, reducedMotion: 'reduce',
    });
    try {
      const page = await context.newPage();
      const inicio = Date.now();
      const png = await capturar(page, baseURL!, vista, condiciones);
      await writeFile(join(SALIDA, `${nombre}.png`), png);
      let comparacion = '';
      if (CONTRA) {
        // En una página vacía: la de la escena sigue dibujando y lo frena todo.
        await page.goto('about:blank');
        const d = await diferencia(page, await readFile(join(CONTRA, `${nombre}.png`)), png);
        cambios[nombre] = { distintos: d.distintos, parte: d.parte, maximo: d.maximo };
        if (d.distintos) await writeFile(join(SALIDA, `${nombre}.diferencia.png`), d.mapa);
        comparacion = `, ${d.distintos} píxeles distintos (${(d.parte * 100).toFixed(3)} %)`;
      }
      console.log(`${join(SALIDA, nombre)}.png en ${((Date.now() - inicio) / 1000).toFixed(1)} s${vista.visible === undefined ? '' : `, despejado ${Math.round(vista.visible * 100)} %`}${comparacion}`);
    } finally {
      await context.close();
    }
  }
  if (CONTRA) await writeFile(join(SALIDA, 'diferencias.json'), `${JSON.stringify(cambios, null, 2)}\n`);
});
