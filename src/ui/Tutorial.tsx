import { Fragment, useEffect, useState } from 'react';
import { cerrarTutorial, entrada, useUi } from '../entrada';
import { TACTIL } from '../parametros';
import './tutorial.css';

/** `[W]` se dibuja como una tecla. */
const PASOS = [
  { titulo: 'Mirar', tactil: 'Arrastra por el lado derecho de la pantalla.', raton: 'Haz clic en la escena y mueve el ratón.' },
  { titulo: 'Andar', tactil: 'Arrastra con el pulgar izquierdo. Cuanto más lejos, más deprisa.', raton: 'Usa [W] [A] [S] [D] o las flechas. Con [Mayús] corres.' },
  { titulo: 'Plano', tactil: 'Toca el plano redondo para verlo en grande, y otra vez para cerrarlo.', raton: 'Pulsa [M] para abrir el plano, y otra vez para cerrarlo.' },
  { titulo: 'Ajustes', tactil: 'Pulsa «Ajustes» para elegir cómo moverte, la hora y la imagen.', raton: 'Pulsa [O] para abrir los ajustes: cómo moverte, la hora y la imagen.' },
];
const ULTIMO = PASOS.length - 1;
/** Radianes de giro y metros andados que dan un paso por hecho. */
const GIRO = 0.5, PASEO = 3;

/** Primer paseo guiado. No bloquea nada: cada paso avanza al hacer de verdad lo que pide, o con el botón. */
export default function Tutorial() {
  const activo = useUi((u) => u.tutorial), dentro = useUi((u) => u.dentro);
  const tapado = useUi((u) => u.mapa || u.panel || u.nota);
  const mapa = useUi((u) => u.mapa), panel = useUi((u) => u.panel), aereo = useUi((u) => u.aereo), dron = useUi((u) => u.dron);
  const [paso, setPaso] = useState(0);
  const visible = activo && dentro && !tapado;
  const siguiente = () => { if (paso < ULTIMO) setPaso(paso + 1); else cerrarTutorial(); };

  useEffect(() => { if (!activo) setPaso(0); }, [activo]);
  useEffect(() => {
    if (!activo || !dentro) return;
    if (paso === 2 && mapa) setPaso(3);
    if (paso === ULTIMO && panel) cerrarTutorial();
  }, [activo, dentro, paso, mapa, panel]);

  // Mirar y andar se observan sin tocar los mandos. Cambiar de vista mueve la cámara solo: se vuelve a empezar.
  useEffect(() => {
    if (!visible || paso > 1) return;
    let { yaw, pitch, x, z } = entrada, hecho = 0;
    const reloj = setInterval(() => {
      // Un solo salto no basta: algunos navegadores dan uno al capturar el ratón.
      hecho += paso === 0
        ? Math.min(GIRO / 2, Math.abs(Math.atan2(Math.sin(entrada.yaw - yaw), Math.cos(entrada.yaw - yaw))) + Math.abs(entrada.pitch - pitch))
        : Math.hypot(entrada.x - x, entrada.z - z);
      ({ yaw, pitch, x, z } = entrada);
      if (hecho > (paso === 0 ? GIRO : PASEO)) setPaso(paso + 1);
    }, 100);
    return () => clearInterval(reloj);
  }, [visible, paso, aereo, dron]);

  // Con el ratón capturado no se puede pulsar ningún botón. Intro sobre un control sigue siendo suyo.
  useEffect(() => {
    if (!visible) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as Element | null)?.closest?.('button, a, input, select, textarea, summary, [tabindex]')) return;
      siguiente();
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  });

  const { titulo, tactil, raton } = PASOS[paso], texto = TACTIL ? tactil : raton;
  const progreso = `${paso + 1} de ${PASOS.length}`;
  return (
    <>
      {/* Siempre presente: un aviso creado a la vez que su texto no se anuncia. */}
      <p className="tutorial-anuncio" aria-live="polite" aria-atomic="true">
        {visible ? `Tutorial, paso ${progreso}. ${titulo}. ${texto.replace(/[[\]]/g, '')}` : ''}
      </p>
      {visible && (
        <section className={`tutorial${TACTIL ? ' dedo' : ''}${dron ? ' volando' : ''}`} aria-label="Tutorial">
          <header><h2>{titulo}</h2><span>{progreso}</span></header>
          <p key={paso}>{texto.split(/\[(.+?)\]/).map((t, i) => i % 2 ? <kbd key={i} className="tecla">{t}</kbd> : <Fragment key={i}>{t}</Fragment>)}</p>
          <div>
            <button type="button" onClick={cerrarTutorial}>Saltar</button>
            {!TACTIL && <small>Intro: {paso < ULTIMO ? 'siguiente' : 'terminar'}</small>}
            <button type="button" className="principal" onClick={siguiente}>{paso < ULTIMO ? 'Siguiente' : 'Terminar'}</button>
          </div>
        </section>
      )}
    </>
  );
}
