// Variaciones de una escena para observar qué hace hoy un modelo cuando cambia lo que da por fijo.
export const HUELLA_DESPLAZADA_M = 2;
export const ORIGEN_DESPLAZADO_GRADOS = 1e-4; // unos 11 m en latitud y 8 m en longitud

export const sinEdificio = (datos, id) => ({ ...datos, edificios: datos.edificios.filter((e) => e.id !== id) });

const mover = (p, dx) => p.map((v, i) => (i % 2 ? v : v + dx));
export const conHuellaCambiada = (datos, id) => ({
  ...datos,
  edificios: datos.edificios.map((e) =>
    e.id !== id
      ? e
      : {
          ...e,
          p: mover(e.p, HUELLA_DESPLAZADA_M),
          huecos: e.huecos?.map((h) => mover(h, HUELLA_DESPLAZADA_M)),
        },
  ),
});

/**
 * La misma escena regenerada con otro origen: mismos lugares, otras coordenadas.
 * La altitud no cambia, así que las cotas se conservan.
 */
export function conOrigenDesplazado(datos, transformarEscena) {
  const origen = {
    ...datos.origen,
    lat: datos.origen.lat + ORIGEN_DESPLAZADO_GRADOS,
    lon: datos.origen.lon + ORIGEN_DESPLAZADO_GRADOS,
  };
  const t = transformarEscena(datos.origen, origen);
  const punto = (x, z) => {
    const [u, , v] = t([x, 0, z]);
    return [u, v];
  };
  const planos = (p) => p.flatMap((v, i) => (i % 2 ? [] : punto(v, p[i + 1])));
  const terna = (p) => p.flatMap((v, i) => (i % 3 ? [] : t([v, p[i + 1], p[i + 2]])));
  const anillos = (e) => ({ ...e, p: planos(e.p), ...(e.huecos && { huecos: e.huecos.map(planos) }) });
  const sitio = (o) => {
    const [x, z] = punto(o.x, o.z);
    return { ...o, x, z };
  };
  const rejilla = (r) => {
    const [x0, z0] = punto(r.x0, r.z0);
    return { ...r, x0, z0 };
  };
  return {
    ...datos,
    origen,
    casco: rejilla(datos.casco),
    entorno: rejilla(datos.entorno),
    edificios: datos.edificios.map(anillos),
    zonas: datos.zonas.map(anillos),
    calles: datos.calles.map((c) => ({ ...c, p: terna(c.p) })),
    cauces: datos.cauces.map((c) => ({ ...c, p: terna(c.p) })),
    pois: datos.pois.map(sitio),
    ...(datos.inicio && { inicio: sitio(datos.inicio) }),
    ...(datos.mobiliario && { mobiliario: datos.mobiliario.map(sitio) }),
    ...(datos.arboles && { arboles: datos.arboles.map(([x, z, ...resto]) => [...punto(x, z), ...resto]) }),
    ...(datos.tapias && { tapias: datos.tapias.map(planos) }),
    ...(datos.sinContencion && { sinContencion: datos.sinContencion.map(planos) }),
    ...(datos.marquesinas && { marquesinas: datos.marquesinas.map(planos) }),
    ...(datos.partesLidar && {
      partesLidar: new Map(
        [...datos.partesLidar].map(([id, parte]) => [
          id,
          { ...parte, cubierta: parte.cubierta.map(t), muros: parte.muros.map(t) },
        ]),
      ),
    }),
  };
}
