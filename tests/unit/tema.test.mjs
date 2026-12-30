import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { COLORES_SERIE, contraste, ponerTema, validarTema, variablesCss } from '../../src/tema.ts';

const leer = (ruta) => readFileSync(new URL(`../../${ruta}`, import.meta.url), 'utf8');
const NOMBRE = 'Villanueva de la Sierra';
const validar = (tema) => validarTema(tema, NOMBRE);
const completo = {
  colores: {
    principal: '#2F5D50',
    portada: '#16302a',
    portadaAcento: '#e0b070',
    accion: '#e0b070',
    accionTexto: '#16302a',
  },
  titulo: { letra: 'georgia', peso: 500, partir: 'de la Sierra' },
  esquinas: 'pastilla',
  portada: 'titular',
  escudo: 'favicon.png',
  bienvenida: 'Pasea por el pueblo.',
  web: { nombre: 'Web del ayuntamiento', url: 'https://example.org/pueblo?a=1&b=2' },
};

test('un tema vacío es el de serie y uno completo conserva lo declarado', () => {
  assert.deepEqual(validar({}), {
    colores: COLORES_SERIE,
    titulo: { letra: 'alegreya-sc', peso: 800 },
    esquinas: 'rectas',
    portada: 'placa',
  });
  const t = validar(completo);
  assert.equal(t.colores.principal, '#2f5d50');
  assert.equal(t.colores.fondo, COLORES_SERIE.fondo);
  assert.deepEqual(t.titulo, completo.titulo);
  assert.deepEqual(t.web, completo.web);
  // Cada letra trae su peso si no se declara.
  assert.equal(validar({ titulo: { letra: 'source-serif' } }).titulo.peso, 700);
});

test('rechaza claves, tipos y valores que no son los del contrato', () => {
  const malos = [
    null,
    [],
    'oscuro',
    { color: {} },
    { colores: { fondoOscuro: '#000000' } },
    { titulo: { tamano: 2 } },
    { web: { ...completo.web, extra: 1 } },
    { colores: { principal: 'red' } },
    { colores: { principal: '#123' } },
    { colores: { principal: '#1f429b;}body{x:y' } },
    { colores: [] },
    { titulo: { letra: 'comic' } },
    { titulo: { peso: 300 } },
    { titulo: { peso: '700' } },
    { titulo: { peso: 450.5 } },
    { titulo: { partir: 'Sierra Alta' } },
    { titulo: { partir: 'erra' } },
    { titulo: { partir: NOMBRE } },
    { esquinas: 'redondas' },
    { portada: 'foto' },
    { escudo: '../secreto.png' },
    { escudo: '/etc/x.png' },
    { escudo: 'a/../../x.png' },
    { escudo: 'https://example.org/x.png' },
    { escudo: 'escudo.html' },
    { escudo: 4 },
    { bienvenida: '' },
    { bienvenida: ' con espacios ' },
    { bienvenida: 'a'.repeat(141) },
    { bienvenida: 3 },
    { web: { nombre: 'x', url: 'http://example.org' } },
    { web: { nombre: 'x', url: 'javascript:alert(1)' } },
    { web: { nombre: 'x', url: 'https://' } },
    { web: { nombre: 'x', url: 'https://exa mple.org' } },
    { web: { url: 'https://example.org' } },
    { web: { nombre: 'a'.repeat(61), url: 'https://example.org' } },
  ];
  for (const malo of malos) assert.throws(() => validar(malo), /config\.json "tema"/, JSON.stringify(malo));
});

test('exige contraste WCAG AA y un fondo de paneles claro', () => {
  assert.equal(Math.round(contraste('#000000', '#ffffff')), 21);
  assert.throws(() => validar({ colores: { textoSuave: '#999999' } }), /textoSuave.*4\.5:1/);
  assert.throws(() => validar({ colores: { principal: '#e5b77e' } }), /principal/);
  // Cambiar solo la portada obliga a revisar lo que va encima.
  assert.throws(() => validar({ colores: { portada: '#e5b77e' } }), /portadaTexto/);
  assert.throws(() => validar({ colores: { portadaAcento: '#2a4a9b' } }), /portadaAcento.*3:1/);
  assert.throws(() => validar({ colores: { fondo: '#101010', texto: '#ffffff' } }), /fondo debe ser claro/);
});

test('el botón a medio cargar se sigue leyendo entero', () => {
  for (const colores of [
    { accion: '#e5b77e', accionTexto: '#19342d' },
    { accion: '#14566f', accionTexto: '#ffffff' },
    {},
  ]) {
    const t = validar({ colores });
    const resto = variablesCss(t)['--avance-resto'];
    assert.ok(contraste(t.colores.accionTexto, resto) >= contraste(t.colores.accionTexto, t.colores.accion), resto);
  }
});

test('las variables de serie de estilo.css son las del módulo y un tema no inventa otras', () => {
  const raiz = leer('src/estilo.css').match(/:root \{([^}]*)\}/)[1];
  const serie = Object.fromEntries([...raiz.matchAll(/(--[a-z-]+): ([^;]+?)\s*(?:;|$)/g)].map((m) => [m[1], m[2]]));
  const variables = variablesCss(validar({ portada: 'titular' }));
  for (const nombre of Object.keys(variables)) assert.ok(nombre in serie, `${nombre} falta en estilo.css`);
  const deSerie = variablesCss(validar({}));
  for (const nombre of [
    '--anil',
    '--sobre-principal',
    '--cal',
    '--tinta',
    '--tenue',
    '--control',
    '--cal-rgb',
    '--tinta-rgb',
    '--portada',
    '--portada-texto',
    '--portada-suave',
    '--portada-acento',
    '--accion',
    '--accion-texto',
    '--radio',
    '--radio-boton',
    '--letra-titulo',
    '--peso-titulo',
  ])
    assert.equal(deSerie[nombre], serie[nombre], nombre);
});

test('el tema entra en el HTML sin que ningún texto pueda cerrar sus etiquetas', () => {
  const nombre = 'Pueblo </script><script>alert(1)</script>';
  const tema = { ...validarTema({ ...completo, titulo: {}, bienvenida: '</style></head>$& <b>' }, nombre), nombre };
  const html = ponerTema(leer('index.html'), tema);
  assert.equal(html.match(/<\/script>/g).length, 2);
  assert.equal(html.match(/<\/head>/g).length, 1);
  assert.match(html, /<meta name="theme-color" content="#16302a" \/>/);
  const json = html.match(/<script type="application\/json" id="tema">(.*)<\/script>/)[1];
  assert.deepEqual(JSON.parse(json), tema);
  assert.ok(html.indexOf('id="tema-css"') < html.indexOf('</head>'));
});

test('cada letra incluida tiene su licencia y su crédito en la web', () => {
  const creditos = leer('src/ui/Creditos.tsx');
  for (const archivo of readdirSync(new URL('../../src/ui/', import.meta.url)).filter((a) => a.endsWith('.woff2'))) {
    const nombre = archivo.replace('.woff2', '.txt');
    assert.match(leer(`public/licencias/${nombre}`), /SIL OPEN FONT LICENSE/);
    assert.ok(creditos.includes(`./licencias/${nombre}`), `Falta el crédito de ${archivo}`);
  }
});
