import {
  DataTexture,
  DoubleSide,
  LinearFilter,
  type Material,
  MeshStandardMaterial,
  RedFormat,
  RepeatWrapping,
  UnsignedByteType,
} from 'three';
import { iluminar } from './iluminar';

// Aparejos con relieve, firmes y material del terreno. Adaptado de la versión 2 de Pueblo 3D,
// © noentiendox (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0).

/*
 * Los materiales se dibujan en el sombreador, sin imágenes ni geometría. Cada vértice lleva
 * `aspecto` = (u, v, tipo, L) en metros y el fragmento pinta el despiece sobre el color del vértice.
 *
 * Muros (u a lo largo, v altura, L largo): 1 sillar, 2 mampostería, 3 revoco, 4 ladrillo, 5 bloque,
 * 6 piedras encaladas. Sumando 10 / 20 se añaden esquinas de sillar al principio / al final.
 * 7: cubierta orientada por su pendiente (v crece hacia arriba), sin caballete.
 * Tejados y suelos (números de malla.ts): 101 teja (v desde la cumbrera), 102 chapa, 103 hormigón,
 * 104 asfalto, 105 camino de tierra, 106 baldosa, 107 losas irregulares, 110 regulares, 108 tablas,
 * 109 solo manchas y grano. En los suelos, u va a lo
 * largo, v a lo ancho desde el eje y L es el medio ancho.
 *
 * El relieve solo inclina la normal. `px` es lo que ocupa un píxel: juntas y relieve se apagan a lo
 * lejos antes de que parpadeen, y más allá no se calcula nada.
 */

/**
 * Ruido ya calculado: una textura de 256 × 256 valores al azar que se repite. Con las coordenadas
 * suavizadas, una sola lectura da la mancha que antes salía de cuatro números al azar por píxel.
 */
