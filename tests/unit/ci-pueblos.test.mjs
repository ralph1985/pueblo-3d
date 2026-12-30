import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';

const raiz = new URL('../../', import.meta.url);

test('la CI prueba todos los pueblos que hay en municipios/', () => {
  const pueblos = readdirSync(new URL('municipios/', raiz), { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name);
  const matriz = readFileSync(new URL('.github/workflows/ci.yml', raiz), 'utf8').match(/^ +town: \[(.+)\]$/m)?.[1];
  assert.deepEqual(matriz?.split(', ').sort(), pueblos.sort());
});
