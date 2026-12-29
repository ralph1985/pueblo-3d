/** Lo que se responde sobre el muro elegido, debajo de la cámara para que siga a la vista. */
import { useState } from 'react';
import type { Seleccion } from '../campo/estado';
import { setCasa } from '../campo/estado';
import { LARGOS, largoDe } from '../campo/muros';
import { MATERIALES, RESPUESTAS, type Respuesta } from '../campo/respuestas';

type Muro = Respuesta & { tipo: 'muro' };
type Props = {
  seleccion: Seleccion;
  respuesta?: Muro;
  tapias: number[][];
  alResponder: (r: Muro['respuesta'], extra?: { material?: Muro['material']; nota?: string }) => Promise<string | null>;
  alQuitar: (id: string) => Promise<void>;
};

export default function CampoMuro({ seleccion, respuesta, tapias, alResponder, alQuitar }: Props) {
  const [distinto, setDistinto] = useState(false);
  const [material, setMaterial] = useState<keyof typeof MATERIALES>(respuesta?.material ?? 'piedra');
  const [nota, setNota] = useState(respuesta?.nota ?? '');
  const fotografiar = (id: string) => setCasa({ fotoDe: id });
  const cerrar = () => setCasa({ muro: undefined });
  const sel = seleccion.clase === 'tapia' ? seleccion : null;
  const total = sel ? Math.round(largoDe(tapias[sel.muro])) : 0;
  const guardarDistinto = async (foto: boolean) => {
    const id = await alResponder('distinto', { material, nota });
    if (!id) return;
    setDistinto(false);
    if (foto) fotografiar(id);
  };
  const titulo =
    seleccion.clase === null && !respuesta
      ? 'Aquí no hay muro dibujado'
      : distinto
        ? '¿Cómo es?'
        : respuesta
          ? `Anotado: ${RESPUESTAS[respuesta.respuesta].toLowerCase()}`
          : 'Muro elegido';
  return (
    <section className="campo-muro" aria-label="Muro">
      <header>
        <strong>{titulo}</strong>
        <button type="button" aria-label="Cerrar" onClick={cerrar}>
          ✕
        </button>
      </header>
      {distinto ? (
        <>
          <select
            aria-label="Tipo de muro"
            value={material}
            onChange={(e) => setMaterial(e.target.value as keyof typeof MATERIALES)}
          >
            {Object.entries(MATERIALES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <input
            type="text"
            aria-label="Nota sobre el muro"
            placeholder="Nota (opcional)"
            value={nota}
            enterKeyHint="done"
            onChange={(e) => setNota(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
          <div className="campo-fila">
            <button type="button" className="principal" onClick={() => void guardarDistinto(true)}>
              Guardar con foto
            </button>
            <button type="button" onClick={() => void guardarDistinto(false)}>
              Sin foto
            </button>
          </div>
        </>
      ) : seleccion.clase === null ? (
        respuesta ? (
          <div className="campo-fila">
            <button type="button" onClick={() => fotografiar(respuesta.id)}>
              Añadir foto
            </button>
            <button type="button" onClick={() => void alQuitar(respuesta.id)}>
              Quitar
            </button>
          </div>
        ) : (
          <button type="button" className="principal" onClick={() => void alResponder('falta')}>
            Aquí hay un muro
          </button>
        )
      ) : (
        <>
          {sel && !respuesta && (
            <div className="campo-segmentos" role="group" aria-label="Cuánto muro">
              {LARGOS.filter((l) => l === null || l < total).map((l) => (
                <button
                  type="button"
                  key={l ?? 0}
                  aria-pressed={sel.largo === l || (l === null && sel.largo! >= total)}
                  onClick={() => setCasa({ muro: { ...sel, largo: l } })}
                >
                  {l === null ? `Todo (${total} m)` : `${l} m`}
                </button>
              ))}
            </div>
          )}
          <div className="campo-fila">
            <button
              type="button"
              aria-pressed={respuesta?.respuesta === 'no-existe'}
              onClick={() => void alResponder('no-existe')}
            >
              No existe
            </button>
            <button type="button" aria-pressed={respuesta?.respuesta === 'distinto'} onClick={() => setDistinto(true)}>
              Es distinto
            </button>
            <button
              type="button"
              aria-pressed={respuesta?.respuesta === 'bien'}
              onClick={() => void alResponder('bien')}
            >
              Está bien
            </button>
          </div>
          {respuesta && (
            <div className="campo-fila">
              <button type="button" onClick={() => fotografiar(respuesta.id)}>
                Añadir foto
              </button>
              <button type="button" onClick={() => void alQuitar(respuesta.id)}>
                Quitar
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
