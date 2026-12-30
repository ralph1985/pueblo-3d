import assert from 'node:assert/strict';
import test from 'node:test';
import { dentro } from '../../src/datos.ts';
import { manojo, mataMonte } from '../../src/mundo/matas-geometria.ts';
import { NADA, planoSuelo, puestosMatas, sembrarHierba, tipoSuelo } from '../../src/mundo/suelo-vegetal.ts';

const casa = [10, 10, 18, 10, 18, 18, 10, 18],
  plaza = [-30, -30, -18, -30, -18, -18, -30, -18];
const balsa = [20, -30, 30, -30, 30, -20, 20, -20];
const calle = { id: 1, tipo: 'residential', ancho: 5, p: [-40, 0, 0, 40, 0, 0] };

/** Casco llano de 100 m, todo del mismo color en la foto. */
function escena([R, G, B] = [130, 150, 90]) {
  const nx = 21,
    color = new Uint8Array(nx * nx * 3);
  for (let i = 0; i < nx * nx; i++) color.set([R, G, B], i * 3);
  return {
    casco: { x0: -50, z0: -50, paso: 5, nx, nz: nx, v: new Int16Array(nx * nx) },
    entorno: { x0: -100, z0: -100, paso: 25, nx: 9, nz: 9, v: new Int16Array(81) },
    colorCasco: color,
    calles: [calle],
    cauces: [],
    tapias: [],
    edificios: [{ id: 'a', p: casa, h0: 0, h1: 3 }],
    zonas: [
      { tipo: 'plaza', p: plaza },
      { tipo: 'agua', p: balsa },
    ],
  };
}
const SIEMBRA = { radio: 40, paso: 0.5, tope: 30000 };
const llano = () => 0;
function sembrar(d, suelo = llano, x = 0, z = 0, siembra = SIEMBRA) {
  const m = new Float32Array(siembra.tope * 16),
    c = new Float32Array(siembra.tope * 3);
  const n = sembrarHierba(d, planoSuelo(d), suelo, x, z, siembra, m, c);
  return Array.from({ length: n }, (_, i) => ({ x: m[i * 16 + 12], y: m[i * 16 + 13], z: m[i * 16 + 14] }));
}
const pavimento = ({ x, z }) =>
  (Math.abs(z) < 2.5 && Math.abs(x) <= 40) || [casa, plaza, balsa].some((p) => dentro(x, z, p));

test('la hierba no crece en calles, casas, plazas ni agua', () => {
  const hierba = sembrar(escena());
  assert.ok(hierba.length > 1500, `solo ${hierba.length}`);
  assert.equal(hierba.filter(pavimento).length, 0);
  assert.ok(
    hierba.every((h) => h.y <= 0 && h.y > -0.05),
    'la hierba flota',
  );
});

test('solo crece sobre suelo verde o de tierra, respeta el tope y las plataformas', () => {
  assert.equal(sembrar(escena([128, 128, 128])).length, 0, 'sobre gris');
  assert.equal(sembrar(escena([90, 120, 170])).length, 0, 'sobre azul');
  assert.ok(sembrar(escena([170, 145, 110])).length > 200, 'sobre tierra');
  assert.equal(sembrar(escena(), llano, 0, 0, { ...SIEMBRA, tope: 100 }).length, 100);
  assert.equal(sembrar(escena(), () => 0.3).length, 0, 'sobre una plataforma');
  assert.equal(sembrar(escena(), llano, 500, 500).length, 0, 'fuera del casco');
});

test('al volver a plantar, cada manojo sigue en su sitio', () => {
  const d = escena(),
    clave = (h) => `${h.x},${h.z}`;
  const antes = sembrar(d),
    despues = new Set(sembrar(d, llano, 3, 0).map(clave));
  const comunes = antes.filter((h) => Math.hypot(h.x - 3, h.z) < 39);
  assert.ok(comunes.every((h) => despues.has(clave(h))));
});

test('las matas dejan libre un margen alrededor de lo pavimentado', () => {
  const d = escena(),
    matas = puestosMatas(d);
  assert.ok(matas.length > 200);
  for (const [x, z] of matas)
    for (const [a, b] of [
      [0, 0],
      [0.9, 0],
      [-0.9, 0],
      [0, 0.9],
      [0, -0.9],
    ]) {
      assert.ok(!pavimento({ x: x + a, z: z + b }), `mata junto a ${x},${z}`);
    }
  assert.ok(puestosMatas(d, 0.5).length < matas.length * 0.7);
  assert.equal(tipoSuelo(planoSuelo(d), 14, 14), NADA);
});

test('hierba y matas caben en su presupuesto de triángulos', () => {
  const caras = (g) => g.getAttribute('position').count / 3;
  assert.equal(caras(manojo(6)), 6);
  assert.ok(caras(mataMonte(30)) <= 65 && caras(mataMonte(60)) <= 125 && caras(mataMonte(6, 3.4)) <= 17);
});
