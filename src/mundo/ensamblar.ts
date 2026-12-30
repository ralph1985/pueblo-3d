import { BufferGeometry, Float32BufferAttribute, type Vector3 } from 'three';
import { caja, dentro, type Datos } from '../datos';
import type { ModeloMunicipal } from '../modelos/contrato';
import { Obstaculos, expulsarCopa } from '../dron/choques';
import { mallaEdificios } from './edificios';
import { mallaTapias, murosPorCuadros, type SinMuros } from './tapias';
import { mallaUrbano } from './urbano';
import { mallaMobiliario } from './mobiliario';
import { mallaCalles } from './calles';
import { copas } from './arboles-geometria.ts';
import { mallaCasco, mallaEntorno } from './terreno';
import { Paredes } from './colision';
import { planoOclusion } from './oclusion';
import { trocear } from './trocear';

/** Cierres que dejan pasar la luz. */
const CALADAS = new Set(['malla', 'verja', 'barandilla']);

function lineas(v: number[]) {
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(v, 3));
  return g;
}

/** Monta el pueblo por partes y va diciendo cuánto lleva (de 0 a 1). */
export function* pasosMundo(datos: Datos, modelo?: ModeloMunicipal, conOclusion = true) {
  const t0 = performance.now(),
    tiempos: Record<string, number> = {};
  let tt = t0;
  let hechos = 0;
  const marca = (k: string) => {
    tiempos[k] = Math.round(performance.now() - tt);
    return ++hechos / 7;
  };
  const seguir = () => {
    tt = performance.now();
  };
  const ed = mallaEdificios(datos, modelo);
  const { suelo } = ed;
  yield marca('edificios');
  seguir();
  const tap = mallaTapias(datos, suelo);
  yield marca('tapias');
  seguir();
  const troncos = (datos.arboles ?? []).flatMap(([x, z]): [number, number, number, number][] => {
    const r = 0.25;
    return [
      [x - r, z - r, x + r, z - r],
      [x + r, z - r, x + r, z + r],
      [x + r, z + r, x - r, z + r],
      [x - r, z + r, x - r, z - r],
    ];
  });
  const urb = mallaUrbano(datos, suelo);
  yield marca('urbano');
  seguir();
  const mob = mallaMobiliario(datos, suelo);
  yield marca('mobiliario');
  seguir();
  const paredes = new Paredes([...ed.segmentos, ...tap.segmentos, ...urb.segmentos, ...mob.segmentos, ...troncos]);
  /** Los muros sin los indicados, y con el paso libre donde estaban. La primera vez los hace todos. */
  let muros = tap.segmentos,
    porCuadros: ReturnType<typeof murosPorCuadros> | undefined;
  const rehacerTapias = (sin: SinMuros) => {
    const { geometrias, segmentos } = (porCuadros ??= murosPorCuadros(datos, suelo))(sin);
    paredes.sustituir(muros, segmentos);
    muros = segmentos;
    return geometrias;
  };
  const plantas = [...datos.edificios.map((e) => e.p), ...ed.plantasExtra].map((p) => ({ p, b: caja(p) }));
  const enSala = (x: number, z: number) => ed.salas.some((q) => dentro(x, z, q.p));
  const enEdificio = (x: number, z: number) =>
    !enSala(x, z) && plantas.some((q) => x >= q.b.x0 && x <= q.b.x1 && z >= q.b.z0 && z <= q.b.z1 && dentro(x, z, q.p));
  const libre = (x: number, z: number): [number, number] => {
    for (let r = 0; r < 60; r += 0.5) {
      for (let a = 0; a < 16; a++) {
        const px = x + r * Math.cos((a / 16) * Math.PI * 2),
          pz = z + r * Math.sin((a / 16) * Math.PI * 2);
        if (!enEdificio(px, pz)) return paredes.mover(px, pz, 0, 0, 0.36);
        if (r === 0) break;
      }
    }
    return [x, z];
  };
  // Se calcula una vez: ahora o, si se empieza sin ella, al activarla.
  let plano: ReturnType<typeof planoOclusion> | undefined;
  const oclusion = () =>
    (plano ??= planoOclusion(datos.casco, {
      plantas: [...datos.edificios.map((e) => [e.p, ...(e.huecos ?? [])]), ...ed.plantasExtra.map((p) => [p])],
      salas: ed.salas.map((s) => s.p),
      tapias: (datos.tapias ?? []).filter((_, i) => !CALADAS.has(datos.tapiaTipos?.[i]?.tipo ?? '')),
      copas: copas(datos.arboles ?? [], suelo),
    }));
  if (conOclusion) oclusion();
  yield marca('oclusion');
  seguir();
  // El índice 3D solo se construye la primera vez que se saca el dron.
  let indice: ((centro: Vector3, radio: number) => Vector3 | null) | undefined;
  const obstaculos = () =>
    (indice ??= (() => {
      const solidos = new Obstaculos(
        [ed.malla, ...ed.detalles.map((d) => d.malla), tap.malla, urb.malla, mob.malla].map((m) => m.pos),
      );
      const arboles = copas(datos.arboles ?? [], suelo);
      return (centro: Vector3, radio: number) => {
        let n = solidos.expulsar(centro, radio);
        for (const a of arboles) {
          if (Math.abs(a.x - centro.x) < a.rh + radio && Math.abs(a.z - centro.z) < a.rh + radio)
            n = expulsarCopa(centro, radio, a) ?? n;
        }
        return n;
      };
    })());
  const casco = trocear(mallaCasco(datos).geometria()),
    entorno = mallaEntorno(datos).geometria();
  const calles = trocear(mallaCalles(datos, suelo).geometria());
  yield marca('suelo');
  seguir();
  const edificios = trocear(ed.malla.geometria()),
    detalles = ed.detalles.map((d) => ({ x: d.x, z: d.z, g: d.malla.geometria() }));
  yield marca('mallas');
  return {
    casco,
    entorno,
    edificios,
    detalles,
    calles,
    tapias: trocear(tap.malla.geometria()),
    urbano: trocear(urb.malla.geometria()),
    mobiliario: trocear(mob.malla.geometria()),
    cables: lineas(urb.cables),
    aceras: urb.aceras,
    faroles: [...urb.faroles, ...mob.faroles],
    oclusion,
    paredes,
    libre,
    obstaculos,
    suelo,
    rehacerTapias,
    montaje: performance.now() - t0,
    tiempos,
  };
}

export type Pueblo = ReturnType<typeof montarMundo>;

export function montarMundo(...datos: Parameters<typeof pasosMundo>) {
  const pasos = pasosMundo(...datos);
  let p = pasos.next();
  while (!p.done) p = pasos.next();
  return p.value;
}

/** Igual que `montarMundo`, pero entre parte y parte el navegador puede pintar el avance y responder. */
export async function montarPorPartes(
  avance: (f: number) => void,
  ...datos: Parameters<typeof pasosMundo>
): Promise<Pueblo> {
  const pasos = pasosMundo(...datos);
  let p = pasos.next();
  while (!p.done) {
    avance(p.value);
    await new Promise((r) => setTimeout(r));
    p = pasos.next();
  }
  return p.value;
}
