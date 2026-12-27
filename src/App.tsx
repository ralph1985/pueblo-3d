import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { cargarDatos, type Datos } from './datos';
import { CALIDAD_BAJA, SENS_DEDO, SENS_RATON, SOMBRAS, TACTIL, capturarRaton, entrada, getUi, girar, setUi, useUi, ventanaAbierta } from './entrada';
import { Mundo } from './mundo/Mundo';
import { prepararEscena, type ConfiguracionEscena, type EscenaPreparada } from './preparar-escena';
import { cargarModeloEdificio } from './modelos/modelo';
import { cargarInventario } from './inventario';
import { Mapa } from './ui/Mapa';
import MarcadorDron from './ui/Dron';
import Avisos from './ui/Avisos';
import avisoLicencia from '../NOTICE?raw';

const Inspector = lazy(() => import('./ui/Inspector'));

declare const __MUNICIPIO__: ConfiguracionEscena;

export default function App() {
  const [escena, setEscena] = useState<EscenaPreparada>();
  const parametros = new URLSearchParams(location.search);
  const inspeccionar = parametros.get('inspector') === '1';
  const datos = escena?.datos;
  useEffect(() => {
    if (__MUNICIPIO__.estado === 'listo') {
      prepararEscena(__MUNICIPIO__, new URLSearchParams(location.search), {
        datos: cargarDatos, modelo: cargarModeloEdificio, inventario: cargarInventario,
      }).then((preparada) => {
        setEscena(preparada);
        setUi({ cargado: true });
      }, (e) => setUi({ error: String(e) }));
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
      {datos && (
        <Canvas shadows={SOMBRAS ? 'percentage' : false} dpr={[1, CALIDAD_BAJA ? 1 : TACTIL ? 1.5 : 2]}
          camera={{ fov: TACTIL ? 72 : 68, near: 0.1, far: 9000 }}
          gl={{ antialias: !CALIDAD_BAJA, powerPreference: 'high-performance' }}>
          <Mundo datos={datos} modelo={escena?.modelo} />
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
      {datos && <Creditos atribucion={datos.attribution} />}
      <Entrada nombre={datos?.origen.nombre} />
    </>
  );
}

function Entrada({ nombre }: { nombre?: string }) {
  const dentro = useUi((u) => u.dentro), cargado = useUi((u) => u.cargado), error = useUi((u) => u.error);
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
        <button disabled={!cargado}>{error ? 'No se han podido cargar los datos' : cargado ? 'Entrar' : 'Cargando…'}</button>
        <p className="nota">Datos: Catastro, IGN y OpenStreetMap.</p>
      </div>
    </div>
  );
}

function RatonEscritorio() {
  const dentro = useUi((u) => u.dentro), raton = useUi((u) => u.raton), ventana = false;
  useEffect(() => {
    const mover = (e: MouseEvent) => { if (document.pointerLockElement) girar(e.movementX, e.movementY, SENS_RATON); };
    const cambio = () => {
      const capturado = !!document.pointerLockElement;
      setUi({ raton: capturado });
      if (!capturado && !ventanaAbierta()) setUi({ dentro: false });
    };
    const clic = (e: MouseEvent) => {
      if ((e.target as Element | null)?.tagName === 'CANVAS' && getUi().dentro && !ventanaAbierta()) capturarRaton();
    };
    addEventListener('mousemove', mover);
    addEventListener('mousedown', clic);
    document.addEventListener('pointerlockchange', cambio);
    return () => { removeEventListener('mousemove', mover); removeEventListener('mousedown', clic); document.removeEventListener('pointerlockchange', cambio); };
  }, []);
  if (!dentro || raton || ventana) return null;
  return <div className="aviso-raton">Haz clic para mirar con el ratón</div>;
}

function MandosTactiles() {
  const dentro = useUi((u) => u.dentro);
  const dron = useUi((u) => u.dron);
  const guiado = useUi((u) => u.guiado);
  const joy = useRef<{ id: number; x: number; y: number } | null>(null);
  const mira = useRef<{ id: number; x: number; y: number } | null>(null);
  const [pomo, setPomo] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const R = 56;
  const [pomo2, setPomo2] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  if (!dentro) return null;
  const palanca = (o: { x: number; y: number }, e: React.PointerEvent) => {
    let dx = e.clientX - o.x, dy = e.clientY - o.y;
    const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    return { x: o.x, y: o.y, dx, dy };
  };
  const abajo = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    if (!guiado && e.clientX < innerWidth / 2 && !joy.current) {
      joy.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      setPomo({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
    } else if (!mira.current) {
      mira.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      if (dron) setPomo2({ x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
    }
  };
  const mueve = (e: React.PointerEvent) => {
    const j = joy.current, m = mira.current;
    if (j && e.pointerId === j.id) {
      const p = palanca(j, e);
      entrada.joyX = p.dx / R; entrada.joyY = p.dy / R;
      setPomo(p);
    } else if (m && e.pointerId === m.id) {
      // En el dron, el lado derecho es una segunda palanca en lugar de mirar.
      if (dron) {
        const p = palanca(m, e);
        entrada.joy2X = p.dx / R; entrada.joy2Y = p.dy / R;
        setPomo2(p);
      } else {
        girar(e.clientX - m.x, e.clientY - m.y, SENS_DEDO);
        m.x = e.clientX; m.y = e.clientY;
      }
    }
  };
  const arriba = (e: React.PointerEvent) => {
    if (joy.current?.id === e.pointerId) { joy.current = null; entrada.joyX = entrada.joyY = 0; setPomo(null); }
    if (mira.current?.id === e.pointerId) { mira.current = null; entrada.joy2X = entrada.joy2Y = 0; setPomo2(null); }
  };
  return (
    <div className="tactil" onPointerDown={abajo} onPointerMove={mueve} onPointerUp={arriba} onPointerCancel={arriba}>
      {pomo
        ? <div className="joy" style={{ left: pomo.x, top: pomo.y }}><div className="pomo" style={{ transform: `translate(${pomo.dx}px, ${pomo.dy}px)` }} /></div>
        : !guiado && <div className={dron ? 'joy fantasma dron' : 'joy fantasma'}><div className="pomo" /></div>}
      {dron && (pomo2
        ? <div className="joy" style={{ left: pomo2.x, top: pomo2.y }}><div className="pomo" style={{ transform: `translate(${pomo2.dx}px, ${pomo2.dy}px)` }} /></div>
        : <div className="joy fantasma derecho"><div className="pomo" /></div>)}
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
