/**
 * «No quiero que salga mi casa»: el correo de la petición y la elección de casas en el croquis. Todo sale de la
 * casa; nunca de dónde está o qué mira quien lo pide.
 */
import { coordenadas } from './campo/lote.ts';
import type { OrigenEscena } from './geografia.ts';
import { enlaceVista } from './notas.ts';

type Casa = { id: string; p: number[] };

/** Metros desde los que se mira la casa en el enlace, hacia el norte, y a qué altura. */
const LEJOS = 25,
  ALTO = 30;

export function centro({ p }: Casa): [number, number] {
  let x = 0,
    z = 0;
  for (let k = 0; k < p.length; k += 2) {
    x += p[k];
    z += p[k + 1];
  }
  return [(2 * x) / p.length, (2 * z) / p.length];
}

/** La casa más próxima en esa dirección, para recorrer el croquis con las flechas. */
export function vecina<T extends Casa>(casas: T[], desde: T, dx: number, dz: number): T | undefined {
  const [x, z] = centro(desde);
  let mejor: T | undefined,
    menor = Infinity;
  for (const c of casas) {
    if (c.id === desde.id) continue;
    const [cx, cz] = centro(c),
      a = (cx - x) * dx + (cz - z) * dz,
      lado = Math.abs((cx - x) * dz - (cz - z) * dx);
    // Dentro de un abanico hacia la flecha; a igual distancia, la más centrada.
    if (a > 0 && lado <= a * 2 && a + lado * 2 < menor) {
      menor = a + lado * 2;
      mejor = c;
    }
  }
  return mejor;
}

export function peticion(municipio: string, origen: OrigenEscena, casa: Casa | undefined, visor: string) {
  const asunto = `No quiero que salga mi casa: ${municipio}`;
  const lineas = [
    'Hola:',
    '',
    `Pido que mi casa salga en la maqueta de ${municipio} como un volumen genérico, sin colores, puertas ni detalles sacados de fotos, y que se borren las fotos que hayáis recibido de ella.`,
    '',
  ];
  if (casa) {
    const [x, z] = centro(casa),
      [referencia, parte] = casa.id.split(/_(?=part)/);
    const { lat, lon } = coordenadas(origen, x, z);
    // Solo la dirección del visor: los parámetros de la visita no viajan.
    const u = new URL(visor);
    u.search = u.hash = '';
    lineas.push(
      `Referencia catastral: ${referencia}`,
      ...(parte ? [`Parte: ${parte}`] : []),
      `Situación de la casa: ${lat}, ${lon}`,
      `Verla en la maqueta: ${enlaceVista(u.href, { x, z: z + LEJOS, altura: ALTO, yaw: 0, pitch: -Math.atan2(ALTO, LEJOS) })}`,
    );
  } else lineas.push('No la he encontrado en la maqueta. Es esta (calle, número o cómo reconocerla):', '');
  lineas.push('', 'Si quiero añadir algo, lo escribo aquí:', '');
  return { asunto, cuerpo: lineas.join('\n') };
}

export const mailtoPeticion = (direccion: string, p: { asunto: string; cuerpo: string }) =>
  `mailto:${direccion}?subject=${encodeURIComponent(p.asunto)}&body=${encodeURIComponent(p.cuerpo.replace(/\n/g, '\r\n'))}`;
