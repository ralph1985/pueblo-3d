import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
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

test('quality solo pasa si todo ha ido bien o si ese árbol ya estaba probado', () => {
  const yaml = readFileSync(new URL('.github/workflows/ci.yml', raiz), 'utf8');
  const guion = yaml.match(/name: Reunir los resultados[\s\S]*?run: \|\n((?: {10}.*\n?)+)/)?.[1];
  assert.ok(guion);
  const estados = ['success', 'failure', 'cancelled', 'skipped'];
  for (const STATIC of estados)
    for (const BROWSER of estados)
      for (const TOWN of estados)
        for (const TESTED of ['true', '']) {
          const env = { PATH: process.env.PATH, STATIC, BROWSER, TOWN, TESTED };
          const vale = (r) => r === 'success' || (r === 'skipped' && TESTED === 'true');
          const pasa = spawnSync('bash', ['-e', '-c', guion], { env }).status === 0;
          assert.equal(pasa, STATIC === 'success' && vale(BROWSER) && vale(TOWN), JSON.stringify(env));
        }
});
