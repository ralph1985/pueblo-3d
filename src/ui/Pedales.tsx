import { useCallback, useEffect, useRef, useState } from 'react';
import { entrada } from '../entrada';

type Pedal = 'gas' | 'brake';

/**
 * Pedales del coche radiocontrol: se mantienen pisados con el dedo o con el teclado. El pulgar puede pasar de uno a
 * otro sin levantarse.
 */
export default function Pedales() {
  const gas = useRef<HTMLButtonElement>(null),
    brake = useRef<HTMLButtonElement>(null);
  /** Quién pisa qué: cada dedo y el teclado. */
  const held = useRef(new Map<number | 'key', Pedal>());
  const [pressed, setPressed] = useState({ gas: false, brake: false });

  const apply = useCallback(() => {
    const all = [...held.current.values()];
    entrada.gas = all.includes('gas');
    entrada.freno = all.includes('brake');
    setPressed({ gas: entrada.gas, brake: entrada.freno });
  }, []);
  const press = useCallback(
    (who: number | 'key', pedal: Pedal) => {
      held.current.set(who, pedal);
      apply();
    },
    [apply],
  );
  const release = useCallback(
    (who: number | 'key') => {
      if (held.current.delete(who)) apply();
    },
    [apply],
  );

  useEffect(() => {
    const map = held.current;
    const clear = () => {
      if (!map.size) return;
      map.clear();
      apply();
    };
    const inside = (e: PointerEvent, button: HTMLButtonElement | null) => {
      const r = button!.getBoundingClientRect();
      return Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2) <= r.width / 2;
    };
    const move = (e: PointerEvent) => {
      const now = map.get(e.pointerId);
      if (!now) return;
      // Entre los dos se sigue pisando el último.
      const next = inside(e, gas.current) ? 'gas' : inside(e, brake.current) ? 'brake' : now;
      if (next !== now) press(e.pointerId, next);
    };
    const up = (e: PointerEvent) => release(e.pointerId);
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    addEventListener('blur', clear);
    addEventListener('orientationchange', clear);
    document.addEventListener('visibilitychange', clear);
    return () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      removeEventListener('blur', clear);
      removeEventListener('orientationchange', clear);
      document.removeEventListener('visibilitychange', clear);
      map.clear();
      entrada.gas = entrada.freno = false;
    };
  }, [apply, press, release]);

  const bind = (pedal: Pedal) => {
    const key = (e: React.KeyboardEvent) => e.key === 'Enter' || e.key === ' ';
    return {
      type: 'button' as const,
      'aria-pressed': pressed[pedal],
      onPointerDown: (e: React.PointerEvent) => press(e.pointerId, pedal),
      onKeyDown: (e: React.KeyboardEvent) => key(e) && press('key', pedal),
      onKeyUp: (e: React.KeyboardEvent) => key(e) && release('key'),
      onBlur: () => release('key'),
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    };
  };

  return (
    <div className="pedales">
      <button {...bind('brake')} ref={brake} className="freno" aria-label="Freno y marcha atrás">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
          <path d="M8 12h8" />
        </svg>
      </button>
      <button {...bind('gas')} ref={gas} className="gas" aria-label="Acelerador">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m6 12 6-6 6 6M6 18l6-6 6 6" />
        </svg>
      </button>
    </div>
  );
}
