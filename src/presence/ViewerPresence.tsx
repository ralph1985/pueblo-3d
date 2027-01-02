import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { openPresence } from './client';
import {
  rememberAnalytics,
  rememberPresence,
  rememberSharedPosition,
  remembersAnalytics,
  remembersPresence,
  remembersSharedPosition,
} from '../preferencias';
import { abrirPresencia, cerrarPresencia, getUi, useUi } from '../entrada';
import { TACTIL } from '../parametros';
import Icono from '../ui/Icono';
import './presence-controls.css';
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

export type ViewerPresenceState = ReturnType<typeof useViewerPresence>;

export function PresenceBadge({
  config,
  total,
  joined,
  large,
  onVehicle,
}: {
  config: PresenceConfig;
  total: ViewerPresenceState['total'];
  joined: boolean;
  large: boolean;
  onVehicle: boolean;
}) {
  useEffect(() => {
    if (TACTIL) return;
    const shortcut = (event: KeyboardEvent) => {
      if (event.code !== 'KeyP' || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
      if ((event.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable=true]')) return;
      const ui = getUi();
      if (ui.nota || ui.excluir) return;
      event.preventDefault();
      if (ui.presencia) cerrarPresencia();
      else abrirPresencia();
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  const totalText =
    total === undefined
      ? 'Consultando el contador…'
      : total === null
        ? 'Contador no disponible.'
        : `Hay ${total} ${total === 1 ? config.singular : config.plural} viendo el pueblo`;
  return (
    <button
      type="button"
      aria-label="Vecinos"
      aria-haspopup="dialog"
      aria-keyshortcuts={TACTIL ? undefined : 'P'}
      aria-describedby="presence-count"
      className={`presence-hud${large ? ' presence-hud--large' : ''}${onVehicle ? ' presence-hud--vehicle' : ''}`}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={abrirPresencia}
    >
      <span className="presence-hud-title">
        <Icono nombre="vecinos" />
        {joined ? 'Vecinos' : 'Explora con vecinos'}
        {!TACTIL && <kbd aria-hidden="true">P</kbd>}
      </span>
      <span className="presence-hud-count" id="presence-count">
        {totalText}
      </span>
    </button>
  );
}

export function PresenceInvitation() {
  return (
    <button
      type="button"
      className="presence-invitation"
      aria-haspopup="dialog"
      onClick={(event) => {
        event.stopPropagation();
        abrirPresencia();
      }}
    >
      <Icono nombre="vecinos" /> Explora con otros vecinos
    </button>
  );
}

export function ViewerPresence({
  config,
  joined,
  setParticipation,
  sharing,
  setSharing,
  gpsUsed,
}: ViewerPresenceState & {
  config: PresenceConfig;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="ajustes presence-dialog"
      aria-labelledby="presence-panel-title"
      onCancel={(event) => {
        event.preventDefault();
        cerrarPresencia();
      }}
    >
      <header>
        <h2 id="presence-panel-title">Vecinos en la maqueta</h2>
        <button type="button" className="ajustes-cerrar" aria-label="Cerrar panel de vecinos" onClick={cerrarPresencia}>
          <Icono nombre="cerrar" />
        </button>
      </header>
      <section className="presence" aria-label="Presencia en el pueblo">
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
        <p id="presence-help">Suma al contador mientras ves el pueblo. Recordamos tu elección en este navegador.</p>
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
            : joined
              ? 'Compartid vuestra posición virtual para veros en la maqueta y en el plano. Puedes desmarcarte cuando quieras.'
              : 'Activa «Soy de Palomares» para poder compartir tu posición virtual.'}
        </p>
        <details>
          <summary>Privacidad de Vecinos</summary>
          <p>
            <strong>Contador de presencia.</strong> Convex sirve el total y recibe datos técnicos de la conexión, como
            la IP. Si eliges participar, enviamos un identificador temporal de la sesión mientras tienes el visor
            visible. El identificador se guarda en la pestaña. El registro de presencia caduca tras un minuto sin señal.
            Solo se muestra el total. Tu navegador recuerda tu elección hasta que te desmarcas o borras lo guardado.
          </p>
          <p>
            <strong>Si compartes tu posición en la maqueta.</strong> Convex muestra tu punto anónimo a quienes también
            comparten el suyo. Se conserva temporalmente la posición, la altura, la orientación y el modo de movimiento
            más recientes dentro de la maqueta. Al desactivar la opción o dejar de enviar señales, el punto y la figura
            desaparecen. El navegador recuerda tu elección hasta que te desmarcas o borras lo guardado. Si activas Mi
            ubicación, compartir la posición se pausa durante esa visita.
          </p>
        </details>
      </section>
    </dialog>
  );
}

export function ViewerMeasurement({
  analytics,
  setMeasurement,
}: Pick<ViewerPresenceState, 'analytics' | 'setMeasurement'>) {
  return (
    <section className="presence" aria-label="Medición de la visita">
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
