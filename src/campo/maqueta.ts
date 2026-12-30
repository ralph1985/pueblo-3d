import { useEffect, useRef } from 'react';
import { centrarBrujula, entrada, mirada, rumboFiable } from '../entrada';
import type { Datos } from '../datos';
import type { Pueblo } from '../mundo/ensamblar';
import { discardTapClick } from '../ui/tap-click';
import { crearCorrector } from './desvio';
import { getCasa, setCasa } from './estado';
import { largoInicial, muroEn, puntoDe } from './muros';

/** Al alejarse estos metros, la casa elegida a mano se suelta: si no, las fotos siguientes llevarían su referencia. */
const SOLTAR = 12;

export type Escena = { datos: Datos; pueblo: Pueblo };

/**
 * Corrige la posición y, si el rumbo es fiable, averigua la casa que se tiene delante. Un toque en la maqueta elige otra.
 */
export function useMaqueta(escena: Escena | undefined, activo: boolean) {
  const mando = useRef({ tocando: false });
  const corrector = useRef<ReturnType<typeof crearCorrector> | null>(null);
  useEffect(() => {
    if (!escena) return;
    const { paredes, libre } = escena.pueblo;
    const c = crearCorrector({ libre, mover: (x, z, dx, dz) => paredes.mover(x, z, dx, dz, 0.35) });
    corrector.current = c;
    entrada.corregir = (gps, dt) =>
      c.corregir(gps, {
        tocando: mando.current.tocando,
        ejeX: entrada.joyX,
        ejeY: entrada.joyY,
        yaw: entrada.yaw,
        dt,
        precision: entrada.lecturaGps?.precision ?? 0,
      });
    return () => {
      entrada.corregir = null;
      corrector.current = null;
    };
  }, [escena]);
  useEffect(() => {
    if (!activo) return;
    let elegidaEn = { x: 0, z: 0 };
    const mirar = () => {
      if (getCasa().tocada && Math.hypot(entrada.x - elegidaEn.x, entrada.z - elegidaEn.z) > SOLTAR)
        setCasa({ tocada: undefined });
      if (!document.hidden && !getCasa().tocada)
        setCasa({ delante: rumboFiable() ? mirada.leer?.().edificio : undefined });
    };
    const reloj = setInterval(mirar, 400);
    // La capa táctil tapa el lienzo: el toque se reconoce aquí, y solo si no llega a ser un arrastre.
    let toque: { id: number; x: number; y: number; t: number } | null = null;
    const abajo = (e: PointerEvent) => {
      const sobre = (e.target as Element).closest?.('.tactil, .campo-maqueta');
      toque = sobre && e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
    };
    const arriba = (e: PointerEvent) => {
      const q = toque;
      toque = null;
      if (!q || q.id !== e.pointerId || e.timeStamp - q.t > 600 || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 9)
        return;
      const r = document.querySelector('.campo-maqueta')?.getBoundingClientRect();
      if (!r || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
      const visto = mirada.leer?.(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
      if (!visto?.punto) return;
      discardTapClick();
      let [x, , z] = visto.punto;
      const enMuro = getCasa().modo === 'muro';
      if (getCasa().fotoDe) return;
      if (getCasa().modo === 'otro') {
        setCasa({ punto: { x, z } });
        return;
      }
      // Tocar un muro lo elige también desde el modo casa.
      if (visto.tapia || enMuro) {
        const tapias = escena?.datos.tapias ?? [],
          cerca = muroEn(tapias, x, z, visto.tapia ? 1.5 : 0.8);
        // Un muro ya quitado se toca en el suelo: el punto se lleva a su línea para dar con la respuesta.
        if (cerca && !visto.tapia) [x, z] = puntoDe(tapias[cerca.muro], cerca.s);
        setCasa({
          modo: 'muro',
          muro: cerca
            ? { clase: 'tapia', muro: cerca.muro, s: cerca.s, largo: largoInicial(tapias[cerca.muro]), x, z }
            : { clase: visto.tapia ? 'contencion' : null, x, z },
        });
      } else if (visto.edificio) {
        elegidaEn = { x: entrada.x, z: entrada.z };
        setCasa({ tocada: visto.edificio });
      }
    };
    addEventListener('pointerdown', abajo, true);
    addEventListener('pointerup', arriba, true);
    return () => {
      clearInterval(reloj);
      removeEventListener('pointerdown', abajo, true);
      removeEventListener('pointerup', arriba, true);
    };
  }, [activo, escena]);
  const centrar = () => {
    corrector.current?.centrar();
    centrarBrujula();
  };
  /** Al volver a encender el GPS se parte de la lectura, sin la corrección de antes. */
  const olvidar = () => corrector.current?.centrar();
  return { mando, centrar, olvidar };
}
