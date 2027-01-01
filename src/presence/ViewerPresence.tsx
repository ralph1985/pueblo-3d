import { useEffect, useRef, useState } from 'react';
import type { openPresence } from './client';
import { rememberPresence, remembersPresence } from '../preferencias';
import type { PresenceConfig } from './config';

const HEARTBEAT_MS = 20_000;
const SESSION_KEY = 'pueblo-presencia-sesion';

function newSessionId() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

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
  const [joined, setJoined] = useState(() => config !== null && remembersPresence());
  const [total, setTotal] = useState<number | null | undefined>();
  const [connection, setConnection] = useState<ReturnType<typeof openPresence>>();
  const currentConnection = useRef<typeof connection>(undefined);
  const sessionId = useRef<string | null>(null);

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
    const sync = () => {
      const active = remembersPresence();
      if (!active) sessionStorageId(null);
      setJoined(active);
    };
    window.addEventListener('storage', sync);
    return () => {
      cancelled = true;
      currentConnection.current?.close();
      currentConnection.current = undefined;
      window.removeEventListener('storage', sync);
    };
  }, [config, inside]);

  useEffect(() => {
    if (!inside || !joined || !connection || connection !== currentConnection.current) return;
    const id = (sessionId.current ??= sessionStorageId() ?? newSessionId());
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
      sessionId.current = null;
    };
  }, [connection, inside, joined]);

  const setParticipation = (active: boolean) => {
    if (!active) sessionStorageId(null);
    rememberPresence(active);
    setJoined(active);
  };
  return { joined, total, setParticipation };
}

export function ViewerPresence({
  config,
  joined,
  total,
  setParticipation,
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
    </section>
  );
}
