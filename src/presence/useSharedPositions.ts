import { useEffect } from 'react';
import { entrada, getUi, subscribeUi } from '../entrada';
import type { openPresence } from './client';
import { setSharedPositions } from './positions';

const POSITION_MS = 2_500;

export function useSharedPositions(
  connection: ReturnType<typeof openPresence> | undefined,
  sessionId: string | null,
  share: boolean,
) {
  useEffect(() => {
    if (!share || !connection || !sessionId) return;
    const allowed = () => !document.hidden && !getUi().gpsUsado && getUi().dentro;
    let unsubscribe: (() => void) | undefined;
    const stop = () => {
      if (!unsubscribe) return;
      unsubscribe();
      unsubscribe = undefined;
      setSharedPositions([]);
      connection.hidePosition(sessionId);
    };
    const update = () => {
      if (!allowed()) return stop();
      connection.publishPosition(sessionId, Math.round(entrada.x), Math.round(entrada.z));
      unsubscribe ??= connection.subscribePositions(sessionId, (positions) => {
        if (allowed()) setSharedPositions(positions);
      });
    };
    update();
    const stopWhenUnavailable = subscribeUi(() => {
      if (!allowed()) stop();
    });
    document.addEventListener('visibilitychange', update);
    const interval = window.setInterval(update, POSITION_MS);
    return () => {
      window.clearInterval(interval);
      stopWhenUnavailable();
      document.removeEventListener('visibilitychange', update);
      stop();
    };
  }, [connection, sessionId, share]);
}
