import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { EFECTOS, getAjustes, setAjustes, useAjustes, type Calidad, type Efecto } from '../ajustes';
import type { ChristmasMode } from '../christmas/season';
import {
  INCLINACIONES,
  abrirExcluir,
  alternarAereo,
  alternarBrujula,
  alternarCoche,
  alternarDron,
  alternarGps,
  alternarModoVuelo,
  alternarRapido,
  alternarVista,
  cerrarPanel,
  setUi,
  useUi,
  verTutorial,
  volverALaCalle,
} from '../entrada';
import { cieloDelDia, horaLocal } from '../mundo/hora';
import { CAMPO, TACTIL } from '../parametros';
import type { Datos } from '../datos';
import { WEATHER_OPTIONS } from '../weather/conditions';
import { BRUJULA, texto } from './Avisos';
import { TEMA } from './tema';
import Creditos, { ForecastCredit } from './Creditos';
import type { useForecast } from '../weather/useForecast';
import Icono, { type NombreIcono } from './Icono';
import Novedades from './Novedades';
import Privacidad from './Privacidad';
import { ViewerPresence, useViewerPresence } from '../presence/ViewerPresence';
import PresenceStats, { type PresenceStatsData } from '../presence/PresenceStats';
import type { AnalyticsSummary } from '../presence/client';
import type { PresenceConfig } from '../presence/config';
import './ajustes.css';

// El suavizado de bordes se decide al crear el lienzo, con la calidad de partida.
declare const __VERSION__: string;
declare const __PRESENCE__: PresenceConfig | null;
const PRESENCE = CAMPO ? null : __PRESENCE__;

const SIN_SUAVIZADO = getAjustes().calidad === 'baja';
const CALIDADES: [Calidad, string][] = [
  ['automatica', 'Automática'],
  ['normal', 'Alta'],
  ['baja', 'Ligera'],
];
const NAVIDAD: [ChristmasMode, string][] = [
  ['automatica', 'Automática'],
  ['siempre', 'Siempre'],
  ['nunca', 'Nunca'],
];
const NOMBRES: Record<Efecto, string> = {
  sombras: 'Sombras',
  oclusion: 'Sombra en los rincones',
  hierba: 'Hierba',
  nubes: 'Nubes',
  relieve: 'Relieve en paredes y suelo',
  reflejos: 'Reflejos en las ventanas',
  precipitacion: 'Precipitación',
  superficies: 'Superficies del tiempo',
};
const atajo = (tecla: string) => (TACTIL ? null : <kbd> ({tecla})</kbd>);
const reloj = (h: number) =>
  `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h * 60) % 60)).padStart(2, '0')}`;

type Lugar = { lat: number; lon: number };
type ForecastStatus = ReturnType<typeof useForecast>['status'];
type Props = Lugar & { atribucion: Datos['attribution']; forecastStatus: ForecastStatus };
/** Apartados largos, que ocupan el panel entero. */
const HOJAS = { estadisticas: 'Estadísticas de la maqueta', novedades: 'Novedades', creditos: 'Créditos' };
type Hoja = keyof typeof HOJAS;

export default function Ajustes(props: Props) {
  const abierto = useUi((u) => u.panel && u.dentro);
  const inside = useUi((u) => u.dentro && u.cargado);
  const presence = useViewerPresence(PRESENCE, inside);
  return abierto ? <Panel {...props} presence={PRESENCE && { ...presence, config: PRESENCE }} /> : null;
}

