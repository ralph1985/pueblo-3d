// Posición y fase de la luna adaptadas de la versión 2 de Pueblo 3D, © noentiendox
// (https://github.com/noentiendox/pueblo-3d, PolyForm Noncommercial 1.0.0), con dos correcciones
// más de la órbita y la paralaje.

const RAD = Math.PI / 180;

/** Elevación y acimut (desde el norte) de un astro de ascensión recta `ra` y declinación `dec`,
 *  `d` días después de J2000. */
export function horizontales(d: number, ra: number, dec: number, lat: number, lon: number) {
  const gmst = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
  const h = (gmst * 15 + lon) * RAD - ra,
    la = lat * RAD;
  return {
    elevacion: Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(h)),
    acimut: Math.atan2(-Math.sin(h), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(h)),
  };
}

/** De longitud y latitud eclípticas a ascensión recta y declinación. */
export function ecuatoriales(d: number, l: number, b: number) {
  const e = (23.439 - 0.00000036 * d) * RAD;
  return {
    ra: Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)),
    dec: Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)),
  };
}

/** Longitud eclíptica del sol, en radianes. */
export function longitudSol(d: number) {
  const g = (357.529 + 0.98560028 * d) * RAD;
  return (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
}

/** Posición de la luna vista desde el lugar (error por debajo del grado) y fracción iluminada
 *  (0 nueva, 1 llena). */
export function posicionLuna(t: number, lat: number, lon: number) {
  const d = t / 86400000 - 10957.5;
  const L = (218.316 + 13.176396 * d) * RAD,
    M = (134.963 + 13.064993 * d) * RAD;
  const F = (93.272 + 13.22935 * d) * RAD,
    D = (297.85 + 12.190749 * d) * RAD,
    S = (357.529 + 0.98560028 * d) * RAD;
  // Centro, evección, variación y ecuación anual.
  const l =
    L +
    (6.289 * Math.sin(M) +
      1.274 * Math.sin(2 * D - M) +
      0.658 * Math.sin(2 * D) +
      0.214 * Math.sin(2 * M) -
      0.186 * Math.sin(S) -
      0.114 * Math.sin(2 * F)) *
      RAD;
  const b =
    (5.128 * Math.sin(F) + 0.281 * Math.sin(M + F) + 0.278 * Math.sin(M - F) + 0.173 * Math.sin(2 * D - F)) * RAD;
  const { ra, dec } = ecuatoriales(d, l, b);
  const p = horizontales(d, ra, dec, lat, lon);
  const dist = 385001 - 20905 * Math.cos(M) - 3699 * Math.cos(2 * D - M) - 2956 * Math.cos(2 * D);
  // Desde el suelo se ve casi un grado más baja que desde el centro de la Tierra.
  p.elevacion -= Math.asin(6378 / dist) * Math.cos(p.elevacion);
  const sep = Math.acos(Math.cos(b) * Math.cos(l - longitudSol(d)));
  return { ...p, fraccion: (1 - Math.cos(sep)) / 2 };
}
