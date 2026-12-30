import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const raiz = new URL('../../', import.meta.url);
const script = (ruta) => readFileSync(new URL(ruta, raiz), 'utf8');

function preparar({ id, estado = 'listo', origen = id, datos = true }) {
  const root = mkdtempSync(join(tmpdir(), 'pueblo-release-'));
  mkdirSync(join(root, 'scripts'));
  mkdirSync(join(root, 'public/data'), { recursive: true });
  writeFileSync(join(root, 'config.json'), JSON.stringify({ id, nombre: id, estado }));
  writeFileSync(join(root, 'scripts/require-release.mjs'), script('./scripts/require-release.mjs'));
  if (datos) {
    writeFileSync(join(root, 'public/data/pueblo.json'), JSON.stringify({ origen: { nombre: origen } }));
    writeFileSync(join(root, 'public/data/terreno.bin'), Buffer.from([1, 2, 3]));
  }
  return root;
}

function ejecutar(root, ruta, variables = {}) {
  return spawnSync(process.execPath, [join(root, ruta)], {
    cwd: root,
    encoding: 'utf8',
    env: { PATH: process.env.PATH ?? '', ...variables },
  });
}

const runbook = readFileSync(new URL('../../docs/deployment.md', import.meta.url), 'utf8');
const filtroVercel = runbook.match(/^node -e '([^'\n]+)'$/m)?.[1];
assert.ok(filtroVercel, 'docs/deployment.md debe incluir el filtro Vercel ejecutable');

function simularFiltro(root, variables = {}) {
  return spawnSync(process.execPath, ['-e', filtroVercel], {
    cwd: root,
    encoding: 'utf8',
    env: { PATH: process.env.PATH ?? '', ...variables },
  });
}

function assertExitCode(resultado, esperado) {
  assert.equal(resultado.status, esperado, resultado.stderr || resultado.error?.message);
}

for (const id of ['palomares', 'belmontejo']) {
  test(`el guard de release permite ${id} solo con identidad, rama y recursos coincidentes`, (t) => {
    const root = preparar({ id });
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const base = { VERCEL: '1', VERCEL_GIT_COMMIT_REF: id, PUEBLO_DEPLOY_BRANCH: id };

    assertExitCode(ejecutar(root, 'scripts/require-release.mjs', base), 0);
    assertExitCode(ejecutar(root, 'scripts/require-release.mjs', { ...base, VERCEL_GIT_COMMIT_REF: 'main' }), 1);
    assertExitCode(
      ejecutar(root, 'scripts/require-release.mjs', {
        ...base,
        VERCEL_GIT_COMMIT_REF: id,
        PUEBLO_DEPLOY_BRANCH: id === 'palomares' ? 'belmontejo' : 'palomares',
      }),
      1,
    );
    assertExitCode(ejecutar(root, 'scripts/require-release.mjs', { VERCEL: '1', VERCEL_GIT_COMMIT_REF: id }), 1);

    const wrongIdentity = preparar({ id, origen: 'otro-municipio' });
    try {
      assertExitCode(ejecutar(wrongIdentity, 'scripts/require-release.mjs', base), 1);
    } finally {
      rmSync(wrongIdentity, { recursive: true, force: true });
    }

    const missingData = preparar({ id, datos: false });
    try {
      assertExitCode(ejecutar(missingData, 'scripts/require-release.mjs', base), 1);
    } finally {
      rmSync(missingData, { recursive: true, force: true });
    }
  });

  test(`el filtro Vercel simulado solo deja continuar la rama lista de ${id}`, (t) => {
    const root = preparar({ id });
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const build = { VERCEL_GIT_COMMIT_REF: id, PUEBLO_DEPLOY_BRANCH: id };

    assertExitCode(simularFiltro(root, build), 1);
    assertExitCode(simularFiltro(root, { ...build, VERCEL_GIT_COMMIT_REF: 'common' }), 0);
    assertExitCode(
      simularFiltro(root, {
        ...build,
        VERCEL_GIT_COMMIT_REF: id === 'palomares' ? 'belmontejo' : 'palomares',
        PUEBLO_DEPLOY_BRANCH: id,
      }),
      0,
    );
    assertExitCode(simularFiltro(root, { VERCEL_GIT_COMMIT_REF: id }), 0);

    const pending = preparar({ id, estado: 'pendiente' });
    try {
      assertExitCode(simularFiltro(pending, build), 0);
      assertExitCode(ejecutar(pending, 'scripts/require-release.mjs', { VERCEL: '1', ...build }), 1);
    } finally {
      rmSync(pending, { recursive: true, force: true });
    }
  });
}
