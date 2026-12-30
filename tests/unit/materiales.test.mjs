import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { MeshStandardMaterial, ShaderLib } from 'three';
import { createServer } from 'vite';

const cargar = async (prueba) => {
  const server = await createServer({
    server: { middlewareMode: true, ws: false },
    logLevel: 'silent',
    appType: 'custom',
  });
  try {
    await prueba((ruta) => server.ssrLoadModule(ruta));
  } finally {
    await server.close();
  }
};
const compilar = (m) => {
  const s = {
    uniforms: {},
    vertexShader: ShaderLib.standard.vertexShader,
    fragmentShader: ShaderLib.standard.fragmentShader,
  };
  m.onBeforeCompile(s);
  return s;
};

test('los materiales encadenan farolas, oclusión, aparejo y terreno; en calidad baja, sin relieve ni ruido', () =>
  cargar(async (modulo) => {
    const { conAparejo, conTerreno, materialMuros } = await modulo('/src/mundo/aparejo.ts');
    const { iluminar } = await modulo('/src/mundo/iluminar.ts');
    const base = () => Object.assign(new MeshStandardMaterial(), { onBeforeCompile: iluminar });
    const muros = materialMuros(),
      terreno = conTerreno(base()),
      liso = base();
    for (const m of [muros, conAparejo(base()), terreno]) {
      const s = compilar(m);
      for (const u of ['farolaPos', 'oclPlano', 'uRuido']) assert.ok(u in s.uniforms, u);
    }
    assert.match(compilar(muros).vertexShader, /vAsp = aspecto;/);
    assert.match(compilar(muros).fragmentShader, /aparejo\(diffuseColor\.rgb, vAsp\)[\s\S]*gRel\.x != 0\./);
    assert.equal(new Set([muros, terreno, liso].map((m) => m.customProgramCacheKey())).size, 3);

    const sencillo = materialMuros(true),
      s = compilar(sencillo);
    assert.ok(
      !('uRuido' in s.uniforms) &&
        !s.fragmentShader.includes('textureLod(uRuido') &&
        !s.fragmentShader.includes('gRel.x != 0.'),
    );
    assert.notEqual(sencillo.customProgramCacheKey(), muros.customProgramCacheKey());
    assert.ok(!('uRuido' in compilar(conTerreno(base(), true)).uniforms));
  }));

test('los cristales reflejan el cielo de esa hora y son lo único que lleva su color', () =>
  cargar(async (modulo) => {
    const { CRISTAL, colorCristal, conCristal } = await modulo('/src/mundo/cristal.ts');
    const { iluminar } = await modulo('/src/mundo/iluminar.ts');
    const { Malla } = await modulo('/src/mundo/malla.ts');
    const { crearAmbiente } = await modulo('/src/mundo/hora.ts');
    const base = () => Object.assign(new MeshStandardMaterial(), { onBeforeCompile: iluminar });
    const cielo = crearAmbiente(),
      m = conCristal(base(), cielo),
      s = compilar(m);
    assert.ok('farolaPos' in s.uniforms, 'conserva las farolas');
    assert.equal(s.uniforms.uCenit.value, cielo.cenit); // el mismo objeto: sigue a la hora sin copiarlo
    for (const trozo of ['roughnessFactor = 0.15', 'inverseTransformDirection(reflect('])
      assert.ok(s.fragmentShader.includes(trozo), trozo);
    assert.match(s.vertexShader, /vCristal = distance\(color\.rgb, uCristal\) < 0\.001/);
    assert.notEqual(m.customProgramCacheKey(), base().customProgramCacheKey());

    // El color compactado a 16 bits se reconoce, y el de la forja, el más parecido, no.
    const compactado = (color) => {
      const malla = new Malla();
      malla.tri([0, 0, 0], [1, 0, 0], [0, 1, 0], color);
      return malla.geometria().getAttribute('color');
    };
    const distancia = (color) => {
      const c = compactado(color),
        k = s.uniforms.uCristal.value;
      return Math.hypot(c.getX(0) - k.r, c.getY(0) - k.g, c.getZ(0) - k.b);
    };
    assert.ok(distancia(CRISTAL) < 0.0001);
    assert.ok(distancia('#27231f') > 0.003);

    // El turno de cada ventana sobrevive a los 16 bits, y sin turno no se enciende.
    const turno = (color) => (compactado(color).getZ(0) - s.uniforms.uCristal.value.b - 0.0001) / 0.0008;
    for (const v of [0, 0.3, 0.6, 1]) {
      assert.ok(Math.abs(turno(colorCristal(v)) - v) < 0.02, `turno ${v}`);
      assert.ok(distancia(colorCristal(v)) < 0.00095);
    }
    assert.ok(turno(colorCristal(null)) < -0.1);
  }));

