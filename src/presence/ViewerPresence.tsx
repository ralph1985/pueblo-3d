import { useEffect, useRef, useState } from 'react';
import type { openPresence } from './client';
import {
  rememberAnalytics,
  rememberPresence,
  rememberSharedPosition,
  remembersAnalytics,
  remembersPresence,
  remembersSharedPosition,
} from '../preferencias';
import { useUi } from '../entrada';
import { setSharedPositions } from './positions';
import { newSessionId } from './session';
import { useSharedPositions } from './useSharedPositions';
import { useVisitAnalytics } from './useVisitAnalytics';
import type { PresenceConfig } from './config';

const HEARTBEAT_MS = 20_000;
const SESSION_KEY = 'pueblo-presencia-sesion';

function sessionStorageId(id?: string | null) {
  try {
    if (id === null) sessionStorage.removeItem(SESSION_KEY);
    if (id) sessionStorage.setItem(SESSION_KEY, id);
    return sessionStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function useViewerPresence(config: PresenceConfig | null, inside: boolean) {
  const [residentSession, setResidentSession] = useState(() =>
    config && remembersPresence() ? (sessionStorageId() ?? newSessionId()) : null,
  );
  const [share, setShare] = useState(() => config !== null && remembersPresence() && remembersSharedPosition());
  const [analytics, setAnalytics] = useState(() => config !== null && remembersAnalytics());
  const gpsUsed = useUi((u) => u.gpsUsado);
  const [total, setTotal] = useState<number | null | undefined>();
  const [connection, setConnection] = useState<ReturnType<typeof openPresence>>();
  const currentConnection = useRef<typeof connection>(undefined);

  useEffect(() => {
    if (!config || !inside) return;
    let cancelled = false;
    void import('./client')
      .then(({ openPresence }) => {
        if (cancelled) return;
        const client = openPresence(new URL(config.url, location.origin).origin, config.municipalityId, setTotal);
        currentConnection.current = client;
        setConnection(client);
      })
      .catch(() => {
        if (!cancelled) setTotal(null);
      });
    return () => {
      cancelled = true;
      currentConnection.current?.close();
      currentConnection.current = undefined;
    };
  }, [config, inside]);

  useEffect(() => {
    if (!config) return;
    const sync = () => {
      const active = remembersPresence();
      const wantsSharing = active && remembersSharedPosition();
      if (!active) sessionStorageId(null);
      if (!wantsSharing) setSharedPositions([]);
      setShare(wantsSharing);
      setResidentSession((current) => (active ? (current ?? sessionStorageId() ?? newSessionId()) : null));
      setAnalytics(remembersAnalytics());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [config]);

  useEffect(() => {
    if (!inside || !residentSession || !connection || connection !== currentConnection.current) return;
    const id = residentSession;
    sessionStorageId(id);
    const update = () => {
      if (document.visibilityState === 'visible') connection.heartbeat(id);
    };
    const remove = () => connection.leave(id);
    const visibilityChanged = () => {
      if (document.visibilityState === 'visible') update();
      else remove();
    };
    update();
    const interval = window.setInterval(update, HEARTBEAT_MS);
    document.addEventListener('visibilitychange', visibilityChanged);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', visibilityChanged);
      if (currentConnection.current === connection) remove();
    };
  }, [connection, inside, residentSession]);

  const joined = residentSession !== null;
  const sharing = share && joined;
  useSharedPositions(inside ? connection : undefined, residentSession, sharing && !gpsUsed);
  useVisitAnalytics(connection, inside && analytics);

  const setSharing = (active: boolean) => {
    rememberSharedPosition(active);
    if (!active) setSharedPositions([]);
    setShare(active);
  };
  const setParticipation = (active: boolean) => {
    if (!active) {
      sessionStorageId(null);
      setSharing(false);
    }
    rememberPresence(active);
    setResidentSession((current) => (active ? (current ?? newSessionId()) : null));
  };
  const setMeasurement = (active: boolean) => {
    rememberAnalytics(active);
    setAnalytics(active);
  };
  return { joined, total, setParticipation, sharing, setSharing, gpsUsed, analytics, setMeasurement, connection };
}

export function ViewerPresence({
  config,
  joined,
  total,
  setParticipation,
  sharing,
  setSharing,
  gpsUsed,
  analytics,
  setMeasurement,
}: ReturnType<typeof useViewerPresence> & {
  config: PresenceConfig;
}) {
  const totalText =
    total === undefined
      ? 'Consultando el contador…'
      : total === null
        ? 'Contador no disponible.'
        : `Hay ${total} ${total === 1 ? config.singular : config.plural} viendo el pueblo`;
  return (
    <section className="presence" aria-label="Presencia en el pueblo">
      <p>{totalText}</p>
      <button
        type="button"
        role="switch"
        aria-checked={joined}
        aria-describedby="presence-help"
        onClick={() => setParticipation(!joined)}
      >
        {config.join}
        <i aria-hidden="true" />
      </button>
      <p id="presence-help">
        Si lo activas, sumas al contador mientras ves el pueblo. Recordamos tu elección en este navegador. Puedes
        desmarcarte cuando quieras.
      </p>
      <button
        type="button"
        role="switch"
        aria-checked={sharing}
        aria-describedby="sharing-help"
        disabled={!joined}
        onClick={() => setSharing(!sharing)}
      >
        Compartir mi posición en la maqueta
        <i aria-hidden="true" />
      </button>
      <p id="sharing-help">
        {gpsUsed
          ? 'Has usado Mi ubicación. Compartir la posición virtual queda en pausa hasta que recargues el visor.'
          : 'Márcate como vecino y comparte tu posición virtual. Verás a quienes también la comparten en la maqueta y en el plano. El navegador recuerda tu elección al volver.'}
      </p>
      <button
        type="button"
        role="switch"
        aria-checked={analytics}
        aria-describedby="measurement-help"
        onClick={() => setMeasurement(!analytics)}
      >
        Contribuir a las estadísticas
        <i aria-hidden="true" />
      </button>
      <p id="measurement-help">
        Guarda tu elección y suma de forma voluntaria la visita, el tiempo, los metros a pie y el uso del plano, el dron
        y el coche al total público.
      </p>
    </section>
  );
}
