import { useRef, useState } from 'react';
import { SENS_DEDO, entrada, girar, useUi } from '../entrada';

export default function MandosTactiles() {
  const dentro = useUi((u) => u.dentro);
  const dron = useUi((u) => u.dron);
  const guiado = useUi((u) => u.guiado);
  const joy = useRef<{ id: number; x: number; y: number } | null>(null);
  const mira = useRef<{ id: number; x: number; y: number } | null>(null);
  const [pomo, setPomo] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const R = 56;
  const [pomo2, setPomo2] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  if (!dentro) return null;
  const palanca = (o: { x: number; y: number }, e: React.PointerEvent) => {
    let dx = e.clientX - o.x, dy = e.clientY - o.y;
    const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    return { x: o.x, y: o.y, dx, dy };
  };
  const abajo = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    if (!guiado && e.clientX < innerWidth / 2 && !joy.current) {
      joy.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      setPomo({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
    } else if (!mira.current) {
      mira.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      if (dron) setPomo2({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
    }
  };
  const mueve = (e: React.PointerEvent) => {
    const j = joy.current, m = mira.current;
    if (j && e.pointerId === j.id) {
      const p = palanca(j, e);
      entrada.joyX = p.dx / R; entrada.joyY = p.dy / R;
      setPomo(p);
    } else if (m && e.pointerId === m.id) {
      // En el dron, el lado derecho es una segunda palanca en lugar de mirar.
      if (dron) {
        const p = palanca(m, e);
        entrada.joy2X = p.dx / R; entrada.joy2Y = p.dy / R;
        setPomo2(p);
      } else {
        girar(e.clientX - m.x, e.clientY - m.y, SENS_DEDO);
        m.x = e.clientX; m.y = e.clientY;
      }
    }
  };
  const arriba = (e: React.PointerEvent) => {
    if (joy.current?.id === e.pointerId) { joy.current = null; entrada.joyX = entrada.joyY = 0; setPomo(null); }
    if (mira.current?.id === e.pointerId) { mira.current = null; entrada.joy2X = entrada.joy2Y = 0; setPomo2(null); }
  };
  return (
    <div className="tactil" onPointerDown={abajo} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={arriba}>
      {pomo
        ? <div className="joy" style={{ left: pomo.x, top: pomo.y }}><div className="pomo" style={{ transform: `translate(${pomo.dx}px, ${pomo.dy}px)` }} /></div>
        : !guiado && <div className={dron ? 'joy fantasma dron' : 'joy fantasma'}><div className="pomo" /></div>}
      {dron && (pomo2
        ? <div className="joy" style={{ left: pomo2.x, top: pomo2.y }}><div className="pomo" style={{ transform: `translate(${pomo2.dx}px, ${pomo2.dy}px)` }} /></div>
        : <div className="joy fantasma derecho"><div className="pomo" /></div>)}
    </div>
  );
}
