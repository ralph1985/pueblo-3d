/**
 * El aspecto propio de cada municipio: valida `tema` de config.json y lo convierte en variables CSS.
 * Sin `tema` no se genera nada y mandan los valores de serie de `estilo.css`.
 * Lo usan el build (vite.config.ts), `validate:models` y el visor.
 */

/** Los colores de serie. `estilo.css` repite estos valores y una prueba vigila que no se separen. */
export const COLORES_SERIE = {
  principal: '#1f429b',
  sobrePrincipal: '#fbfcfe',
  fondo: '#fbfcfe',
  texto: '#14264f',
  textoSuave: '#56648a',
  control: '#e4eaf6',
  portada: '#1f429b',
  portadaTexto: '#fbfcfe',
  portadaTextoSuave: '#cfdaf3',
  portadaAcento: '#fbfcfe',
  accion: '#fbfcfe',
  accionTexto: '#1f429b',
};
export type Colores = typeof COLORES_SERIE;

/** Pilas de letra. Georgia no existe en Android, que cae en Noto Serif. */
const LETRAS = {
  'alegreya-sc': { pila: "'Alegreya SC', Georgia, serif", peso: 800 },
  georgia: { pila: "Georgia, 'Noto Serif', serif", peso: 400 },
  'source-serif': { pila: "'Source Serif 4', Georgia, 'Noto Serif', serif", peso: 700 },
};
/** Radio de los paneles y de los botones con texto. */
const ESQUINAS = { rectas: ['4px', '4px'], suaves: ['6px', '6px'], pastilla: ['12px', '999px'] };
const PORTADAS = ['placa', 'titular'] as const;

export type Tema = {
  colores: Colores;
  titulo: { letra: keyof typeof LETRAS; peso: number; partir?: string };
  esquinas: keyof typeof ESQUINAS;
  portada: (typeof PORTADAS)[number];
  escudo?: string;
  bienvenida?: string;
  web?: { nombre: string; url: string };
};

const fallar = (mensaje: string): never => {
  throw new Error(`config.json "tema": ${mensaje}`);
};

function objeto(v: unknown, donde: string, claves: string[]): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) fallar(`${donde} debe ser un objeto`);
  for (const clave of Object.keys(v as object))
    if (!claves.includes(clave)) fallar(`clave desconocida en ${donde}: ${clave}`);
  return v as Record<string, unknown>;
}
function texto(v: unknown, donde: string, maximo: number): string {
  if (typeof v !== 'string' || !v.trim() || v !== v.trim() || v.length > maximo) {
    fallar(`${donde} debe ser un texto de 1 a ${maximo} caracteres, sin espacios en los extremos`);
  }
  return v as string;
}
function deLista<T extends string>(v: unknown, lista: readonly T[], donde: string): T {
  if (!lista.includes(v as T)) fallar(`${donde} debe ser ${lista.join(', ')}`);
  return v as T;
}

const canales = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const luminancia = (hex: string) => {
  const [r, g, b] = canales(hex)
    .map((c) => c / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Contraste WCAG 2.x entre dos colores #rrggbb. */
export function contraste(a: string, b: string) {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}
/** `parte` de `a` y el resto de `b`. */
function mezclar(a: string, b: string, parte: number) {
  const otros = canales(b);
  return `#${canales(a)
    .map((c, i) =>
      Math.round(c * parte + otros[i] * (1 - parte))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** Cada texto con su fondo. El título grande y los iconos admiten 3:1. */
const PAREJAS: [keyof Colores, keyof Colores, number][] = [
  ['texto', 'fondo', 4.5],
  ['textoSuave', 'fondo', 4.5],
  ['texto', 'control', 4.5],
  ['principal', 'fondo', 4.5],
  ['sobrePrincipal', 'principal', 4.5],
  ['principal', 'control', 3],
  ['portadaTexto', 'portada', 4.5],
  ['portadaTextoSuave', 'portada', 4.5],
  ['portadaAcento', 'portada', 3],
  ['accionTexto', 'accion', 4.5],
];
/** El plano y los colores de estado son fijos y están pensados para paneles claros. */
const LUMINANCIA_FONDO = 0.75;

/** Devuelve el tema completo, con lo que falte tomado del de serie, o explica qué está mal. */
export function validarTema(v: unknown, nombre: string): Tema {
  const t = objeto(v, 'tema', ['colores', 'titulo', 'esquinas', 'portada', 'escudo', 'bienvenida', 'web']);
  const colores = { ...COLORES_SERIE };
  if (t.colores !== undefined) {
    for (const [clave, color] of Object.entries(objeto(t.colores, 'colores', Object.keys(COLORES_SERIE)))) {
      if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) fallar(`colores.${clave} debe ser #rrggbb`);
      colores[clave as keyof Colores] = (color as string).toLowerCase();
    }
  }
  if (luminancia(colores.fondo) < LUMINANCIA_FONDO) fallar('colores.fondo debe ser claro');
  for (const [delante, detras, minimo] of PAREJAS) {
    const r = contraste(colores[delante], colores[detras]);
    if (r < minimo)
      fallar(
        `poco contraste entre ${delante} (${colores[delante]}) y ${detras} (${colores[detras]}): ${r.toFixed(2)}:1, mínimo ${minimo}:1`,
      );
  }

  const titulo: Tema['titulo'] = { letra: 'alegreya-sc', peso: LETRAS['alegreya-sc'].peso };
  if (t.titulo !== undefined) {
    const o = objeto(t.titulo, 'titulo', ['letra', 'peso', 'partir']);
    if (o.letra !== undefined) {
      titulo.letra = deLista(o.letra, Object.keys(LETRAS) as (keyof typeof LETRAS)[], 'titulo.letra');
      titulo.peso = LETRAS[titulo.letra].peso;
    }
    if (o.peso !== undefined) {
      if (!Number.isInteger(o.peso) || (o.peso as number) < 400 || (o.peso as number) > 900)
        fallar('titulo.peso debe ser un entero de 400 a 900');
      titulo.peso = o.peso as number;
    }
    if (o.partir !== undefined) {
      titulo.partir = texto(o.partir, 'titulo.partir', 40);
      if (!nombre.endsWith(` ${titulo.partir}`))
        fallar(`titulo.partir debe ser el final del nombre «${nombre}», desde el principio de una palabra`);
    }
  }

  const tema: Tema = {
    colores,
    titulo,
    esquinas:
      t.esquinas === undefined
        ? 'rectas'
        : deLista(t.esquinas, Object.keys(ESQUINAS) as (keyof typeof ESQUINAS)[], 'esquinas'),
    portada: t.portada === undefined ? 'placa' : deLista(t.portada, PORTADAS, 'portada'),
  };
  if (t.escudo !== undefined) {
    const escudo = texto(t.escudo, 'escudo', 120);
    // Solo nombres sencillos dentro de public/: ni «..», ni rutas absolutas, ni direcciones.
    if (!/^([a-z0-9_-][a-z0-9._-]*\/)*[a-z0-9_-][a-z0-9._-]*\.(png|svg|webp|jpg)$/i.test(escudo))
      fallar('escudo debe ser una imagen de public/ (png, svg, webp o jpg)');
    tema.escudo = escudo;
  }
  if (t.bienvenida !== undefined) tema.bienvenida = texto(t.bienvenida, 'bienvenida', 140);
  if (t.web !== undefined) {
    const o = objeto(t.web, 'web', ['nombre', 'url']);
    const url = texto(o.url, 'web.url', 300);
    if (!/^https:\/\/[^\s]+$/.test(url) || !URL.canParse(url)) fallar('web.url debe ser una dirección https');
    tema.web = { nombre: texto(o.nombre, 'web.nombre', 60), url };
  }
  return tema;
}