function ViewerStats({
  connection,
  unavailable,
}: {
  connection: ReturnType<typeof useViewerPresence>['connection'];
  unavailable: boolean;
}) {
  const [summary, setSummary] = useState<AnalyticsSummary | null | undefined>();
  useEffect(() => connection?.subscribeSummary(setSummary), [connection]);
  if (summary === null || unavailable) return <PresenceStats status="error" />;
  if (!summary) return <PresenceStats status="loading" />;
  const { visits, viewingTimeMs, distanceM, mapViews, droneUses, carUses } = summary.allTime;
  if (!visits) return <PresenceStats status="empty" />;
  const data: PresenceStatsData = {
    visits,
    totalDurationSeconds: viewingTimeMs / 1000,
    averageDurationSeconds: viewingTimeMs / (1000 * visits),
    walkedMeters: distanceM,
    visitsWithMap: mapViews,
    visitsWithDrone: droneUses,
    visitsWithCar: carUses,
    dailyActivity: summary.daily.map(({ day, visits }) => ({ date: day, visits })),
  };
  return <PresenceStats status="ready" data={data} />;
}

/** Opción de una fila en la que solo hay una elegida. */
function Opcion({
  elegida,
  alElegir,
  icono,
  children,
}: {
  elegida: boolean;
  alElegir: () => void;
  icono?: NombreIcono;
  children: React.ReactNode;
}) {
  return (
    <button type="button" aria-pressed={elegida} onClick={alElegir}>
      {icono && <Icono nombre={icono} />}
      {children}
    </button>
  );
}

function Interruptor({
  activo,
  alCambiar,
  deshabilitado,
  icono,
  children,
}: {
  activo: boolean;
  alCambiar: () => void;
  deshabilitado?: boolean;
  icono?: NombreIcono;
  children: React.ReactNode;
}) {
  return (
    <button type="button" role="switch" aria-checked={activo} disabled={deshabilitado} onClick={alCambiar}>
      {icono && <Icono nombre={icono} />}
      {children}
      {!icono && <i aria-hidden="true" />}
    </button>
  );
}

function Panel({
  atribucion,
  forecastStatus,
  presence,
  ...lugar
}: Props & {
  presence: React.ComponentProps<typeof ViewerPresence> | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hoja, setHoja] = useState<Hoja | null>(null);
  const anterior = useRef<Hoja | null>(null);
  // Al entrar en un apartado el foco va a «Volver»; al volver, al botón que lo abrió.
  useLayoutEffect(() => {
    const destino = hoja ? '.ajustes-volver' : anterior.current && `[data-hoja="${anterior.current}"]`;
    if (destino) ref.current!.querySelector<HTMLElement>(destino)?.focus();
    anterior.current = hoja;
  }, [hoja]);
  useLayoutEffect(() => {
    const panel = ref.current!;
    panel.focus();
    return () => {
      if (panel.contains(document.activeElement)) document.querySelector<HTMLElement>('.boton-ajustes')?.focus();
    };
  }, []);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (hoja) setHoja(null);
      else cerrarPanel();
    };
    addEventListener('keydown', escape);
    return () => removeEventListener('keydown', escape);
  }, [hoja]);
  return (
    <div
      className={hoja ? 'ajustes en-hoja' : 'ajustes'}
      ref={ref}
      role="dialog"
      aria-label={hoja === 'estadisticas' ? HOJAS.estadisticas : 'Ajustes'}
      tabIndex={-1}
      // En las casillas y deslizadores los atajos generales no actúan: la O se atiende aquí.
      onKeyDown={(e) => {
        if (e.code === 'KeyO' && (e.target as Element).tagName === 'INPUT') cerrarPanel();
      }}
    >
      <header>
        {hoja && (
          <button
            type="button"
            className="ajustes-volver"
            aria-label="Volver a los ajustes"
            onClick={() => setHoja(null)}
          >
            <Icono nombre="siguiente" />
          </button>
        )}
        <h2>{hoja ? HOJAS[hoja] : 'Ajustes'}</h2>
        <button type="button" className="ajustes-cerrar" aria-label="Cerrar ajustes" onClick={cerrarPanel}>
          <Icono nombre="cerrar" />
        </button>
      </header>
      {hoja && (
        <div className="ajustes-cuerpo" key={hoja}>
          {hoja === 'estadisticas' ? (
            <ViewerStats connection={presence?.connection} unavailable={presence?.total === null} />
          ) : hoja === 'novedades' ? (
            <Novedades />
          ) : (
            <Creditos atribucion={atribucion} />
          )}
        </div>
      )}
      {/* Oculto y no desmontado: así conserva lo desplegado. */}
      <div className="ajustes-cuerpo" hidden={hoja !== null}>
        <Moverse />
        <Dron />
        <Coche />
        <Hora {...lugar} />
        <Tiempo forecastStatus={forecastStatus} />
        <Navidad />
        <Imagen />
        <button type="button" className="ajustes-enlace" onClick={verTutorial}>
          <Icono nombre="ayuda" />
          Ver tutorial
        </button>
        <Fotografiar />
        <button type="button" className="ajustes-enlace ajustes-hoja ajustes-fuera" onClick={abrirExcluir}>
          No quiero que salga mi casa
          <Icono nombre="siguiente" />
        </button>
        {presence && <ViewerPresence {...presence} />}
        <Privacidad
          clearPresence={
            presence
              ? () => {
                  presence.setParticipation(false);
                  presence.setMeasurement(false);
                }
              : undefined
          }
        />
        {TEMA?.web && (
          <a className="ajustes-enlace ajustes-hoja ajustes-fuera" href={TEMA.web.url}>
            {TEMA.web.nombre}
            <Icono nombre="siguiente" />
          </a>
        )}
        {(Object.keys(HOJAS) as Hoja[])
          .filter((h) => h !== 'estadisticas' || presence)
          .map((h) => (
            <button
              key={h}
              type="button"
              className="ajustes-enlace ajustes-hoja"
              data-hoja={h}
              onClick={() => setHoja(h)}
            >
              {HOJAS[h]}
              <Icono nombre="siguiente" />
            </button>
          ))}
        <p className="ajustes-version">Versión {__VERSION__}</p>
      </div>
    </div>
  );
}

