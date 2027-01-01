import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import type { BufferGeometry } from 'three';
import { cargarDatos, type Datos } from './datos';
import { conEfecto, getAjustes, useAjustes, useEfecto } from './ajustes';
import { capturarRaton, entrar, setUi, useUi } from './entrada';
import { CAMPO, NOTAS, TACTIL, URL_ } from './parametros';
import { montarPorPartes, type Pueblo } from './mundo/ensamblar';
import { Mundo } from './mundo/Mundo';
import { TONO } from './mundo/tono';
import { prepararEscena, type ConfiguracionEscena, type EscenaPreparada } from './preparar-escena';
import { cargarModeloEdificio } from './modelos/modelo';
import { cargarInventario } from './inventario';
import { Mapa } from './ui/Mapa';
import MarcadorDron from './ui/Dron';
import MarcadorCoche from './ui/Coche';
import Ajustes from './ui/Ajustes';
import Avisos from './ui/Avisos';
import RatonEscritorio from './ui/RatonEscritorio';
import MandosTactiles from './ui/MandosTactiles';
import Tutorial from './ui/Tutorial';
import Icono from './ui/Icono';
import { TEMA } from './ui/tema';
import Creditos, { ForecastCredit } from './ui/Creditos';
import { useForecast } from './weather/useForecast';
import { PresenceBadge, PresenceInvitation, ViewerPresence, useViewerPresence } from './presence/ViewerPresence';
import type { PresenceConfig } from './presence/config';

const Inspector = lazy(() => import('./ui/Inspector'));
const Notas = lazy(() => import('./ui/Notas'));
const Rendimiento = lazy(() => import('./ui/Rendimiento'));
const Campo = lazy(() => import('./ui/Campo'));
const CampoResalte = lazy(() => import('./ui/CampoResalte'));
const Excluir = lazy(() => import('./ui/Excluir'));

declare const __MUNICIPIO__: ConfiguracionEscena;
declare const __PRESENCE__: PresenceConfig | null;
const PRESENCE = CAMPO ? null : __PRESENCE__;

