import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { cargarDatos, type Datos } from './datos';
import { CALIDAD_BAJA, NOTAS, SIN, SOMBRAS, TACTIL, capturarRaton, setUi, useUi } from './entrada';
import { montarPorPartes, type Pueblo } from './mundo/ensamblar';
import { Mundo } from './mundo/Mundo';
import { TONO } from './mundo/tono';
import { prepararEscena, type ConfiguracionEscena, type EscenaPreparada } from './preparar-escena';
import { cargarModeloEdificio } from './modelos/modelo';
import { cargarInventario } from './inventario';
import { Mapa } from './ui/Mapa';
import MarcadorDron from './ui/Dron';
import Avisos from './ui/Avisos';
import RatonEscritorio from './ui/RatonEscritorio';
import MandosTactiles from './ui/MandosTactiles';
import avisoLicencia from '../NOTICE?raw';

const Inspector = lazy(() => import('./ui/Inspector'));
const Notas = lazy(() => import('./ui/Notas'));
const Rendimiento = lazy(() => import('./ui/Rendimiento'));

declare const __MUNICIPIO__: ConfiguracionEscena;

export default function App() {
  const [escena, setEscena] = useState<EscenaPreparada & { pueblo: Pueblo }>();
  const [compilado, setCompilado] = useState(false);
  const alCompilar = useCallback(() => setCompilado(true), []);
  const parametros = new URLSearchParams(location.search);
  const inspeccionar = parametros.get('inspector') === '1';
  const datos = escena?.datos;
  const dpr = useUi((u) => u.recorte.dpr);
  useEffect(() => {
    if (__MUNICIPIO__.estado === 'listo') {
      prepararEscena(__MUNICIPIO__, new URLSearchParams(location.search), {
        datos: cargarDatos, modelo: cargarModeloEdificio, inventario: cargarInventario,
      }).then(async (preparada) => {
        const pueblo = await montarPorPartes((avance) => setUi({ avance }), preparada.datos, preparada.modelo, !CALIDAD_BAJA && !SIN.has('oclusion'));
        setEscena({ ...preparada, pueblo });
      }).catch((e) => setUi({ error: String(e) }));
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
        <Canvas frameloop={compilado ? 'always' : 'never'} shadows={SOMBRAS ? 'percentage' : false} dpr={[1, dpr]}
          camera={{ fov: TACTIL ? 72 : 68, near: 0.1, far: 9000 }}
          gl={{ antialias: !CALIDAD_BAJA, powerPreference: 'high-performance', toneMapping: TONO }}>
          <Mundo datos={escena.datos} pueblo={escena.pueblo} alCompilar={alCompilar} />
        </Canvas>
      )}
      {TACTIL ? <MandosTactiles /> : <RatonEscritorio />}
      <Rotulo />
      {datos && <Mapa datos={datos} />}
      {datos && <Vuelo />}
      {datos && <Avisos />}
      {inspeccionar && escena && <Suspense fallback={null}>
        <Inspector datos={escena.datos} inventario={escena.inventario} fichas={escena.fichas} aplicados={escena.aplicados} />
      </Suspense>}
      {datos && parametros.get('perf') === 'panel' && <Suspense fallback={null}><Rendimiento /></Suspense>}
      {datos && NOTAS && <Suspense fallback={null}><Notas municipio={__MUNICIPIO__.id} /></Suspense>}
      {datos && <Creditos atribucion={datos.attribution} />}
      <Entrada nombre={datos?.origen.nombre} />
      <Perdido />
    </>
  );
}

function Entrada({ nombre }: { nombre?: string }) {
  const dentro = useUi((u) => u.dentro), cargado = useUi((u) => u.cargado), error = useUi((u) => u.error), avance = useUi((u) => u.avance);
  if (dentro) return null;
  const entrar = () => {
    if (!cargado) return;
    if (!TACTIL) capturarRaton();
    else document.documentElement.requestFullscreen?.().catch(() => {});
    setUi({ dentro: true });
  };
  return (
    <div className="entrada" onClick={entrar}>
      <div className="tarjeta">
        <h1>{nombre ? `${nombre} en 3D` : document.title}</h1>
        <p className="sub">Experimento no comercial</p>
        <p>Representación aproximada a partir de datos geográficos abiertos.</p>
        <button disabled={!cargado} style={{ '--avance': `${Math.round((cargado ? 1 : avance) * 100)}%` } as React.CSSProperties}>{error ? 'No se han podido cargar los datos' : cargado ? 'Entrar' : 'Cargando…'}</button>
        <p className="nota">Datos: Catastro, IGN y OpenStreetMap.</p>
      </div>
    </div>
  );
}

function Perdido() {
  const perdido = useUi((u) => u.perdido);
  if (!perdido) return null;
  return (
    <div className="entrada" role="alert">
      <div className="tarjeta">
        <p>El navegador ha detenido los gráficos, normalmente por falta de memoria.</p>
        <button type="button" onClick={() => location.reload()}>Volver a cargar</button>
      </div>
    </div>
  );
}

function Vuelo() {
  const dron = useUi((u) => u.dron), dentro = useUi((u) => u.dentro);
  return dron && dentro ? <MarcadorDron /> : null;
}

function Rotulo() {
  const lugar = useUi((u) => u.lugar), dentro = useUi((u) => u.dentro);
  if (!dentro || !lugar) return null;
  return <div className="rotulo">{lugar}</div>;
}

function Creditos({ atribucion }: { atribucion: Datos['attribution'] }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className={`creditos${abierto ? ' abierto' : ''}`}>
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
        © Catastro · IGN (CC BY 4.0) · OpenStreetMap (ODbL)
      </button>
      {abierto && (
        <div>
          <p>{atribucion.texto}</p>
          <ul>
            {atribucion.fuentes.map(({ nombre, url }) => <li key={url}><a href={url}>{nombre}</a></li>)}
          </ul>
          <p>{avisoLicencia.trim()} · <a href="https://polyformproject.org/licenses/noncommercial/1.0.0">PolyForm Noncommercial 1.0.0</a></p>
        </div>
      )}
    </div>
  );
}
