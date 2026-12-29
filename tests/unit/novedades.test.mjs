import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { leerNovedades } from '../../src/novedades.ts';

const leer = (ruta) => readFileSync(new URL(`../../${ruta}`, import.meta.url), 'utf8');

test('lee versiones, fechas, secciones y elementos', () => {
  const texto = `# Novedades
Introducción que no se muestra.
- ni esta línea

## [2.0.0] - 2026-12-28
### Añadido
- Una cosa con \`?go\`.
- Otra.
### Interno
- No se ve.
### Corregido
- Un fallo.
`;
  assert.deepEqual(leerNovedades(texto), [
    {
      version: '2.0.0',
      fecha: '2026-12-28',
      secciones: [
        { nombre: 'Añadido', elementos: ['Una cosa con `?go`.', 'Otra.'] },
        { nombre: 'Corregido', elementos: ['Un fallo.'] },
      ],
    },
  ]);
});

test('omite «Sin publicar» y las versiones que se quedan vacías', () => {
  const texto = `## [Sin publicar]\r
### Añadido\r
- Pendiente.\r
## [1.2.0] - 2026-02-01\r
### Interno\r
- Solo interno.\r
### Añadido\r
## [1.1.0] - 2026-01-01\r
### Eliminado\r
- Algo.\r
`;
  assert.deepEqual(
    leerNovedades(texto).map((e) => e.version),
    ['1.1.0'],
  );
});

test('cada dependencia publicada tiene su crédito y su licencia', () => {
  const { dependencies } = JSON.parse(leer('package.json'));
  const textos = leer('public/licencias/librerias.txt');
  for (const nombre of Object.keys(dependencies))
    assert.ok(textos.includes(`=== ${nombre} ===`), `Falta la licencia de ${nombre}`);
});