export default function App() {
  const [escena, setEscena] = useState<EscenaPreparada & { pueblo: Pueblo }>();
  const [compilado, setCompilado] = useState(false);
  const alCompilar = useCallback(() => setCompilado(true), []);
  /** Los muros sin los marcados como «No existe» en el modo campo. */
  const [tapias, setTapias] = useState<BufferGeometry[]>();
  const inspeccionar = URL_.get('inspector') === '1';
  const datos = escena?.datos;
  const excluir = useUi((u) => u.excluir && u.dentro);
  const conPrevision = useAjustes((a) => a.tiempo === null);
  const forecast = useForecast(
    conPrevision && datos ? { id: __MUNICIPIO__.id, lat: datos.origen.lat, lon: datos.origen.lon } : null,
  );
  const dpr = useAjustes((a) => a.recorte.dpr),
    sombras = useEfecto('sombras');
  useEffect(() => {
    if (__MUNICIPIO__.estado === 'listo') {
      prepararEscena(__MUNICIPIO__, URL_, {
        datos: cargarDatos,
        modelo: cargarModeloEdificio,
        inventario: cargarInventario,
      })
        .then(async (preparada) => {
          const pueblo = await montarPorPartes(
            (avance) => setUi({ avance }),
            preparada.datos,
            preparada.modelo,
            conEfecto(getAjustes(), 'oclusion'),
          );
          setEscena({ ...preparada, pueblo });
        })
        .catch((e) => setUi({ error: String(e) }));
    }
  }, []);
  if (__MUNICIPIO__.estado === 'pendiente') {
    return (
      <main className="entrada">
        <div className="tarjeta">
          <h1>{document.title}</h1>
          <p>Escenario pendiente de datos geográficos verificados.</p>
        </div>
      </main>
    );
  }
  return (
    <>
      {escena && (
        <Vista>
          <Canvas
            frameloop={compilado ? 'always' : 'never'}
            shadows={sombras ? 'percentage' : false}
            dpr={[1, dpr]}
            camera={{ fov: TACTIL ? 72 : 68, near: 0.1, far: 9000 }}
            // El suavizado de bordes se decide al crear el lienzo: cambiar la calidad después no lo toca.
            gl={{ antialias: getAjustes().calidad !== 'baja', powerPreference: 'high-performance', toneMapping: TONO }}
          >
            <Mundo
              datos={escena.datos}
              pueblo={escena.pueblo}
              tapias={tapias}
              forecast={forecast.weather}
              modeloId={escena.modelo && __MUNICIPIO__.modeloEdificio}
              alCompilar={alCompilar}
            />
            {(CAMPO || excluir) && (
              <Suspense fallback={null}>
                <CampoResalte datos={escena.datos} pueblo={escena.pueblo} tapias={tapias} alCambiarTapias={setTapias} />
              </Suspense>
            )}
          </Canvas>
        </Vista>
      )}
      {TACTIL || CAMPO ? <MandosTactiles /> : <RatonEscritorio />}
      <Rotulo />
      <ViewerControls datos={datos} forecastStatus={forecast.status} />
      {datos && <Vuelo />}
      {datos && <Tutorial />}
      {datos && excluir && (
        <Suspense fallback={null}>
          <Excluir datos={datos} municipio={__MUNICIPIO__.nombre!} />
        </Suspense>
      )}
      {datos && <Avisos />}
      {inspeccionar && escena && (
        <Suspense fallback={null}>
          <Inspector
            datos={escena.datos}
            inventario={escena.inventario}
            fichas={escena.fichas}
            aplicados={escena.aplicados}
          />
        </Suspense>
      )}
      {datos && URL_.get('perf') === 'panel' && (
        <Suspense fallback={null}>
          <Rendimiento />
        </Suspense>
      )}
      {datos && NOTAS && (
        <Suspense fallback={null}>
          <Notas municipio={__MUNICIPIO__.id} />
        </Suspense>
      )}
      {datos && <Atribucion atribucion={datos.attribution} conPrevision={conPrevision && forecast.weather !== null} />}
      {CAMPO ? (
        <Suspense fallback={null}>
          <Campo
            municipio={__MUNICIPIO__.id}
            pueblo={__MUNICIPIO__.nombre!}
            avance={__MUNICIPIO__.estadoCampo}
            escena={escena}
          />
        </Suspense>
      ) : (
        <Entrada nombre={datos?.origen.nombre} />
      )}
      <Perdido />
    </>
  );
}

function ViewerControls({
  datos,
  forecastStatus,
}: {
  datos: Datos | undefined;
  forecastStatus: ReturnType<typeof useForecast>['status'];
}) {
  const inside = useUi((u) => u.dentro && u.cargado);
  const open = useUi((u) => u.presencia);
  const presence = useViewerPresence(PRESENCE, inside);
  const config = PRESENCE;
  return (
    <>
      {datos && (
        <>
          <Mapa
            datos={datos}
            controls={
              config
                ? (large, onVehicle) => (
                    <PresenceBadge
                      config={config}
                      total={presence.total}
                      joined={presence.joined}
                      large={large}
                      onVehicle={onVehicle}
                    />
                  )
                : undefined
            }
          />
          <Ajustes
            lat={datos.origen.lat}
            lon={datos.origen.lon}
            atribucion={datos.attribution}
            forecastStatus={forecastStatus}
            presence={config ? presence : null}
          />
        </>
      )}
      {config && open && <ViewerPresence {...presence} config={config} />}
    </>
  );
}

/** En el modo campo la maqueta ocupa solo su parte de la pantalla. */
function Vista({ children }: { children: React.ReactNode }) {
  return CAMPO ? <div className="campo-maqueta">{children}</div> : children;
}

