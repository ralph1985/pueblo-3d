import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matchesGlob } from 'node:path';
import test from 'node:test';

const { git } = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));

// Reglas de Vercel: sin coincidencias despliega y, si hay varias, basta una a `true`.
function despliega(rama) {
  const reglas = Object.entries(git.deploymentEnabled).filter(([patron]) => matchesGlob(rama, patron));
  return !reglas.length || reglas.some(([, activa]) => activa);
}

test('solo las ramas municipales crean despliegues automáticos en Vercel', () => {
  for (const rama of ['palomares', 'belmontejo']) assert.equal(despliega(rama), true, rama);
  for (const rama of [
    'common',
    'main',
    'fix/rotulos',
    'sync/palomares-map-labels',
    'dependabot/npm_and_yarn/vite-8.4.5',
  ]) {
    assert.equal(despliega(rama), false, rama);
  }
});
