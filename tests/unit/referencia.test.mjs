import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { comprobarReferencia, ORDEN } from '../caracterizacion/referencia.mjs';

test('el registro señala los cambios sin confirmar desde la raíz del repositorio', async (t) => {
  const raiz = await mkdtemp(join(tmpdir(), 'registro-'));
  t.after(() => rm(raiz, { recursive: true, force: true }));
  const git = (...a) =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=Prueba',
        '-c',
        'user.email=prueba@example.test',
        '-c',
        'commit.gpgsign=false',
        '-c',
        'core.hooksPath=/dev/null',
        ...a,
      ],
      { cwd: raiz, stdio: 'pipe' },
    );
  const escribir = async (ruta, texto) => {
    await mkdir(join(raiz, ruta, '..'), { recursive: true });
    await writeFile(join(raiz, ruta), texto);
  };
  const referencia = join(raiz, 'tests/fixtures/modelo.json');
  const registro = async () => {
    await comprobarReferencia(referencia, { a: 1 }, { [ORDEN]: '1' });
    return JSON.parse(await readFile(referencia, 'utf8')).registro;
  };
  git('init', '--quiet');
  for (const ruta of ['src/a.ts', 'config.json', 'public/data/pueblo.json', 'README.md']) await escribir(ruta, '1');
  git('add', '.');
  git('commit', '--quiet', '-m', 'inicial');

  // La propia referencia y la documentación no forman parte de lo que se caracteriza.
  await escribir('README.md', '2');
  assert.equal((await registro()).conCambios, false);
  for (const ruta of ['src/a.ts', 'config.json', 'public/data/pueblo.json', 'src/nuevo.ts']) {
    await escribir(ruta, '2');
    assert.equal((await registro()).conCambios, true, ruta);
    git('add', '.');
    git('commit', '--quiet', '-m', ruta);
  }
});
