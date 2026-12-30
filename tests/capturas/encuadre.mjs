// Cámara derivada de la caja de un inmueble: solo geometría, sin navegador ni datos de ningún municipio.
// Ejes del visor: x al este, y arriba, z al sur; `yaw` 0 mira al norte y `pitch` positivo, arriba.

/** Los del visor: campo de visión vertical en escritorio y altura de los ojos. */
export const FOV = 68, OJOS = 1.65;
const RAD = Math.PI / 180;
const ELEVACIONES = [18, 30, 45, 62], RUMBOS = 16;
/** Parte de la pantalla, desde el centro, que puede ocupar la caja. */
const MARGEN = 0.86;

const redondear = (v) => Math.round(v * 100) / 100 || 0;
const restar = (a, b) => a.map((v, i) => v - b[i]);
const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function dentroDe(x, z, p) {
  let dentro = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if ((p[i + 1] > z) !== (p[j + 1] > z) && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) dentro = !dentro;
  }
  return dentro;
}

export function unirCajas(...cajas) {
  const c = cajas.filter(Boolean);
  return c.length ? {
    min: [0, 1, 2].map((i) => Math.min(...c.map((q) => q.min[i]))),
    max: [0, 1, 2].map((i) => Math.max(...c.map((q) => q.max[i]))),
  } : null;
}

/** Caja de una parte según sus datos: huella, cota y plantas, con margen para la cubierta. */
export function cajaDeParte(e) {
  const xs = e.p.filter((_, i) => i % 2 === 0), zs = e.p.filter((_, i) => i % 2 === 1);
  return {
    min: [Math.min(...xs), e.h0, Math.min(...zs)],
    max: [Math.max(...xs), e.h1 + (e.plantas ?? 2) * 3 + 1.5, Math.max(...zs)],
  };
}

/** Ejes de una cámara situada hacia `rumbo` y a `elevacion` grados del centro que mira. */
function ejes(rumbo, elevacion) {
  const a = rumbo * RAD, e = elevacion * RAD;
  return {
    hacia: [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)],
    derecha: [Math.cos(a), 0, -Math.sin(a)],
    arriba: [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)],
  };
}

/** Distancia mínima al centro con la que las ocho esquinas caben en pantalla. */
function distancia({ hacia, derecha, arriba }, esquinas, centro, aspecto) {
  const v = Math.tan((FOV / 2) * RAD) * MARGEN, h = v * aspecto;
  let d = 4;
  for (const q of esquinas) {
    const r = restar(q, centro);
    d = Math.max(d, punto(r, hacia) + Math.max(Math.abs(punto(r, derecha)) / h, Math.abs(punto(r, arriba)) / v));
  }
  return d;
}

/**
 * Puntos repartidos por la caja, algo hacia dentro, para saber cuánto se ve desde un sitio.
 * Los de abajo pesan lo mismo: una fachada tapada por la casa de enfrente puntúa peor.
 */
function muestras({ min, max }) {
  const en = (i, f) => min[i] + (max[i] - min[i]) * f;
  const t = [0.1, 0.5, 0.9];
  return t.flatMap((x) => t.flatMap((y) => t.map((z) => [en(0, x), en(1, y), en(2, z)])));
}

function tapado(camara, q, obstaculos) {
  const d = restar(q, camara), pasos = Math.ceil(Math.hypot(...d) / 0.7);
  for (let k = 1; k < pasos; k++) {
    const t = k / pasos, x = camara[0] + d[0] * t, y = camara[1] + d[1] * t, z = camara[2] + d[2] * t;
    for (const o of obstaculos) {
      if (y < o.alto && x >= o.caja[0] && x <= o.caja[1] && z >= o.caja[2] && z <= o.caja[3] && dentroDe(x, z, o.p)) return true;
    }
  }
  return false;
}

/** Huellas extruidas y árboles. Las `propias` no cuentan como estorbo, pero tampoco admiten la cámara encima. */
export function obstaculosDe(datos, propias) {
  const obstaculo = (p, alto, propio = false) => {
    const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2 === 1);
    return { p, alto, propio, caja: [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)] };
  };
  return [
    ...datos.edificios.map((e) => obstaculo(e.p, e.h1 + (e.plantas ?? 2) * 3, propias.has(e.id))),
    ...(datos.arboles ?? []).map(([x, z, r = 1.5]) => obstaculo([x - r, z - r, x - r, z + r, x + r, z + r, x + r, z - r], null)),
  ];
}

/**
 * Elige la vista más despejada de la caja, a igualdad la más baja. Devuelve `pos` como `?pos=` del visor
 * (x, z y metros sobre la altura de los ojos), `yaw` y `pitch` en grados, y la parte que se ve.
 * Con `rumbo` o `elevacion` se fija ese ángulo.
 */
export function encuadrar(caja, { suelo, obstaculos = [], aspecto = 1.5, rumbo, elevacion } = {}) {
  const centro = [0, 1, 2].map((i) => (caja.min[i] + caja.max[i]) / 2);
  const esquinas = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [0, 1, 2].map((i) => (n >> i & 1 ? caja.max : caja.min)[i]));
  const puntos = muestras(caja);
  const rumbos = rumbo === undefined ? Array.from({ length: RUMBOS }, (_, i) => i * 360 / RUMBOS) : [rumbo];
  let mejor;
  for (const el of elevacion === undefined ? ELEVACIONES : [elevacion]) {
    for (const az of rumbos) {
      const base = ejes(az, el), d = distancia(base, esquinas, centro, aspecto);
      const camara = centro.map((v, i) => v + base.hacia[i] * d);
      const [x, , z] = camara;
      camara[1] = Math.max(camara[1], suelo(x, z) + OJOS);
      const cerca = obstaculos.filter((o) => !o.propio && o.caja[0] <= Math.max(x, caja.max[0]) && o.caja[1] >= Math.min(x, caja.min[0])
        && o.caja[2] <= Math.max(z, caja.max[2]) && o.caja[3] >= Math.min(z, caja.min[2]))
        .map((o) => o.alto === null ? { ...o, alto: suelo(o.p[0], o.p[1]) + 6 } : o);
      // El visor aparta la cámara de las huellas, aunque vaya por encima del tejado.
      const libre = !obstaculos.some((o) => o.alto !== null && [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]]
        .some(([dx, dz]) => dentroDe(x + dx, z + dz, o.p)));
      if (!libre) continue;
      const visible = puntos.filter((q) => !tapado(camara, q, cerca)).length / puntos.length;
      const nota = visible - el * 0.002;
      if (!mejor || nota > mejor.nota + 1e-9) mejor = { nota, visible, camara, az };
    }
  }
  if (!mejor) throw new Error('No hay ningún punto libre desde el que encuadrar');
  const [x, y, z] = mejor.camara, hasta = restar(centro, mejor.camara);
  return {
    pos: [redondear(x), redondear(z), redondear(y - suelo(x, z) - OJOS)],
    yaw: redondear(mejor.az),
    pitch: redondear(Math.atan2(hasta[1], Math.hypot(hasta[0], hasta[2])) / RAD),
    visible: redondear(mejor.visible),
  };
}