function Entrada({ nombre }: { nombre?: string }) {
  const dentro = useUi((u) => u.dentro),
    cargado = useUi((u) => u.cargado),
    error = useUi((u) => u.error),
    avance = useUi((u) => u.avance);
  const visitado = useRef(false);
  if (dentro) return null;
  const porcentaje = Math.round((cargado ? 1 : avance) * 100);
  const alEntrar = () => {
    if (!cargado) return;
    if (!TACTIL) capturarRaton();
    else document.documentElement.requestFullscreen?.().catch(() => {});
    visitado.current = true;
    entrar();
  };
  const titular = TEMA?.portada === 'titular' ? TEMA : null;
  const titulo = <Nombre nombre={nombre ?? titular?.nombre ?? document.title} />;
  return (
    <div className={titular ? 'entrada portada titular' : 'entrada portada'} onClick={alEntrar}>
      {!titular && <h1 className="placa">{titulo}</h1>}
      <div className="zocalo">
        {titular && (
          <div className="marca">
            {titular.escudo && <img className="escudo" src={`./${titular.escudo}`} alt="" />}
            <h1>{titulo}</h1>
          </div>
        )}
        <p className="bienvenida">{TEMA?.bienvenida ?? 'Recorre sus calles a pie o sobrevuela los tejados.'}</p>
        <button disabled={!cargado} style={{ '--avance': `${porcentaje}%` } as React.CSSProperties}>
          {error
            ? 'No se ha podido cargar el pueblo'
            : cargado
              ? visitado.current
                ? 'Continuar'
                : 'Bajar a la calle'
              : `Cargando ${porcentaje} %`}
        </button>
        {PRESENCE && <PresenceInvitation />}
        {/* La portada entera entra en el pueblo: el enlace se queda el toque. */}
        {TEMA?.web && (
          <a className="web" href={TEMA.web.url} onClick={(e) => e.stopPropagation()}>
            {TEMA.web.nombre}
            <Icono nombre="siguiente" />
          </a>
        )}
        <p className="nota">Maqueta aproximada y no comercial, hecha con datos abiertos.</p>
      </div>
    </div>
  );
}

/** El nombre del pueblo; con `titulo.partir`, su final va en otra línea y en el color de acento. */
function Nombre({ nombre }: { nombre: string }) {
  const partir = TEMA?.titulo.partir;
  if (!partir || !nombre.endsWith(` ${partir}`)) return nombre;
  return (
    <>
      {nombre.slice(0, -partir.length)}
      <span className="acento">{partir}</span>
    </>
  );
}

function Perdido() {
  const perdido = useUi((u) => u.perdido);
  if (!perdido) return null;
  return (
    <div className="entrada" role="alert">
      <div className="tarjeta">
        <p>El navegador ha parado el dibujo, normalmente por falta de memoria.</p>
        <button type="button" onClick={() => location.reload()}>
          Recargar
        </button>
      </div>
    </div>
  );
}

function Vuelo() {
  const dron = useUi((u) => u.dron),
    coche = useUi((u) => u.coche),
    dentro = useUi((u) => u.dentro);
  if (!dentro) return null;
  return dron ? <MarcadorDron /> : coche ? <MarcadorCoche /> : null;
}

function Rotulo() {
  const lugar = useUi((u) => u.lugar),
    dentro = useUi((u) => u.dentro);
  if (!dentro || !lugar) return null;
  return <div className="rotulo placa">{lugar}</div>;
}

/** La atribución breve, siempre a la vista; al pulsarla salen los créditos completos. */
function Atribucion({ atribucion, conPrevision }: { atribucion: Datos['attribution']; conPrevision: boolean }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className={`creditos${abierto ? ' abierto' : ''}`}>
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
        © Catastro · IGN (CC BY 4.0) · OpenStreetMap (ODbL)
      </button>
      {abierto ? <Creditos atribucion={atribucion} /> : conPrevision && <ForecastCredit />}
    </div>
  );
}
