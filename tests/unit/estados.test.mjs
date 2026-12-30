import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { avanceVacio, marcar, recuento, referencias, validarAvance } from '../../src/campo/estados.ts';

const origen = { nombre: 'Prueba', lat: 40, lon: -2, alt: 900 };
const p = [0, 0, 1, 0, 1, 1];
const edificios = [
  { id: 'casa1_part1', uso: 'residencial', p },
  { id: 'casa1_part2', uso: 'residencial', p },
  { id: 'casa2', uso: 'residencial', p },
  { id: 'casa3', uso: 'residencial', p },
  { id: 'nave', uso: 'industrial', p },
  { id: 'sinuso', p },
];
const escena = { origen, edificios };
const vacio = () => avanceVacio('pueblo', origen, '2026-05-01');

test('casa es una referencia residencial, con todas sus partes', () => {
  const r = referencias(edificios);
  assert.equal(r.size, 5);
  assert.equal(r.get('casa1').partes.length, 2);
  assert.deepEqual(
    [...r].filter(([, x]) => x.casa).map(([id]) => id),
    ['casa1', 'casa2', 'casa3'],
  );
});

test('solo cuenta como terminada la apuntada; lo que no es casa va aparte', () => {
  let a = marcar(vacio(), 'terminada', ['casa1', 'nave'], '2026-05-02');
  a = marcar(a, 'conFotos', ['casa2'], '2026-05-02');
  a = marcar(a, 'propuesta', ['casa3'], '2026-05-02');
  const r = recuento(validarAvance(a, escena, 'pueblo'), referencias(edificios));
  assert.deepEqual(r.casas, { total: 3, terminada: 1, propuesta: 1, conFotos: 1, sinDatos: 0 });
  assert.equal(r.restantes, 2);
  assert.deepEqual([r.otros.total, r.otros.terminada, r.otros.sinDatos], [2, 1, 1]);
});

test('cambiar de estado mueve; quitar no deja rastro', () => {
  let a = marcar(vacio(), 'conFotos', ['casa2'], '2026-05-02');
  a = marcar(a, 'terminada', ['casa2', 'casa2'], '2026-05-03');
  assert.deepEqual([a.terminadas, a.conFotos, a.actualizado], [['casa2'], [], '2026-05-03']);
  a = marcar(a, 'sinDatos', ['casa2'], '2026-05-04');
  assert.ok(!JSON.stringify(a).includes('casa2'));
});

test('se rechaza lo incoherente, también cualquier lista de más', () => {
  const malo = (cambio, causa) =>
    assert.throws(() => validarAvance({ ...vacio(), ...cambio }, escena, 'pueblo'), causa);
  malo({ version: 2 }, /formato/);
  malo({ municipio: 'otro' }, /otro municipio/);
  malo({ origen: { ...origen, lat: 41 } }, /origen/);
  malo({ terminadas: ['nada'] }, /inexistente/);
  malo({ terminadas: ['casa1_part1'] }, /inexistente/);
  malo({ terminadas: ['casa2'], propuestas: ['casa2'] }, /repetida/);
  malo({ conFotos: ['casa2', 'casa2'] }, /repetida/);
  malo({ terminadas: Array(6).fill('casa2') }, /lista/);
  malo({ terminadas: 'casa2' }, /lista/);
  malo({ excluidas: ['casa2'] }, /no admitidos/);
  malo({ actualizado: 'ayer' }, /fecha/);
});

test('el script crea, marca y cuenta; con un error no escribe', () => {
  const carpeta = mkdtempSync(join(tmpdir(), 'estado-campo-'));
  try {
    const [e, c, s] = ['pueblo.json', 'config.json', 'estado.json'].map((n) => join(carpeta, n));
    writeFileSync(e, JSON.stringify(escena));
    writeFileSync(c, JSON.stringify({ id: 'pueblo' }));
    const correr = (...a) =>
      execFileSync(process.execPath, ['scripts/estado-campo.mjs', e, c, s, ...a], { encoding: 'utf8', stdio: 'pipe' });
    assert.match(correr(), /Casas: 3 .*Quedan 3/);
    assert.ok(existsSync(s));
    assert.match(correr('terminada', 'casa1'), /terminadas 1,.*Quedan 2/);
    const antes = readFileSync(s, 'utf8');
    const mal = spawnSync(process.execPath, ['scripts/estado-campo.mjs', e, c, s, 'terminada', 'casa2', 'nada']);
    assert.equal(mal.status, 1);
    assert.equal(readFileSync(s, 'utf8'), antes);
    assert.match(correr('quitar', 'casa1'), /Quedan 3/);
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
});
