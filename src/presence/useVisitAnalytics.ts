import { useEffect, useRef } from 'react';
import { entrada, getUi, subscribeUi } from '../entrada';
import { newSessionId } from './session';
import type { openPresence } from './client';

const REPORT_MS = 15_000;

export function useVisitAnalytics(connection: ReturnType<typeof openPresence> | undefined, collect: boolean) {
  const visit = useRef<{
    id: string;
    visitDurationMs: number;
    distanceM: number;
    viewedMap: boolean;
    usedDrone: boolean;
    usedCar: boolean;
  } | null>(null);

  useEffect(() => {
    if (!collect || !connection) return;
    const stats = (visit.current ??= {
      id: newSessionId(),
      visitDurationMs: 0,
      distanceM: 0,
      viewedMap: false,
      usedDrone: false,
      usedCar: false,
    });
    let last = performance.now();
    let distance = entrada.metrosEstadisticas;
    let visible = !document.hidden;
    const observeModes = () => {
      const ui = getUi();
      if (!visible || !ui.dentro) return;
      stats.viewedMap ||= ui.mapa;
      stats.usedDrone ||= ui.dron;
      stats.usedCar ||= ui.coche;
    };
    const collectDelta = () => {
      const now = performance.now();
      if (visible) {
        // Un equipo suspendido tampoco aporta tiempo. Acota cada tramo entre pulsos.
        stats.visitDurationMs += Math.min(REPORT_MS + 2_000, now - last);
        stats.distanceM += entrada.metrosEstadisticas - distance;
      }
      last = now;
      distance = entrada.metrosEstadisticas;
    };
    const publish = () =>
      connection.recordAnalytics({
        sessionId: stats.id,
        consent: true,
        visitDurationMs: Math.round(stats.visitDurationMs),
        distanceM: Math.round(stats.distanceM),
        viewedMap: stats.viewedMap,
        usedDrone: stats.usedDrone,
        usedCar: stats.usedCar,
      });
    const tick = () => {
      if (!visible) return;
      collectDelta();
      publish();
    };
    const onVisibilityChange = () => {
      tick();
      visible = !document.hidden;
      entrada.medirPaseo = visible;
      last = performance.now();
      distance = entrada.metrosEstadisticas;
      if (visible) {
        observeModes();
        publish();
      }
    };
    entrada.medirPaseo = visible;
    observeModes();
    tick();
    const unsubscribe = subscribeUi(observeModes);
    const stopConnection = connection.onConnectionChange((connected) => {
      if (connected) tick();
    });
    const interval = window.setInterval(tick, REPORT_MS);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      collectDelta();
      entrada.medirPaseo = false;
      window.clearInterval(interval);
      unsubscribe();
      stopConnection();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [collect, connection]);
}