/** La entrada al modo campo, solo donde se puede usar: táctil, con cámara y en un contexto seguro. */
function Fotografiar() {
  const [hay, setHay] = useState(false);
  useEffect(() => {
    if (CAMPO || !TACTIL || !window.isSecureContext || !navigator.mediaDevices?.getUserMedia) return;
    navigator.mediaDevices.enumerateDevices().then(
      (d) => setHay(d.some((x) => x.kind === 'videoinput')),
      () => {},
    );
  }, []);
  if (!hay) return null;
  const url = new URL(location.href);
  url.searchParams.set('campo', '1');
  url.searchParams.delete('inspector');
  return (
    <a className="ajustes-enlace ajustes-hoja ajustes-fuera" href={url.href}>
      Fotografiar casas
      <Icono nombre="siguiente" />
    </a>
  );
}

function Moverse() {
  const aereo = useUi((u) => u.aereo),
    dron = useUi((u) => u.dron),
    coche = useUi((u) => u.coche),
    rapido = useUi((u) => u.rapido),
    guiado = useUi((u) => u.guiado);
  const gps = useUi((u) => u.gps),
    brujula = useUi((u) => u.brujula);
  const conGps = gps !== null && !['denegado', 'sin-https', 'sin-soporte'].includes(gps.estado);
  const conBrujula = brujula === 'buscando' || brujula === 'activa' || brujula === 'sin-norte';
  const elegir = (cambiar: () => void) => () => {
    cambiar();
    cerrarPanel();
  };
  return (
    <section aria-label="Moverse">
      <div className="ajustes-fila" role="group" aria-label="Modo">
        <Opcion icono="andar" elegida={!aereo && !dron && !coche} alElegir={elegir(volverALaCalle)}>
          A pie
        </Opcion>
        <Opcion
          icono="aerea"
          elegida={aereo}
          alElegir={elegir(() => {
            if (!aereo) alternarAereo();
          })}
        >
          Vista aérea{atajo('V')}
        </Opcion>
        <Opcion
          icono="dron"
          elegida={dron}
          alElegir={elegir(() => {
            if (!dron) alternarDron();
          })}
        >
          Dron{atajo('F')}
        </Opcion>
      </div>
      {!CAMPO && (
        <div className="ajustes-fila">
          <Opcion
            icono="coche"
            elegida={coche}
            alElegir={elegir(() => {
              if (!coche) alternarCoche();
            })}
          >
            Coche radiocontrol{atajo('K')}
          </Opcion>
        </div>
      )}
      <div className="ajustes-fila">
        <Interruptor icono="correr" activo={rapido} deshabilitado={guiado || dron || coche} alCambiar={alternarRapido}>
          Correr{!dron && !coche && atajo('R')}
        </Interruptor>
        {/* Los permisos se piden dentro del propio gesto: se llama sin intermediarios. */}
        <Interruptor icono="ubicacion" activo={conGps} alCambiar={alternarGps}>
          Mi ubicación{atajo('G')}
        </Interruptor>
        {TACTIL && (
          <Interruptor icono="brujula" activo={conBrujula} alCambiar={alternarBrujula}>
            Brújula
          </Interruptor>
        )}
      </div>
      {/* En apaisado el panel tapa el aviso: el fallo se explica aquí. */}
      {gps && !conGps && <p>{texto(gps)}</p>}
      {brujula && !conBrujula && <p>{BRUJULA[brujula]}</p>}
    </section>
  );
}

