import { BufferGeometry, Float32BufferAttribute, type Vector3 } from 'three';
import { caja, dentro, type Datos } from '../datos';
import type { ModeloMunicipal } from '../modelos/contrato';
import { Obstaculos, expulsarCopa } from '../dron/choques';
import { materialMuros } from './aparejo';
import { mallaEdificios } from './edificios';
import { mallaTapias } from './tapias';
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

export function montarMundo(datos: Datos, modelo?: ModeloMunicipal, conOclusion = true) {
  const t0 = performance.now(), tiempos: Record<string, number> = {};
  let tt = t0;
  const marca = (k: string) => { const n = performance.now(); tiempos[k] = Math.round(n - tt); tt = n; };
  const ed = mallaEdificios(datos, modelo);
  const { suelo } = ed;
  marca('edificios');
  const tap = mallaTapias(datos, suelo);
  marca('tapias');
  const troncos = (datos.arboles ?? []).flatMap(([x, z]): [number, number, number, number][] => {
    const r = 0.25;
    return [[x - r, z - r, x + r, z - r], [x + r, z - r, x + r, z + r], [x + r, z + r, x - r, z + r], [x - r, z + r, x - r, z - r]];
  });
  const urb = mallaUrbano(datos, suelo);
  marca('urbano');
  const mob = mallaMobiliario(datos, suelo);
  marca('mobiliario');
  const paredes = new Paredes([...ed.segmentos, ...tap.segmentos, ...urb.segmentos, ...mob.segmentos, ...troncos]);
  const plantas = [...datos.edificios.map(e => e.p), ...ed.plantasExtra].map(p => ({ p, b: caja(p) }));
  const enSala = (x: number, z: number) => ed.salas.some((q) => dentro(x, z, q.p));
  const enEdificio = (x: number, z: number) => !enSala(x, z) && plantas.some((q) => x >= q.b.x0 && x <= q.b.x1 && z >= q.b.z0 && z <= q.b.z1 && dentro(x, z, q.p));
  const libre = (x: number, z: number): [number, number] => {
    for (let r = 0; r < 60; r += 0.5) {
      for (let a = 0; a < 16; a++) {
        const px = x + r * Math.cos((a / 16) * Math.PI * 2), pz = z + r * Math.sin((a / 16) * Math.PI * 2);
        if (!enEdificio(px, pz)) return paredes.mover(px, pz, 0, 0, 0.36);
        if (r === 0) break;
      }
    }
    return [x, z];
  };
  const oclusion = conOclusion ? planoOclusion(datos.casco, {
    plantas: [...datos.edificios.map((e) => [e.p, ...(e.huecos ?? [])]), ...ed.plantasExtra.map((p) => [p])],
    salas: ed.salas.map((s) => s.p),
    tapias: (datos.tapias ?? []).filter((_, i) => !CALADAS.has(datos.tapiaTipos?.[i]?.tipo ?? '')),
    copas: copas(datos.arboles ?? [], suelo),
  }) : null;
  marca('oclusion');
  // El índice 3D solo se construye la primera vez que se saca el dron.
  let indice: ((centro: Vector3, radio: number) => Vector3 | null) | undefined;
  const obstaculos = () => indice ??= (() => {
    const solidos = new Obstaculos([ed.malla, ...ed.detalles.map((d) => d.malla), tap.malla, urb.malla, mob.malla].map((m) => m.pos));
    const arboles = copas(datos.arboles ?? [], suelo);
    return (centro: Vector3, radio: number) => {
      let n = solidos.expulsar(centro, radio);
      for (const a of arboles) {
        if (Math.abs(a.x - centro.x) < a.rh + radio && Math.abs(a.z - centro.z) < a.rh + radio) n = expulsarCopa(centro, radio, a) ?? n;
      }
      return n;
    };
  })();
  return {
    casco: trocear(mallaCasco(datos).geometria()),
    entorno: mallaEntorno(datos).geometria(),
    edificios: trocear(ed.malla.geometria()),
    detalles: ed.detalles.map((d) => ({ x: d.x, z: d.z, g: d.malla.geometria() })),
    muros: materialMuros(),
    calles: trocear(mallaCalles(datos, suelo).geometria()),
    tapias: trocear(tap.malla.geometria()),
    urbano: trocear(urb.malla.geometria()),
    mobiliario: trocear(mob.malla.geometria()),
    cables: lineas(urb.cables),
    faroles: [...urb.faroles, ...mob.faroles],
    oclusion, paredes, libre, obstaculos, suelo,
    montaje: performance.now() - t0, tiempos,
  };
}