/** Todas las variables que cambia un tema; los nombres son los de `estilo.css`. */
export function variablesCss({ colores: c, titulo, esquinas, portada }: Tema): Record<string, string> {
  const [radio, radioBoton] = ESQUINAS[esquinas];
  // Lo que falta por cargar se aleja del color del texto, así el botón se sigue leyendo entero.
  const resto = mezclar(c.accion, luminancia(c.accionTexto) < luminancia(c.accion) ? '#ffffff' : '#000000', 0.65);
  const tinte = (parte: number) => mezclar(c.principal, '#ffffff', parte);
  return {
    '--anil': c.principal,
    '--sobre-principal': c.sobrePrincipal,
    '--cal': c.fondo,
    '--tinta': c.texto,
    '--tenue': c.textoSuave,
    '--control': c.control,
    '--cal-rgb': canales(c.fondo).join(', '),
    '--tinta-rgb': canales(c.texto).join(', '),
    '--apagado': c.textoSuave,
    '--camara': c.texto,
    '--portada': c.portada,
    '--portada-texto': c.portadaTexto,
    '--portada-suave': c.portadaTextoSuave,
    '--portada-acento': c.portadaAcento,
    '--accion': c.accion,
    '--accion-texto': c.accionTexto,
    '--avance-resto': resto,
    '--avance-texto': c.accionTexto,
    '--radio': radio,
    '--radio-boton': radioBoton,
    '--letra-titulo': LETRAS[titulo.letra].pila,
    '--peso-titulo': String(titulo.peso),
    // La portada titular no usa azulejo: ni en ella ni en los rótulos y botones.
    ...(portada === 'titular' ? { '--azulejo': '0 1px 6px rgba(0, 0, 0, 0.3)' } : {}),
    '--plano-fondo': tinte(0.11),
    '--plano-casa': tinte(0.72),
    '--plano-nave': tinte(0.42),
    '--plano-camino': tinte(0.24),
    '--plano-plaza': tinte(0.03),
    '--plano-deporte': tinte(0.22),
    '--plano-aparcamiento': tinte(0.19),
    '--plano-cementerio': tinte(0.3),
    '--plano-otros': tinte(0.36),
  };
}

/** Lo que el visor necesita además de los colores. `nombre` es el del municipio. */
export type TemaPagina = Tema & { nombre: string };

/**
 * Las etiquetas que van en el `<head>`, para que el primer pintado ya tenga el tema. Los valores del CSS salen
 * de colores ya validados y de tablas fijas; en el JSON, sin `<`, nada puede cerrar la etiqueta.
 */
export function etiquetasTema(tema: TemaPagina) {
  const css = Object.entries(variablesCss(tema))
    .map(([k, v]) => `${k}: ${v};`)
    .join(' ');
  return {
    color: tema.portada === 'titular' ? tema.colores.portada : tema.colores.principal,
    // Dos veces `:root` para ganar a la hoja de serie, se cargue antes o después.
    etiquetas:
      `<style id="tema-css">:root:root { ${css} }</style>\n` +
      `<script type="application/json" id="tema">${JSON.stringify(tema).replace(/</g, '\\u003c')}</script>\n`,
  };
}

/** Mete el tema en el HTML. */
export function ponerTema(html: string, tema: TemaPagina) {
  const { color, etiquetas } = etiquetasTema(tema);
  return html
    .replace(/(<meta name="theme-color" content=")#[0-9a-f]{6}(")/i, (_, a, b) => `${a}${color}${b}`)
    .replace('</head>', () => `${etiquetas}</head>`);
}