const N = 256;
const RUIDO = { value: null as DataTexture | null };
export function texturaRuido() {
  if (RUIDO.value) return RUIDO;
  const px = new Uint8Array(N * N);
  let s = 20261223;
  for (let k = 0; k < px.length; k++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    px[k] = s >>> 24;
  }
  const t = new DataTexture(px, N, N, RedFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = t.magFilter = LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  RUIDO.value = t;
  return RUIDO;
}

/** En calidad baja no se lee la textura: el ruido vale siempre lo mismo. */
const ruidoGLSL = (nombre: string, sencillo: boolean) =>
  sencillo
    ? `float ${nombre}(vec2 p) { return 0.5; }\n`
    : `uniform sampler2D uRuido;
float ${nombre}(vec2 p) { vec2 i = floor(p), f = p - i; return textureLod(uRuido, (i + f * f * (3. - 2. * f) + 0.5) / ${N}., 0.).r; }
`;

const glsl = (sencillo: boolean) => `
varying vec4 vAsp;
vec2 gRel = vec2(0.); // pendiente del relieve a lo largo de u y de v
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
${ruidoGLSL('ruido', sencillo)}// Colores en lineal
const vec3 PIEDRA = vec3(0.55, 0.42, 0.24);
const vec3 LLAGA = vec3(0.36, 0.30, 0.22);
const vec3 POLVO = vec3(0.36, 0.28, 0.19);
const vec3 JUNTA = vec3(0.53, 0.47, 0.37);
const float GRANO = ${sencillo ? '0.' : '1.'};

// Canto redondeado de una pieza de w metros: pendiente positiva al empezar y negativa al acabar.
float canto(float f, float w, float b) { return (1. - smoothstep(0., b, f * w)) - (1. - smoothstep(0., b, (1. - f) * w)); }
// Junta de g metros (medio ancho) entre piezas de w, suavizada al tamaño del píxel.
float junta(float f, float w, float g, float px) { return 1. - smoothstep(g, g + px, min(f, 1. - f) * w); }

vec3 suelos(vec3 c, float tipo, float u, float v, float L, float px) {
  // De lejos todo se queda en su color medio; el camino sigue para no perder su borde.
  if (px > 0.45 && tipo != 105.) return c;
  float cerca = GRANO * (1. - smoothstep(0.02, 0.09, px));
  vec2 p = vec2(u, v);
  if (tipo == 101. || tipo == 7.) { // teja árabe: canales que bajan desde la cumbrera, en hiladas solapadas
    float k = 1. - smoothstep(0.05, 0.15, px);
    float baja = tipo == 7. ? -v : abs(v);
    float col = floor(u / 0.23), fu = fract(u / 0.23);
    float vv = baja + h21(vec2(col, 1.)) * 0.05, fila = floor(vv / 0.36), fv = fract(vv / 0.36);
    float t = h21(vec2(col, fila)), detalle = 1. - smoothstep(0.12, 0.35, px);
    c *= mix(1., 0.8 + 0.4 * t, detalle);
    c = mix(c, c * vec3(1.05, 1.08, 0.85) + 0.02, step(0.88, t) * 0.6 * detalle); // alguna con liquen
    c *= 0.86 + 0.28 * ruido(p * 0.7);
    c *= 1. - k * (0.42 * (1. - smoothstep(0.05, 0.3, min(fu, 1. - fu))) + 0.25 * (1. - smoothstep(0.02, 0.12, fv)));
    c *= 1. + 0.12 * k; // compensa las canales: de cerca y de lejos, el mismo tono
    gRel.x = -0.75 * k * cos(fu * 3.14159);
    if (tipo == 7.) c *= 1. - 0.1 * detalle; // las cubiertas de los modelos conservan su tono
    else if (baja < 0.17) { // caballete
      gRel = vec2(0., (0.08 - baja) * 5. * k);
      c = mix(c, c * (0.9 + 0.3 * h21(vec2(floor(u / 0.4), 4.))), k);
      c *= 1. - 0.4 * k * junta(fract(u / 0.4), 0.4, 0.01, px);
    }
  } else if (tipo == 102.) { // chapa de las naves: greca
    float k = 1. - smoothstep(0.05, 0.16, px), fu = fract(u / 0.25);
    gRel.x = 0.6 * k * (smoothstep(0.1, 0.16, fu) - smoothstep(0.24, 0.3, fu) - smoothstep(0.6, 0.66, fu) + smoothstep(0.74, 0.8, fu));
    c *= 0.93 + 0.12 * ruido(vec2(u * 1.6, v * 0.25));
  } else if (tipo == 103.) { // hormigón: losas de unos 4,5 m con su junta, manchas y arena en los bordes
    float w = 4.5, losa = floor(u / w);
    c *= 0.95 + 0.1 * h21(vec2(losa, 2.));
    float n = ruido(p * 0.45), m = ruido(p * 2.3 + 7.);
    c *= 0.87 + 0.16 * n + 0.1 * m;
    c *= 1. + cerca * (h21(mod(floor(p * 90.), 289.)) - 0.5) * 0.09;
    float j = junta(fract(u / w), w, 0.012, px);
    if (L > 3.) j = max(j, 0.8 * (1. - smoothstep(0.008, 0.008 + px, abs(v)))); // junta central en las anchas
    c *= 1. - 0.34 * j * (1. - smoothstep(0.03, 0.2, px));
    c = mix(c, POLVO * (0.85 + 0.3 * m), 0.5 * smoothstep(L - 0.75, L, abs(v) + (m - 0.5) * 0.7));
  } else if (tipo == 104.) { // asfalto: árido y rodadas
    float m = ruido(p * 3.);
    c *= 0.86 + 0.2 * ruido(p * 0.5) + 0.08 * m;
    c *= 1. + cerca * (h21(mod(floor(p * 70.), 289.)) - 0.5) * 0.2;
    float roda = (abs(v) - L * 0.5) * 2.2;
    c *= 1. + 0.07 * exp(-roda * roda);
    c = mix(c, POLVO, 0.45 * smoothstep(L - 0.4, L, abs(v) + (m - 0.5) * 0.4));
  } else if (tipo == 105.) { // camino: rodadas claras, algo de hierba en medio y borde comido
    float m = ruido(p * 1.7), n = ruido(p * 5.);
    c *= 0.82 + 0.2 * m + 0.14 * n;
    c *= 1. + cerca * (h21(mod(floor(p * 40.), 289.)) - 0.5) * 0.18;
    float roda = (abs(v) - 0.72) * 3.;
    c *= 1. + 0.12 * exp(-roda * roda);
    if (L > 1.2) c = mix(c, vec3(0.2, 0.22, 0.08) * (0.7 + 0.6 * n), 0.55 * (1. - smoothstep(0.1, 0.35, abs(v) + (m - 0.4) * 0.5)));
    // el borde se funde con la tierra de al lado, sin descartar píxeles
    c = mix(c, POLVO * (0.9 + 0.3 * n), 0.8 * smoothstep(0.72, 0.95, abs(v) / L + (m - 0.5) * 0.35));
  } else if (tipo == 106.) { // baldosa de acera de 20 cm
    vec2 q = p / 0.2, f = fract(q);
    float fino = 1. - smoothstep(0.02, 0.09, px);
    c *= 0.93 + 0.14 * h21(floor(q)) * fino + 0.07 * (1. - fino);
    c *= 0.9 + 0.18 * ruido(p * 1.3);
    c *= 1. - 0.32 * fino * max(junta(f.x, 0.2, 0.004, px), junta(f.y, 0.2, 0.004, px));
  } else if (tipo == 108.) { // tablas de 14 cm, a testa cada 2,4 m y sin casar
    float w = 0.14, col = floor(v / w), uu = u / 2.4 + h21(vec2(col, 3.)), t = h21(vec2(col, floor(uu)));
    c *= mix(1., 0.8 + 0.4 * t, 1. - smoothstep(0.08, 0.25, px));
    c *= 1. + cerca * (ruido(vec2(u * 2.5 + t * 40., v * 60.)) - 0.5) * 0.28; // la veta
    float j = max(junta(fract(v / w), w, 0.003, px), junta(fract(uu), 2.4, 0.002, px));
    c *= 1. - 0.5 * j * (1. - smoothstep(0.02, 0.09, px));
  } else if (tipo == 109.) { // solo manchas y grano: el despiece, si lo hay, va en la geometría
    c *= 0.9 + 0.2 * ruido(p * 1.3);
    c *= 1. + cerca * (h21(mod(floor(p * 60.), 289.)) - 0.5) * 0.1;
  } else if (tipo == 110.) { // losas regulares de 60 × 40 cm, a rompejuntas
    float fila = floor(u / 0.4), vv = v / 0.6 + 0.5 * mod(fila, 2.), t = h21(vec2(fila, floor(vv)) + 40.);
    float fino = 1. - smoothstep(0.05, 0.16, px);
    c *= 0.92 + 0.16 * ruido(p * 1.3) + 0.16 * (t - 0.5) * fino;
    c *= 1. + cerca * (h21(mod(floor(p * 60.), 289.)) - 0.5) * 0.1;
    c *= 1. - 0.32 * fino * max(junta(fract(u / 0.4), 0.4, 0.005, px), junta(fract(vv), 0.6, 0.005, px));
  } else if (tipo == 107.) { // losas de piedra irregulares, de dos a cinco palmos, con la junta clara
    float k = GRANO * (1. - smoothstep(0.05, 0.16, px));
    vec3 lejos = mix(c * 0.93, JUNTA, 0.2);
    if (k > 0.) {
      vec2 q = p / 0.44, n = floor(q), f = q - n, id = n;
      float d1 = 9., d2 = 9.;
      vec2 hacia = sign(f - 0.5); // solo las cuatro celdas del cuarto en que cae el punto, no las nueve
      for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) {
        vec2 g = vec2(float(i), float(j)) * hacia, o = g + 0.12 + 0.76 * vec2(h21(n + g), h21(n + g + 57.)) - f;
        float d = length(o);
        if (d < d1) { d2 = d1; d1 = d; id = n + g; } else if (d < d2) d2 = d;
      }
      float t = h21(id + 11.), m = ruido(p * 12.), borde = (d2 - d1) * 0.22 + (m - 0.5) * 0.012; // metros a la junta
      vec3 s = c * (0.74 + 0.4 * t) * (0.9 + 0.2 * m);
      s = mix(s, vec3(0.36, 0.29, 0.2) * (0.8 + 0.4 * t), step(0.86, h21(id + 23.)) * 0.75); // alguna más tostada
      c = mix(lejos, mix(JUNTA * (0.9 + 0.2 * m), s, smoothstep(0.012, 0.02 + px, borde)), k);
    } else c = lejos;
    c *= 0.9 + 0.2 * ruido(p * 0.6);
  }
  return c;
}

// Color medio de cada muro, al que se funde de lejos.
vec3 medio(vec3 c, float tipo) {
  if (tipo == 1.) return c * vec3(0.983, 0.951, 0.909);
  if (tipo == 2.) return c * vec3(0.929, 0.941, 0.968);
  if (tipo == 4.) return mix(c * 0.97, vec3(0.55, 0.5, 0.45), 0.13);
  if (tipo == 6.) return mix(c * 0.985, vec3(0.12), 0.06);
  return c * 0.98;
}

vec3 aparejo(vec3 c, vec4 a) {
  float tipo = floor(a.z + 0.5), u = a.x, v = a.y, L = a.w;
  float px = max(length(vec2(dFdx(u), dFdy(u))), length(vec2(dFdx(v), dFdy(v))));
  if (tipo > 100. || tipo == 7.) return suelos(c, tipo, u, v, L, px);
  float k = 1. - smoothstep(0.02, 0.1, px); // juntas y relieve
  float esq = floor(tipo / 10.); tipo -= esq * 10.;
  if (esq > 0.5) {
    float fila = floor(v / 0.34), fv = fract(v / 0.34);
    float w = mod(fila, 2.) < 1. ? 0.5 : 0.28;
    bool ini = mod(esq, 2.) > 0.5, fin = esq > 1.5;
    float d = min(ini ? u : 1e3, fin ? L - u : 1e3);
    if (d < w) {
      vec3 s = PIEDRA * (0.86 + 0.22 * h21(vec2(fila, step(L * 0.5, u)))) * (0.92 + 0.16 * ruido(vec2(u, v) * 9.));
      s *= 1. - 0.3 * (1. - smoothstep(0.04, 0.2, px)) * max(junta(fv, 0.34, 0.008, px), 1. - smoothstep(0.01, 0.01 + px, w - d));
      gRel.y = 0.5 * k * canto(fv, 0.34, 0.03);
      return s;
    }
  }
  float lejos = smoothstep(0.18, 0.3, px);
  if (lejos >= 1.) return medio(c, tipo);
  vec3 c0 = c;
  vec2 p = vec2(u, v);
  if (tipo == 1.) { // sillar
    float fila = floor(v / 0.31), t0 = h21(vec2(fila, 3.)), w = 0.42 + 0.4 * t0, uu = u + t0 * 2.;
    float col = floor(uu / w), t = h21(vec2(fila, col)), fu = fract(uu / w), fv = fract(v / 0.31);
    c *= 0.84 + 0.26 * t;
    c = mix(c, c * vec3(1.04, 0.95, 0.82), 0.7 * h21(vec2(col, fila + 17.))); // unas más tostadas que otras
    c *= 0.88 + 0.14 * ruido(p * 5.) + (k > 0. ? 0.1 * k * ruido(p * 19. + 3.) : 0.) + 0.05 * (1. - k);
    c *= 1. - 0.34 * max(junta(fu, w, 0.006, px), junta(fv, 0.31, 0.006, px)) * (1. - smoothstep(0.04, 0.2, px));
    if (k > 0.) gRel = 0.55 * k * vec2(canto(fu, w, 0.028), canto(fv, 0.31, 0.028)) + k * 0.22 * (vec2(ruido(p * 11.), ruido(p * 11. + 31.)) - 0.5); // picado de la piedra
  } else if (tipo == 2.) { // mampostería: hiladas torcidas de piedras de todos los tamaños
    vec2 q = p + (vec2(ruido(p * 4.2), ruido(p * 4.2 + 19.)) - 0.5) * vec2(0.12, 0.075);
    float fila = floor(q.y / 0.21), t0 = h21(vec2(fila, 7.)), w = 0.2 + 0.26 * t0, uu = q.x + t0 * 3.;
    float col = floor(uu / w), t = h21(vec2(fila, col)), fu = fract(uu / w), fv = fract(q.y / 0.21);
    c *= 0.74 + 0.44 * t;
    c = mix(c, c * vec3(0.92, 0.95, 1.02), 0.8 * h21(vec2(col, fila + 5.))); // alguna gris entre las doradas
    c *= 0.93 + (k > 0. ? 0.14 * k * ruido(p * 13.) : 0.) + 0.07 * (1. - k);
    float j = max(junta(fu, w, 0.013, px + 0.008), junta(fv, 0.21, 0.013, px + 0.008));
    c = mix(c, LLAGA * (0.9 + 0.2 * t0), 0.62 * j * (1. - smoothstep(0.03, 0.16, px)));
    gRel = 0.6 * k * vec2(canto(fu, w, 0.04), canto(fv, 0.21, 0.04));
  } else if (tipo == 3.) { // revoco: manchas grandes, chorretones y el grano de la llana
    float n = ruido(p * 0.8) * 0.6 + ruido(p * 3.3) * 0.4;
    c *= 0.9 + 0.11 * n + 0.05 * ruido(vec2(u * 2.6, v * 0.22)); // sin relieve: es lo que más pantalla ocupa
  } else if (tipo == 4.) { // ladrillo
    float cerca = 1. - smoothstep(0.012, 0.05, px);
    float fila = floor(v / 0.075), uu = u + mod(fila, 2.) * 0.13, fu = fract(uu / 0.26), fv = fract(v / 0.075);
    c *= mix(0.97, 0.84 + 0.28 * h21(vec2(fila, floor(uu / 0.26))), cerca);
    c *= 0.94 + 0.12 * ruido(p * 1.2);
    c = mix(c, vec3(0.55, 0.5, 0.45), mix(0.13, 0.7 * max(junta(fu, 0.26, 0.005, px), junta(fv, 0.075, 0.005, px)), cerca));
    gRel = 0.4 * cerca * vec2(canto(fu, 0.26, 0.012), canto(fv, 0.075, 0.012));
  } else if (tipo == 6.) { // piedras grandes encaladas con las juntas pintadas de gris oscuro, torcidas
    float fila = floor(v / 0.46), t0 = h21(vec2(fila, 11.)), w = 0.6 + 0.35 * t0;
    float uu = u + t0 * 2. + (fract(v / 0.46) - 0.5) * (h21(vec2(fila, 5.)) - 0.5) * 0.5;
    float col = floor(uu / w), t = h21(vec2(fila, col));
    c *= 0.95 + 0.07 * t;
    float fu = fract(uu / w), fv = fract(v / 0.46 + (fract(u * 0.9) - 0.5) * (t - 0.5) * 0.12);
    c = mix(c, vec3(0.12), max(junta(fu, w, 0.016, px), junta(fv, 0.46, 0.012, px)));
  } else if (tipo == 5.) { // bloque
    float fila = floor(v / 0.2), uu = u + mod(fila, 2.) * 0.2, fu = fract(uu / 0.4), fv = fract(v / 0.2);
    c *= 0.93 + 0.1 * h21(vec2(fila, floor(uu / 0.4))) * k + 0.05 * (1. - k);
    c *= 1. - 0.2 * k * max(junta(fu, 0.4, 0.005, px), junta(fv, 0.2, 0.005, px));
    gRel = 0.3 * k * vec2(canto(fu, 0.4, 0.015), canto(fv, 0.2, 0.015));
  }
  return mix(c, medio(c0, tipo), lejos);
}
`;

/** Inclina la normal según el relieve: T a lo largo de u, B hacia arriba por la pared o el faldón. */
const RELIEVE = `
if (gRel.x != 0. || gRel.y != 0.) {
  vec3 arriba = normalize(viewMatrix[1].xyz);
  vec3 T = cross(arriba, normal);
  float lt = length(T);
  if (lt > 0.05) {
    T /= lt;
    vec3 B = cross(normal, T);
    // el sentido de T, el mismo en que crece u
    T *= sign(dot(T, dFdx(vViewPosition)) * dFdx(vAsp.x) + dot(T, dFdy(vViewPosition)) * dFdy(vAsp.x)) * -1.;
    normal = normalize(normal - T * gRel.x - B * gRel.y * (vAsp.z > 100. ? -1. : 1.));
  }
}
`;

/** Encadena un retoque del sombreador con lo que ya tenga el material. */
export function encadenar<M extends Material>(m: M, clave: string, retoque: M['onBeforeCompile']): M {
  const antes = m.onBeforeCompile.bind(m),
    previa = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    antes(s, r);
    retoque(s, r);
  };
  m.customProgramCacheKey = () => previa + clave;
  return m;
}

