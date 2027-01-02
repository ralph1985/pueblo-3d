import { useEffect } from 'react';
import { SENS_RATON, capturarRaton, cerrarPanel, getUi, girar, setUi, useUi, ventanaAbierta } from '../entrada';

export default function RatonEscritorio() {
  const dentro = useUi((u) => u.dentro),
    raton = useUi((u) => u.raton),
    ventana = useUi((u) => u.nota || u.panel || u.presencia || u.excluir),
    coche = useUi((u) => u.coche);
  useEffect(() => {
    const mover = (e: MouseEvent) => {
      if (document.pointerLockElement) girar(e.movementX, e.movementY, SENS_RATON);
    };
    const cambio = () => {
      const capturado = !!document.pointerLockElement;
      setUi({ raton: capturado });
      if (!capturado && !ventanaAbierta()) setUi({ dentro: false });
    };
    const clic = (e: MouseEvent) => {
      if (!(e.target as Element | null)?.matches?.('canvas[data-engine]') || !getUi().dentro) return;
      if (getUi().panel) cerrarPanel(); // un clic en la escena vuelve al paseo
      if (!ventanaAbierta()) capturarRaton();
    };
    addEventListener('mousemove', mover);
    addEventListener('mousedown', clic);
    document.addEventListener('pointerlockchange', cambio);
    return () => {
      removeEventListener('mousemove', mover);
      removeEventListener('mousedown', clic);
      document.removeEventListener('pointerlockchange', cambio);
    };
  }, []);
  // En el coche no se mira con el ratón: el aviso solo lo taparía.
  if (!dentro || raton || ventana || coche) return null;
  return <div className="aviso-raton">Haz clic para mirar</div>;
}
