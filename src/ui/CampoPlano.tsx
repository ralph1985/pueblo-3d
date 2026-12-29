/**
 * El avance del pueblo sobre el plano: cada referencia coloreada según su estado, con relleno o hueco y una
 * marca, para que no dependa solo del color. Las fotos de este móvil se pintan encima sin tocar el recuento.
 */
import { useEffect, useMemo, useState } from 'react';
import { estadosDe, recuento, type Avance, type Referencia } from '../campo/estados';
import { entrada } from '../entrada';
import { colorTema } from './colorTema';

type Refs = Map<string, Referencia>;
export type AvanceCargado = Avance | 'sin-datos' | 'fallo' | undefined;

/** Metros de ancho de la vista «Cerca de mí». */
const CERCA = 220;

export const ASPECTO = {
  terminada: { relleno: '#155e32', borde: '#0b3d20', marca: '✓', detalle: 'Terminada', vecino: 'Ya está' },
  propuesta: { relleno: '#7c4dd6', borde: '#3f2378', marca: '?', detalle: 'Propuesta', vecino: 'Faltan fotos' },
  conFotos: { relleno: '#f2c14e', borde: '#6b4a00', marca: '•', detalle: 'Con fotos', vecino: 'Faltan fotos' },
  sinDatos: { relleno: '#ffffff', borde: '#c2410c', marca: '', detalle: 'Sin datos', vecino: 'Faltan fotos' },
} as const;

function caminos(refs: Refs, avance: AvanceCargado, equipo: boolean) {
  const estados = typeof avance === 'object' ? estadosDe(avance) : null;
  const grupos = new Map<string, { camino: Path2D; centros: [number, number][] }>();
  for (const [id, r] of refs) {
    let e: string = estados?.get(id) ?? (r.casa && estados ? 'sinDatos' : 'otros');
    // A los vecinos solo se les dice «ya está» o «faltan fotos».
    if (!equipo && (e === 'propuesta' || e === 'conFotos')) e = r.casa ? 'sinDatos' : 'otros';
    const g = grupos.get(e) ?? { camino: new Path2D(), centros: [] };
    grupos.set(e, g);
    for (const { p } of r.partes) {
      g.camino.moveTo(p[0], p[1]);
      for (let k = 2; k < p.length; k += 2) g.camino.lineTo(p[k], p[k + 1]);
      g.camino.closePath();
    }
    const p = r.partes[0].p;
    let x = 0,
      z = 0;
    for (let k = 0; k < p.length; k += 2) {
      x += p[k];
      z += p[k + 1];
    }
    g.centros.push([(2 * x) / p.length, (2 * z) / p.length]);
  }
  return grupos;
}

/** Pone la capa en el plano mientras dura el modo campo. `propias`: referencias con fotos en este móvil. */
export function useCapaPlano(refs: Refs | null, avance: AvanceCargado, propias: Set<string>, equipo: boolean) {
  const grupos = useMemo(() => refs && caminos(refs, avance, equipo), [refs, avance, equipo]);
  useEffect(() => {
    if (!refs || !grupos) return;
    const mios = [...propias].flatMap((id) => {
      const p = refs.get(id)?.partes[0].p;
      return p ? [[p[0], p[1]] as const] : [];
    });
    const otros = colorTema('--plano-otros');
    entrada.capa = (g, esc, ox, oz) => {
      g.save();
      g.translate(ox, oz);
      g.scale(esc, esc);
      for (const [estado, { camino }] of grupos) {
        const a = ASPECTO[estado as keyof typeof ASPECTO];
        g.fillStyle = a?.relleno ?? otros;
        g.fill(camino);
        if (a) {
          g.strokeStyle = a.borde;
          g.lineWidth = Math.min(1.5 / esc, 1.2);
          g.stroke(camino);
        }
      }
      g.restore();
      // Las marcas solo caben con el plano de cerca.
      if (esc > 1) {
        const { width, height } = g.canvas;
        g.font = '700 12px system-ui, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        for (const [estado, { centros }] of grupos) {
          const marca = ASPECTO[estado as keyof typeof ASPECTO]?.marca;
          if (!marca) continue;
          g.fillStyle = estado === 'conFotos' ? '#3d2a00' : '#ffffff';
          for (const [x, z] of centros) {
            const px = ox + x * esc,
              pz = oz + z * esc;
            if (px > 0 && pz > 0 && px < width && pz < height) g.fillText(marca, px, pz);
          }
        }
        g.textBaseline = 'alphabetic';
      }
      g.fillStyle = '#1668c7';
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.5;
      for (const [x, z] of mios) {
        g.beginPath();
        g.arc(ox + x * esc, oz + z * esc, 4, 0, 7);
        g.fill();
        g.stroke();
      }
    };
    entrada.planoSinNombres = true;
    return () => {
      entrada.capa = null;
      entrada.planoSinNombres = false;
    };
  }, [refs, grupos, propias]);
}

function Muestra({ e }: { e: keyof typeof ASPECTO }) {
  const a = ASPECTO[e];
  return (
    <i aria-hidden="true" style={{ background: a.relleno, borderColor: a.borde }}>
      {a.marca}
    </i>
  );
}

/** Recuento, leyenda y alcance, sobre el plano abierto. */
export default function CampoPlano({
  refs,
  avance,
  equipo,
  locales,
}: {
  refs: Refs;
  avance: AvanceCargado;
  equipo: boolean;
  /** Anotado en este móvil. */
  locales: { muros: number; puntos: number };
}) {
  const [cerca, setCerca] = useState(true);
  useEffect(() => {
    entrada.planoAncho = cerca ? CERCA : null;
    return () => {
      entrada.planoAncho = null;
    };
  }, [cerca]);
  const r = typeof avance === 'object' ? recuento(avance, refs) : null;
  return (
    <section className="campo-plano" aria-label="Avance del pueblo">
      {r ? (
        <>
          <p>
            <strong>
              Casas terminadas: {r.casas.terminada} · quedan {r.restantes}
            </strong>
          </p>
          <ul>
            {(equipo
              ? (['terminada', 'propuesta', 'conFotos', 'sinDatos'] as const)
              : (['terminada', 'sinDatos'] as const)
            ).map((e) => (
              <li key={e}>
                <Muestra e={e} />
                {equipo ? `${ASPECTO[e].detalle} ${r.casas[e]}` : ASPECTO[e].vecino}
              </li>
            ))}
            <li>
              <i aria-hidden="true" style={{ background: 'var(--plano-otros)' }} />
              Otros edificios
            </li>
            <li>
              <i aria-hidden="true" className="punto" />
              Tus fotos
            </li>
          </ul>
          {equipo && (
            <p>
              Otros edificios terminados: {r.otros.terminada} de {r.otros.total}
            </p>
          )}
        </>
      ) : (
        <p>
          <strong>
            {avance === 'fallo'
              ? 'No se ha podido cargar el avance del pueblo.'
              : avance === 'sin-datos'
                ? 'Este pueblo todavía no publica su avance.'
                : 'Cargando el avance…'}
          </strong>
        </p>
      )}
      <p>
        En este móvil · muros: {locales.muros} · espacios públicos: {locales.puntos}
      </p>
      <div className="campo-segmentos" role="group" aria-label="Parte del plano">
        <button type="button" aria-pressed={!cerca} onClick={() => setCerca(false)}>
          Todo el pueblo
        </button>
        <button type="button" aria-pressed={cerca} onClick={() => setCerca(true)}>
          Cerca de mí
        </button>
      </div>
    </section>
  );
}
