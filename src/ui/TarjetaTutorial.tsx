/** La tarjeta de un paso, común al tutorial del visor y a los del modo campo. */
import { Fragment } from 'react';
import Icono, { type NombreIcono } from './Icono';
import './tutorial.css';

type Props = {
  visible: boolean;
  titulo: string;
  icono: NombreIcono;
  /** `[W]` se dibuja como una tecla. */ texto: string;
  paso: number;
  total: number;
  clase?: string;
  /** Enseña las teclas de cada botón. */ teclas?: boolean;
  tarjeta?: React.Ref<HTMLElement>;
  alSeguir: () => void;
  alSaltar: () => void;
};

export default function TarjetaTutorial({
  visible,
  titulo,
  icono,
  texto,
  paso,
  total,
  clase,
  teclas,
  tarjeta,
  alSeguir,
  alSaltar,
}: Props) {
  const ultimo = paso === total - 1;
  return (
    <>
      {/* Siempre presente: un aviso creado a la vez que su texto no se anuncia. */}
      <p className="oculto" aria-live="polite" aria-atomic="true">
        {visible ? `Tutorial, paso ${paso + 1} de ${total}. ${titulo}. ${texto.replace(/[[\]]/g, '')}` : ''}
      </p>
      {visible && (
        <section className={`tutorial ${clase ?? ''}`} ref={tarjeta} tabIndex={-1} aria-label="Tutorial">
          <Icono nombre={icono} />
          <h2 className="oculto">{titulo}</h2>
          <p>
            {texto.split(/\[(.+?)\]/).map((t, i) =>
              i % 2 ? (
                <kbd key={i} className="tecla">
                  {t}
                </kbd>
              ) : (
                <Fragment key={i}>{t}</Fragment>
              ),
            )}
          </p>
          <button type="button" aria-label="Saltar" title="Saltar" onClick={alSaltar}>
            <Icono nombre="cerrar" />
            {teclas && <kbd>X</kbd>}
          </button>
          <button type="button" className="principal" aria-label={ultimo ? 'Terminar' : 'Siguiente'} onClick={alSeguir}>
            <Icono nombre={ultimo ? 'hecho' : 'siguiente'} />
            {teclas && <kbd>Intro</kbd>}
          </button>
          <ol aria-hidden="true">
            {Array.from({ length: total }, (_, i) => (
              <li key={i} className={i <= paso ? 'hecho' : ''} />
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
