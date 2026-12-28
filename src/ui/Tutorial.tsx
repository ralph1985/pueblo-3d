import { Fragment, useEffect, useRef, useState } from 'react';
import { cerrarTutorial, entrada, useUi } from '../entrada';
import { TACTIL } from '../parametros';
import Icono, { type NombreIcono } from './Icono';
import './tutorial.css';

/** `[W]` se dibuja como una tecla. */
const PASOS: { titulo: string; icono: NombreIcono; tactil: string; raton: string }[] = [
  { titulo: 'Mirar', icono: TACTIL ? 'mirar' : 'raton', tactil: 'Mira arrastrando con el pulgar derecho', raton: 'Haz clic y mueve el ratón para mirar' },
  { titulo: 'Andar', icono: 'andar', tactil: 'Anda arrastrando con el izquierdo', raton: 'Anda con [W] [A] [S] [D]' },
  { titulo: 'Plano', icono: 'plano', tactil: 'Toca el plano para ampliarlo', raton: 'Abre el plano con [M]' },
  { titulo: 'Ajustes', icono: 'ajustes', tactil: 'Cambia la hora o vuela un dron', raton: 'Abre los ajustes con [O]: hora, dron e imagen' },
];
const ULTIMO = PASOS.length - 1;
/** Radianes de giro y metros andados que dan un paso por hecho. */
const GIRO = 0.5, PASEO = 3;

/** Primer paseo guiado. No bloquea nada: cada paso avanza al hacer de verdad lo que pide, o con el botón. */
export default function Tutorial() {
  const activo = useUi((u) => u.tutorial), dentro = useUi((u) => u.dentro);
  const tapado = useUi((u) => u.mapa || u.panel || u.nota || u.dron);
  // Con la brújula o el GPS, la vista o la posición cambian solas: no cuentan como hechas.
  const solo = useUi((u) => u.guiado || (u.brujula === 'activa' || u.brujula === 'sin-norte'));
  const tarjeta = useRef<HTMLElement>(null);
  const mapa = useUi((u) => u.mapa), panel = useUi((u) => u.panel), aereo = useUi((u) => u.aereo);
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
    if (!visible || solo || paso > 1) return;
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
  }, [visible, solo, paso, aereo]);

  // Al salir o volver a salir recoge el foco: si se quedara en «Ajustes», Intro los abriría.
  useEffect(() => { if (visible && !TACTIL) tarjeta.current?.focus({ preventScroll: true }); }, [visible]);

  // Con el ratón capturado no se puede pulsar ningún botón. Las teclas sobre un control son suyas.
  useEffect(() => {
    if (!visible) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as Element | null)?.closest?.('button, a, input, select, textarea, summary, [tabindex="0"]')) return;
      if (e.key === 'Enter') siguiente();
      if (e.code === 'KeyX') cerrarTutorial();
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  });

  const { titulo, icono, tactil, raton } = PASOS[paso], texto = TACTIL ? tactil : raton;
  const progreso = `${paso + 1} de ${PASOS.length}`;
  return (
    <>
      {/* Siempre presente: un aviso creado a la vez que su texto no se anuncia. */}
      <p className="oculto" aria-live="polite" aria-atomic="true">
        {visible ? `Tutorial, paso ${progreso}. ${titulo}. ${texto.replace(/[[\]]/g, '')}` : ''}
      </p>
      {visible && (
        <section className={`tutorial paso-${paso}${TACTIL ? ' dedo' : ''}`} ref={tarjeta} tabIndex={-1} aria-label="Tutorial">
          <Icono nombre={icono} />
          <h2 className="oculto">{titulo}</h2>
          <p>{texto.split(/\[(.+?)\]/).map((t, i) => i % 2 ? <kbd key={i} className="tecla">{t}</kbd> : <Fragment key={i}>{t}</Fragment>)}</p>
          <button type="button" aria-label="Saltar" title="Saltar" onClick={cerrarTutorial}><Icono nombre="cerrar" />{!TACTIL && <kbd>X</kbd>}</button>
          <button type="button" className="principal" aria-label={paso < ULTIMO ? 'Siguiente' : 'Terminar'} onClick={siguiente}>
            <Icono nombre={paso < ULTIMO ? 'siguiente' : 'hecho'} />{!TACTIL && <kbd>Intro</kbd>}
          </button>
          <ol aria-hidden="true">{PASOS.map((p, i) => <li key={p.titulo} className={i <= paso ? 'hecho' : ''} />)}</ol>
        </section>
      )}
    </>
  );
}
