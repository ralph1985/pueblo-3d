/** Nota de corrección tomada paseando. `vista` abre el visor en el mismo sitio y mirando a lo mismo. */
export type Nota = {
  n: number;
  texto: string;
  fecha: string;
  lugar: string;
  edificio?: string;
  punto?: number[];
  x: number;
  z: number;
  vista: string;
};
export type Mirada = { edificio?: string; punto?: number[]; /** Lo mirado es un muro. */ tapia?: boolean };

const clave = (municipio: string) => `pueblo-notas:${municipio}`;

export function leerNotas(municipio: string, almacen: Pick<Storage, 'getItem'>): Nota[] {
  try {
    const v: unknown = JSON.parse(almacen.getItem(clave(municipio)) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** Guarda la lista. Devuelve false si el navegador no lo permite. */
export function guardarNotas(municipio: string, notas: Nota[], almacen: Pick<Storage, 'setItem'>): boolean {
  try {
    almacen.setItem(clave(municipio), JSON.stringify(notas));
    return true;
  } catch {
    return false;
  }
}

/** Dirección que reproduce la vista actual, conservando los demás parámetros. */
export function enlaceVista(
  url: string,
  v: { x: number; z: number; altura: number; yaw: number; pitch: number },
): string {
  const u = new URL(url),
    grados = (r: number) => String(Math.round((r * 180) / Math.PI));
  u.searchParams.set('go', '1');
  u.searchParams.set('pos', [v.x, v.z, ...(v.altura > 0.5 ? [v.altura] : [])].map((n) => n.toFixed(1)).join(','));
  u.searchParams.set('yaw', grados(v.yaw));
  u.searchParams.set('pitch', grados(v.pitch));
  return u.href;
}

/** Edificio que contiene el punto o, si no, el de pared más cercana a menos de `margen` metros. */
export function edificioEn(
  edificios: readonly { id: string; p: number[] }[],
  x: number,
  z: number,
  margen = 3,
): string | undefined {
  let mejor: string | undefined,
    dmin = margen;
  for (const { id, p } of edificios) {
    let dentro = false;
    for (let k = 0, l = p.length - 2; k < p.length; l = k, k += 2) {
      const ax = p[l],
        az = p[l + 1],
        bx = p[k],
        bz = p[k + 1];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) dentro = !dentro;
      const l2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
      const u = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l2));
      const d = Math.hypot(ax + (bx - ax) * u - x, az + (bz - az) * u - z);
      if (d < dmin) {
        dmin = d;
        mejor = id;
      }
    }
    if (dentro) return id;
  }
  return mejor;
}
