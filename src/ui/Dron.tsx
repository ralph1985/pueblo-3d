import { useEffect, useRef } from 'react';
import { telemetria } from '../dron/vuelo';
import { alternarDron, alternarModoVuelo, cambiarCamara, entrada, useUi } from '../entrada';
import { TACTIL } from '../parametros';
import './dron.css';

/** Marcador en pantalla (OSD) y botones del modo dron. */
export default function MarcadorDron() {
  const modo = useUi((u) => u.modoVuelo), camara = useUi((u) => u.camara);
  const vel = useRef<HTMLElement>(null), alt = useRef<HTMLElement>(null), gas = useRef<HTMLDivElement>(null);
  const horizonte = useRef<HTMLDivElement>(null), aviso = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let f = 0;
    const pintar = () => {
      f = requestAnimationFrame(pintar);
      const t = telemetria;
      if (vel.current) vel.current.textContent = String(Math.round(t.velocidad));
      if (alt.current) alt.current.textContent = String(Math.max(0, Math.round(t.altura)));
      if (gas.current) gas.current.style.height = `${(t.gas + 1) * 50}%`;
      if (horizonte.current) {
        horizonte.current.style.transform = `translateY(${t.horizonte * 50}vh) rotate(${t.alabeo}rad)`;
        horizonte.current.style.visibility = Math.abs(t.horizonte) < 0.9 ? 'visible' : 'hidden';
      }
      if (aviso.current) aviso.current.hidden = !t.estrellado;
    };
    pintar();
    return () => cancelAnimationFrame(f);
  }, []);
  const boton = (texto: string, accion: () => void) => (
    <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); accion(); if (e.detail) e.currentTarget.blur(); }}>
      {texto}
    </button>
  );
  return (
    <>
      <div className="osd" aria-hidden="true">
        <div className="osd-horizonte" ref={horizonte} />
        <div className="osd-mira" />
        <div className="osd-dato izquierda"><strong ref={vel}>0</strong>km/h</div>
        <div className="osd-dato derecha"><strong ref={alt}>0</strong>m</div>
        <div className="osd-gas"><div ref={gas} /></div>
        <div className="osd-aviso" ref={aviso} hidden>¡Estrellado!</div>
      </div>
      <div className="dron-botones">
        {boton(`Modo: ${modo === 'acro' ? 'Acro' : 'Nivelado'}${TACTIL ? '' : ' (T)'}`, alternarModoVuelo)}
        {boton(`Cámara: ${camara}°${TACTIL ? '' : ' (C)'}`, cambiarCamara)}
        {boton(`Reiniciar${TACTIL ? '' : ' (R)'}`, () => { entrada.reiniciar = true; })}
        {boton(`Salir del dron${TACTIL ? '' : ' (F)'}`, alternarDron)}
      </div>
      {!TACTIL && <p className="dron-ayuda">W/S gas · A/D guiñada · Flechas: cabeceo y alabeo · Ratón: {modo === 'acro' ? 'cabeceo y alabeo' : 'guiñada'} · Mayús: a fondo</p>}
    </>
  );
}