/** Añade el aparejo a un material estándar con colores por vértice. `sencillo`: sin relieve ni ruido. */
export function conAparejo<M extends Material>(m: M, sencillo = false): M {
  return encadenar(m, sencillo ? '+aparejo-sencillo' : '+aparejo', (s) => {
    if (!sencillo) s.uniforms.uRuido = texturaRuido();
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aspecto;\nvarying vec4 vAsp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAsp = aspecto;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\n' + glsl(sencillo))
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nif (vAsp.z > 0.5) diffuseColor.rgb = aparejo(diffuseColor.rgb, vAsp);',
      );
    if (!sencillo)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n' + RELIEVE,
      );
  });
}

export function materialMuros(sencillo = false) {
  const m = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.95,
    metalness: 0,
    side: DoubleSide,
  });
  m.onBeforeCompile = iluminar;
  return conAparejo(m, sencillo);
}

/**
 * Terreno del casco: manchas y grano sobre el color de cada cara. Matas de hierba solo donde el
 * color es verde y piedrecillas solo en lo pardo. Va por la posición en el mundo.
 */
export function conTerreno<M extends Material>(m: M, sencillo = false): M {
  if (sencillo) return m;
  return encadenar(m, '+terreno', (s) => {
    s.uniforms.uRuido = texturaRuido();
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
float hT(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
${ruidoGLSL('rT', false)}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  float lejosT = length(vViewPosition);
  if (lejosT < 160.) {
    vec2 q = (-vViewPosition * mat3(viewMatrix) + cameraPosition).xz;
    vec3 c0 = diffuseColor.rgb;
    float a = rT(q * 0.33), b = rT(q * 1.7 + 5.);
    vec3 c1 = c0 * (0.79 + 0.22 * a + 0.2 * b);
    if (lejosT < 45.) {
      float verde = smoothstep(0., 0.05, c0.g - c0.r), pardo = smoothstep(0.14, 0.22, c0.r - c0.b) * (1. - verde);
      float n = rT(q * mix(vec2(9.), vec2(16., 7.), verde)), g = hT(mod(floor(q * 34.), 289.));
      float cT = 1. - smoothstep(18., 45., lejosT);
      c1 *= 1. + cT * ((n - 0.5) * mix(0.2, 0.55, verde) + (g - 0.5) * 0.12);
      if (pardo > 0.) c1 = mix(c1, vec3(0.42, 0.36, 0.28), cT * pardo * 0.5 * smoothstep(0.8, 0.88, rT(q * 15. + 40.))); // piedrecillas
    }
    diffuseColor.rgb = mix(c1, c0, smoothstep(100., 160., lejosT));
  }
}`,
      );
  });
}