function Dron() {
  const dron = useUi((u) => u.dron),
    modo = useUi((u) => u.modoVuelo),
    camara = useUi((u) => u.camara),
    vista = useUi((u) => u.vista);
  if (!dron) return null;
  return (
    <section aria-label="Dron">
      <h3>Vuelo{atajo('T')}</h3>
      <div className="ajustes-tira" role="group" aria-label="Modo de vuelo">
        {(['nivelado', 'acro'] as const).map((m) => (
          <Opcion
            key={m}
            elegida={modo === m}
            alElegir={() => {
              if (modo !== m) alternarModoVuelo();
            }}
          >
            {m === 'acro' ? 'Acro' : 'Nivelado'}
          </Opcion>
        ))}
      </div>
      <h3>Vista{atajo('X')}</h3>
      <div className="ajustes-tira" role="group" aria-label="Vista">
        {(['dentro', 'fuera'] as const).map((v) => (
          <Opcion
            key={v}
            elegida={vista === v}
            alElegir={() => {
              if (vista !== v) alternarVista();
            }}
          >
            {v === 'dentro' ? 'Desde el dron' : 'Desde fuera'}
          </Opcion>
        ))}
      </div>
      {/* La inclinación es de la cámara de a bordo. */}
      {vista === 'dentro' && (
        <>
          <h3>Cámara{atajo('C')}</h3>
          <div className="ajustes-tira" role="group" aria-label="Inclinación de la cámara">
            {INCLINACIONES.map((g) => (
              <Opcion key={g} elegida={camara === g} alElegir={() => setUi({ camara: g })}>
                {g}°
              </Opcion>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function Coche() {
  const coche = useUi((u) => u.coche),
    vista = useUi((u) => u.vistaCoche);
  if (!coche) return null;
  return (
    <section aria-label="Coche radiocontrol">
      <h3>Vista{atajo('X')}</h3>
      <div className="ajustes-tira" role="group" aria-label="Vista">
        {(['fuera', 'dentro'] as const).map((v) => (
          <Opcion
            key={v}
            elegida={vista === v}
            alElegir={() => {
              if (vista !== v) alternarVista();
            }}
          >
            {v === 'dentro' ? 'Desde el coche' : 'Desde fuera'}
          </Opcion>
        ))}
      </div>
    </section>
  );
}

function Hora({ lat, lon }: Lugar) {
  // La barra enseña el cielo de hoy en el pueblo, con su amanecer y su atardecer.
  const cielo = useMemo(() => `linear-gradient(90deg, ${cieloDelDia(Date.now(), lat, lon).join()})`, [lat, lon]);
  const hora = useAjustes((a) => a.hora);
  const visible = hora ?? horaLocal(Date.now());
  return (
    <section aria-labelledby="ajustes-hora">
      <h3 id="ajustes-hora">
        Hora <output aria-hidden="true">{reloj(visible)}</output>
      </h3>
      <div className="ajustes-hora" style={{ '--cielo': cielo } as React.CSSProperties}>
        <input
          type="range"
          min={0}
          max={23.75}
          step={0.25}
          value={visible}
          aria-label="Hora"
          aria-valuetext={hora === null ? `Ahora, ${reloj(visible)}` : reloj(hora)}
          onChange={(e) => setAjustes({ hora: Number(e.target.value) })}
        />
        <Opcion icono="hora" elegida={hora === null} alElegir={() => setAjustes({ hora: null })}>
          Ahora
        </Opcion>
      </div>
    </section>
  );
}

function Tiempo({ forecastStatus }: { forecastStatus: ForecastStatus }) {
  const tiempo = useAjustes((a) => a.tiempo);
  return (
    <section aria-labelledby="ajustes-tiempo">
      <h3 id="ajustes-tiempo">Cielo</h3>
      <div className="ajustes-tira ajustes-tira-cielo" role="group" aria-label="Cielo">
        <Opcion elegida={tiempo === null} alElegir={() => setAjustes({ tiempo: null })}>
          Previsión
        </Opcion>
        <Opcion elegida={tiempo === 'decorativo'} alElegir={() => setAjustes({ tiempo: 'decorativo' })}>
          Decorativo
        </Opcion>
        {WEATHER_OPTIONS.map((opcion) => (
          <Opcion
            key={opcion.value}
            elegida={tiempo === opcion.value}
            alElegir={() => setAjustes({ tiempo: opcion.value })}
          >
            {opcion.label}
          </Opcion>
        ))}
      </div>
      {tiempo === null && (
        <>
          {forecastStatus === 'loading' && <p role="status">Consultando previsión…</p>}
          {forecastStatus === 'unavailable' && <p role="status">Previsión no disponible</p>}
          {forecastStatus === 'ready' && <ForecastCredit />}
        </>
      )}
    </section>
  );
}

function Navidad() {
  const navidad = useAjustes((a) => a.navidad);
  return (
    <section aria-labelledby="ajustes-navidad">
      <h3 id="ajustes-navidad">Navidad</h3>
      <div className="ajustes-tira" role="group" aria-label="Decoración de Navidad">
        {NAVIDAD.map(([modo, nombre]) => (
          <Opcion key={modo} elegida={navidad === modo} alElegir={() => setAjustes({ navidad: modo })}>
            {nombre}
          </Opcion>
        ))}
      </div>
      <p>En automática, la decoración sale del 8 de diciembre al 6 de enero.</p>
    </section>
  );
}

function Imagen() {
  const calidad = useAjustes((a) => a.calidad),
    efectos = useAjustes((a) => a.efectos);
  const baja = calidad === 'baja';
  return (
    <section aria-labelledby="ajustes-imagen">
      <h3 id="ajustes-imagen">Calidad de imagen</h3>
      <div className="ajustes-tira" role="group" aria-label="Calidad">
        {CALIDADES.map(([c, nombre]) => (
          // Repetir la elegida desharía lo que haya recortado la calidad automática.
          <Opcion
            key={c}
            elegida={calidad === c}
            alElegir={() => {
              if (calidad !== c) setAjustes({ calidad: c });
            }}
          >
            {nombre}
          </Opcion>
        ))}
      </div>
      {SIN_SUAVIZADO && !baja && <p>Los bordes se suavizan al recargar.</p>}
      <details>
        <summary>Efectos</summary>
        {baja && <p>La calidad ligera los quita todos.</p>}
        {EFECTOS.map((e) => (
          <Interruptor
            key={e}
            activo={!baja && efectos[e]}
            deshabilitado={baja}
            alCambiar={() => setAjustes({ efectos: { ...efectos, [e]: !efectos[e] } })}
          >
            {NOMBRES[e]}
          </Interruptor>
        ))}
      </details>
    </section>
  );
}
