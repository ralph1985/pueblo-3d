import { useCallback, useEffect, useRef } from 'react';
import { entrada, useUi } from '../entrada';
import { palanca, R } from './joystick';

/** Palanca fija. Con GPS corrige la posición; sin él, anda. */
export default function Palanca({ mando }: { mando: React.RefObject<{ tocando: boolean }> }) {
  const guiado = useUi((u) => u.guiado);
  const pomo = useRef<HTMLDivElement>(null);
  const dedo = useRef<number | null>(null);
  const mover = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const p = palanca(r.left + r.width / 2, r.top + r.height / 2, e.clientX, e.clientY, false);
    entrada.joyX = p.ejeX;
    entrada.joyY = p.ejeY;
    pomo.current!.style.transform = `translate(${(p.dx * 34) / R}px, ${(p.dy * 34) / R}px)`;
  };
  const soltar = useCallback(() => {
    if (dedo.current === null) return;
    dedo.current = null;
    mando.current.tocando = false;
    entrada.joyX = entrada.joyY = 0;
    if (pomo.current) pomo.current.style.transform = '';
  }, [mando]);
  useEffect(() => {
    addEventListener('blur', soltar);
    addEventListener('orientationchange', soltar);
    document.addEventListener('visibilitychange', soltar);
    return () => {
      soltar();
      removeEventListener('blur', soltar);
      removeEventListener('orientationchange', soltar);
      document.removeEventListener('visibilitychange', soltar);
    };
  }, [soltar]);
  return (
    <div
      className="campo-palanca"
      role="group"
      aria-label={guiado ? 'Corregir la posición' : 'Andar'}
      onPointerDown={(e) => {
        if (dedo.current !== null) return;
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        dedo.current = e.pointerId;
        mando.current.tocando = true;
        mover(e);
      }}
      onPointerMove={(e) => {
        if (e.pointerId === dedo.current) mover(e);
      }}
      onPointerUp={soltar}
      onPointerCancel={soltar}
      onLostPointerCapture={soltar}
    >
      <div className="pomo" ref={pomo} />
      <span>{guiado ? 'Posición' : 'Andar'}</span>
    </div>
  );
}
