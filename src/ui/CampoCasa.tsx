import { useEffect, useState } from 'react';
import type { Escena } from '../campo/maqueta';
import { setCasa, useCasa } from '../campo/estado';
import { cargarAvance, estadosDe, type Referencia } from '../campo/estados';
import { referenciaDe } from '../campo/lote';
import { EQUIPO } from '../parametros';
import { ASPECTO, type AvanceCargado } from './CampoPlano';

/** El avance publicado. Opcional: si falta o no vale, se dice y no se inventan cifras. */
export function useAvance(archivo: string | undefined, escena: Escena | undefined, municipio: string) {
  const [avance, setAvance] = useState<AvanceCargado>(archivo ? undefined : 'sin-datos');
  useEffect(() => {
    if (!escena || !archivo) return;
    cargarAvance(import.meta.env.BASE_URL, archivo, escena.datos, municipio).then(setAvance, (e) => {
      console.warn('Avance del pueblo omitido', e);
      setAvance('fallo');
    });
  }, [archivo, escena, municipio]);
  return avance;
}

/** «Ya está» o «faltan fotos»; para el equipo, el estado exacto. Solo de las casas, salvo lo ya terminado. */
function estadoDe(id: string, refs: Map<string, Referencia> | null, avance: AvanceCargado) {
  if (!refs || typeof avance !== 'object') return '';
  const ref = referenciaDe(id),
    e = estadosDe(avance).get(ref) ?? 'sinDatos';
  if (!refs.get(ref)?.casa && e !== 'terminada') return '';
  return EQUIPO ? ASPECTO[e].detalle : ASPECTO[e].vecino;
}

export default function Casa({ refs, avance }: { refs: Map<string, Referencia> | null; avance: AvanceCargado }) {
  const tocada = useCasa((c) => c.tocada),
    delante = useCasa((c) => c.delante);
  const id = tocada ?? delante;
  const estado = id ? estadoDe(id, refs, avance) : '';
  return (
    <div className="campo-casa">
      <p aria-live="polite">
        <strong>{id ? referenciaDe(id) : 'Sin casa delante'}</strong>
        {estado && <b>{estado}</b>}
        <span>
          {id
            ? `${id.includes('_part') ? `${id.slice(id.indexOf('_part') + 1)} · ` : ''}${tocada ? 'elegida' : 'automática'}`
            : 'Mira a una o tócala'}
        </span>
      </p>
      {tocada && (
        <button type="button" onClick={() => setCasa({ tocada: undefined })}>
          Volver a automática
        </button>
      )}
    </div>
  );
}
