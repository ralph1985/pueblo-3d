import { useEffect } from 'react';
import { entrada, EYE_HEIGHT, getUi, subscribeUi } from '../entrada';
import type { openPresence } from './client';
import { setSharedPositions, type SharedMode } from './positions';

const POSITION_MS = 2_500;

function sharedMode(): SharedMode {
  const ui = getUi();
  if (ui.dron) return 'drone';
  if (ui.coche) return 'car';
  return ui.aereo ? 'bird' : 'walk';
}

export function useSharedPositions(
  connection: ReturnType<typeof openPresence> | undefined,
  sessionId: string | null,
  share: boolean,
) {
  useEffect(() => {
    if (!share || !connection || !sessionId) return;
    const allowed = () => !document.hidden && !getUi().gpsUsado && getUi().dentro;
    let unsubscribe: (() => void) | undefined;
    let mode = sharedMode();
    let frame = 0;
    const stop = () => {
      if (!unsubscribe) return;
      unsubscribe();
      unsubscribe = undefined;
      setSharedPositions([]);
      connection.hidePosition(sessionId);
    };
    const update = () => {
      if (!allowed()) return stop();
      mode = sharedMode();
      const height = mode === 'bird' || mode === 'drone' ? Math.max(0, Math.round(entrada.altura + EYE_HEIGHT)) : 0;
      // Figures face +Z at rest. The camera, drone and car use -Z as forward.
      const heading = entrada.yaw + Math.PI;
      const yaw = Math.round(Math.atan2(Math.sin(heading), Math.cos(heading)) * 100) / 100;
      connection.publishPosition(sessionId, Math.round(entrada.x), Math.round(entrada.z), { mode, height, yaw });
      unsubscribe ??= connection.subscribePositions(sessionId, (positions) => {
        if (allowed()) setSharedPositions(positions);
      });
    };
    update();
    const stopWhenUnavailable = subscribeUi(() => {
      if (!allowed()) stop();
      else if (sharedMode() !== mode && !frame) {
        // Sample after the player has entered the new mode and updated its position.
        frame = requestAnimationFrame(() => {
          frame = 0;
          update();
        });
      }
    });
    document.addEventListener('visibilitychange', update);
    const interval = window.setInterval(update, POSITION_MS);
    return () => {
      window.clearInterval(interval);
      cancelAnimationFrame(frame);
      stopWhenUnavailable();
      document.removeEventListener('visibilitychange', update);
      stop();
    };
  }, [connection, sessionId, share]);
}
