import { useEffect, useRef } from 'react';
import { entrada, getUi, girarDedo, setUi, useUi } from '../entrada';
import { recordarMira, sabeMirar } from '../preferencias';
import { ANDAR, palanca } from './joystick';
import { CAMPO } from '../parametros';
import Pedales from './Pedales';
import './coche.css';

/** Botones que siguen funcionando con un toque, pero desde los que también se puede empezar a arrastrar. */
const BOTONES = '.boton-mando, .mapa:not(.grande), .creditos:not(.abierto)';
const UMBRAL = 9,
  MARGEN = 64,
  /** Recorrido del volante del coche a cada lado, y lo que hace falta a los lados para que quepa entero. */
  GIRO = 76,
  MARGEN_VOLANTE = 104;
type Dedo = { id: number; x: number; y: number };

/**
 * Adaptado de la versión 2 de Pueblo 3D, © noentiendox.
 *
 * A la izquierda, un joystick que aparece bajo el dedo; a la derecha se mira arrastrando o, en el dron,
 * hay otro joystick. Escucha en toda la ventana y se suelta al abrir algo encima, girar el móvil o
 * cambiar de aplicación, para que ningún mando se quede pulsado.
 */
export default function MandosTactiles() {
  const dentro = useUi((u) => u.dentro),
    dron = useUi((u) => u.dron),
    coche = useUi((u) => u.coche),
    guiado = useUi((u) => u.guiado),
    panel = useUi((u) => u.panel);
  const tapado = useUi((u) => u.mapa || u.nota || u.presencia);
  const volante = useRef<HTMLDivElement>(null);
  const izquierdo = useRef<HTMLDivElement>(null),
    derecho = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!dentro || tapado) return;
    let mueve: Dedo | null = null,
      mira: Dedo | null = null,
      mirado = 0;
    const espera = new Map<number, Dedo>();
    entrada.sabeMirar ||= sabeMirar();

    const pintar = (aro: HTMLDivElement | null, d: Dedo | null, dx = 0, dy = 0, corre = false) => {
      if (!aro) return;
      aro.classList.toggle('fantasma', !d);
      aro.classList.toggle('corre', corre);
      aro.style.left = d ? `${d.x}px` : '';
      aro.style.top = d ? `${d.y}px` : '';
      (aro.firstElementChild as HTMLElement).style.transform = d ? `translate(${dx}px, ${dy}px)` : '';
    };
    const soltarMueve = () => {
      mueve = null;
      entrada.joyX = entrada.joyY = 0;
      pintar(izquierdo.current, null);
      pintar(volante.current, null);
    };
    const soltarMira = () => {
      mira = null;
      entrada.mirando = false;
      entrada.joy2X = entrada.joy2Y = 0;
      pintar(derecho.current, null);
    };
    const soltar = () => {
      espera.clear();
      soltarMueve();
      soltarMira();
    };

    const mover = (x: number, y: number) => {
      if (coche) {
        // Volante: solo cuenta lo horizontal, y el centro acompaña al dedo que se pasa del tope.
        const dx = Math.max(-GIRO, Math.min(GIRO, x - mueve!.x));
        mueve!.x = x - dx;
        entrada.joyX = dx / GIRO;
        pintar(volante.current, mueve, dx);
        return;
      }
      const p = palanca(mueve!.x, mueve!.y, x, y, !dron);
      mueve!.x = p.x;
      mueve!.y = p.y;
      entrada.joyX = p.ejeX;
      entrada.joyY = p.ejeY;
      const corre = !dron && Math.hypot(p.ejeX, p.ejeY) > ANDAR + 0.1;
      pintar(izquierdo.current, mueve, p.dx, p.dy, corre);
    };
    const mirar = (x: number, y: number) => {
      const d = mira!;
      if (dron) {
        // el lado derecho es una segunda palanca
        const p = palanca(d.x, d.y, x, y, false);
        entrada.joy2X = p.ejeX;
        entrada.joy2Y = p.ejeY;
        pintar(derecho.current, d, p.dx, p.dy);
        return;
      }
      girarDedo(x - d.x, y - d.y);
      // Quien mira con el otro dedo no necesita la ayuda de un solo pulgar.
      if (!entrada.sabeMirar && (mirado += Math.hypot(x - d.x, y - d.y)) > 60) {
        entrada.sabeMirar = true;
        mirado = 0;
        recordarMira();
      }
      d.x = x;
      d.y = y;
    };
    const coger = (id: number, x: number, y: number) => {
      // El modo campo trae su propia palanca: aquí solo se mira.
      if (!guiado && !CAMPO && x < innerWidth / 2 && !mueve) {
        // Cerca del borde, el aro se mete hacia dentro para que quepa entero.
        if (dron) mueve = { id, x, y };
        else {
          const margen = coche ? MARGEN_VOLANTE : MARGEN;
          mueve = { id, x: Math.max(margen, x), y: Math.min(innerHeight - MARGEN, Math.max(MARGEN, y)) };
        }
        mover(x, y);
      } else if (!mira && !coche) {
        // En el coche la derecha es de los pedales.
        mira = { id, x, y };
        entrada.mirando = true;
        if (dron) pintar(derecho.current, mira);
      }
    };

    const abajo = (e: PointerEvent) => {
      if (e.isPrimary) soltar(); // no hay otro dedo puesto: lo que quedara, fuera
      const t = e.target as Element;
      if (t.closest('.pedales')) return; // los pedales se atienden solos
      if (t.closest(BOTONES)) espera.set(e.pointerId, { id: e.pointerId, x: e.clientX, y: e.clientY });
      else if (t.closest('.tactil')) coger(e.pointerId, e.clientX, e.clientY);
    };
    const arrastrar = (e: PointerEvent) => {
      const q = espera.get(e.pointerId);
      if (q && Math.hypot(e.clientX - q.x, e.clientY - q.y) > UMBRAL) {
        espera.delete(e.pointerId);
        coger(q.id, q.x, q.y);
        // El botón de debajo no se pulsa al levantar este dedo.
        const no = (c: Event) => {
          c.stopPropagation();
          c.preventDefault();
        };
        const quitar = () => removeEventListener('click', no, true);
        const fin = (f: PointerEvent) => {
          if (f.pointerId !== q.id) return;
          removeEventListener('pointerup', fin);
          removeEventListener('pointercancel', fin);
          setTimeout(quitar, 60);
        };
        addEventListener('click', no, true);
        addEventListener('pointerup', fin);
        addEventListener('pointercancel', fin);
      }
      if (mueve?.id === e.pointerId) mover(e.clientX, e.clientY);
      else if (mira?.id === e.pointerId) mirar(e.clientX, e.clientY);
    };
    const arriba = (e: PointerEvent) => {
      espera.delete(e.pointerId);
      if (mueve?.id === e.pointerId) soltarMueve();
      if (mira?.id === e.pointerId) soltarMira();
    };
    const ocultar = () => {
      if (document.hidden) soltar();
    };
    const no = (e: Event) => e.preventDefault(); // Safari amplía con dos dedos aunque se le pida que no

    addEventListener('pointerdown', abajo, true); // antes de que los botones detengan el suyo
    addEventListener('pointermove', arrastrar);
    addEventListener('pointerup', arriba);
    addEventListener('pointercancel', arriba);
    addEventListener('blur', soltar);
    addEventListener('orientationchange', soltar);
    document.addEventListener('visibilitychange', ocultar);
    document.addEventListener('gesturestart', no);
    return () => {
      soltar();
      removeEventListener('pointerdown', abajo, true);
      removeEventListener('pointermove', arrastrar);
      removeEventListener('pointerup', arriba);
      removeEventListener('pointercancel', arriba);
      removeEventListener('blur', soltar);
      removeEventListener('orientationchange', soltar);
      document.removeEventListener('visibilitychange', ocultar);
      document.removeEventListener('gesturestart', no);
    };
  }, [dentro, tapado, dron, coche, guiado, panel]);

  // «Atrás», fácil de hacer sin querer desde el borde: cierra lo abierto o vuelve a la portada.
  useEffect(() => {
    if (!dentro) return;
    if (!history.state?.paseo) history.pushState({ paseo: true }, '');
    const atras = () => {
      const u = getUi();
      if (u.presencia) {
        setUi({ presencia: false });
        history.pushState({ paseo: true }, '');
      } else if (u.mapa || u.nota || u.panel || u.excluir) {
        setUi({ mapa: false, nota: false, panel: false, excluir: false });
        history.pushState({ paseo: true }, '');
      } else setUi({ dentro: false });
    };
    addEventListener('popstate', atras);
    return () => removeEventListener('popstate', atras);
  }, [dentro]);

  if (!dentro) return null;
  return (
    <div className={coche ? 'tactil con-coche' : 'tactil'}>
      {coche ? (
        <div className="volante fantasma" ref={volante} hidden={guiado}>
          <div className="pomo" />
        </div>
      ) : (
        <div className={dron ? 'joy fantasma dron' : 'joy fantasma'} ref={izquierdo} hidden={guiado || CAMPO}>
          <div className="pomo" />
        </div>
      )}
      {dron && (
        <div className="joy fantasma derecho" ref={derecho}>
          <div className="pomo" />
        </div>
      )}
      {coche && !tapado && !panel && <Pedales />}
    </div>
  );
}