test('la geometría se compacta sin cambiar lo que se dibuja y conserva el aspecto por vértice', () =>
  cargar(async (modulo) => {
    const { Malla, BALDOSA } = await modulo('/src/mundo/malla.ts');
    const m = new Malla();
    m.tri([0, 0, 0], [1, 0, 0], [0, 0, 1], '#ffffff', [0, 1, 0]);
    m.aspecto = ([x, , z]) => [x, z, BALDOSA, 1];
    m.tri([0, 0, 0], [0, 0, 2], [0, 2, 0], '#000000', [-1, 0, 0]);
    const g = m.geometria(),
      { color, normal, aspecto, position } = g.attributes;
    assert.ok(
      color.array instanceof Uint16Array && color.normalized && normal.array instanceof Int8Array && normal.normalized,
    );
    assert.equal(position.count, 6);
    assert.deepEqual([normal.getX(0), normal.getY(0), normal.getZ(0), color.getX(0), color.getX(3)], [0, 1, 0, 1, 0]);
    assert.deepEqual([normal.getX(3), normal.getY(3)], [-1, 0]);
    assert.deepEqual([aspecto.getZ(0), aspecto.getX(4), aspecto.getY(4), aspecto.getZ(4)], [0, 0, 2, BALDOSA]);
  }));

test('tejados, calles y aceras llevan su aspecto', () =>
  cargar(async (modulo) => {
    const { decodificarTerreno } = await modulo('/src/datos.ts');
    const { ASFALTO, BALDOSA, ENLOSADO, HORMIGON, LISO, LOSAS, TEJA_T, TIERRA } = await modulo('/src/mundo/malla.ts');
    const { mallaCalles } = await modulo('/src/mundo/calles.ts');
    const { mallaUrbano } = await modulo('/src/mundo/urbano.ts');
    const { mallaEdificios } = await modulo('/src/mundo/edificios.ts');
    const { escena, terrenoHex } = JSON.parse(
      readFileSync(new URL('../fixtures/escena-v1.json', import.meta.url), 'utf8'),
    );
    const datos = { ...escena, ...decodificarTerreno(escena.terreno, new ArrayBuffer(terrenoHex.length / 2)) };
    const tipos = (malla) => new Set(malla.asp.filter((_, i) => i % 4 === 2));
    const suelo = () => 0,
      calle = { id: 1, tipo: 'residential', ancho: 4, p: [0, 0, 0, 60, 0, 0] };
    const firmes = (mas) => [...tipos(mallaCalles({ ...datos, calles: [{ ...calle, ...mas }] }, suelo))];
    assert.deepEqual(firmes({}), [HORMIGON]);
    assert.deepEqual(firmes({ firme: 'asphalt' }), [ASFALTO]);
    assert.deepEqual(firmes({ tipo: 'track' }), [TIERRA]);
    assert.deepEqual(firmes({ nombre: 'Plaza Mayor' }), [LISO]);
    // En OSM «paving_stones» son piezas regulares: no se dibujan como piedra irregular.
    assert.deepEqual(firmes({ firme: 'paving_stones' }), [ENLOSADO]);
    assert.deepEqual(firmes({ firme: 'cobblestone' }), [LOSAS]);

    const casa = { ...datos.edificios[0], id: 'larga', p: [0, 4, 0, 10, 60, 10, 60, 4], huecos: [] };
    const urbano = mallaUrbano({ ...datos, edificios: [casa], calles: [calle], zonas: [] }, suelo).malla;
    assert.ok(tipos(urbano).has(BALDOSA));
    // Hay tapas sobre el firme, no flotando a la altura de la acera.
    assert.ok(urbano.pos.some((y, i) => i % 3 === 1 && Math.abs(y - 0.142) < 1e-9));
    assert.ok(tipos(mallaEdificios({ ...datos, edificios: [casa] }).malla).has(TEJA_T));
  }));
