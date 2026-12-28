import { useEffect, useLayoutEffect, useRef } from 'react';
import { EFECTOS, getAjustes, setAjustes, useAjustes, type Calidad, type Efecto } from '../ajustes';
import { INCLINACIONES, alternarAereo, alternarBrujula, alternarDron, alternarGps, alternarModoVuelo, alternarRapido, cerrarPanel, setUi, useUi, verTutorial, volverALaCalle } from '../entrada';
import { horaLocal } from '../mundo/hora';
import { TACTIL } from '../parametros';
import { BRUJULA, texto } from './Avisos';
import Privacidad from './Privacidad';
import './ajustes.css';

// El suavizado de bordes se decide al crear el lienzo, con la calidad de partida.
const SIN_SUAVIZADO = getAjustes().calidad === 'baja';
const CALIDADES: [Calidad, string][] = [['automatica', 'Automática'], ['normal', 'Normal'], ['baja', 'Baja']];
const NOMBRES: Record<Efecto, string> = {
  sombras: 'Sombras', oclusion: 'Oclusión ambiental', hierba: 'Hierba', nubes: 'Nubes',
  relieve: 'Relieve de los materiales', reflejos: 'Reflejos en cristales',
};
const atajo = (tecla: string) => TACTIL ? '' : ` (${tecla})`;
const reloj = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h * 60 % 60)).padStart(2, '0')}`;

export default function Ajustes() {
  const abierto = useUi((u) => u.panel && u.dentro);
  return abierto ? <Panel /> : null;
}

function Opcion({ elegida, alElegir, children }: { elegida: boolean; alElegir: () => void; children: React.ReactNode }) {
  return <button type="button" className="ajustes-opcion" aria-pressed={elegida} onClick={alElegir}>{children}</button>;
}

function Interruptor({ activo, alCambiar, deshabilitado, detalle, children }: { activo: boolean; alCambiar: () => void; deshabilitado?: boolean; detalle?: string; children: React.ReactNode }) {
  return (
    <button type="button" className="ajustes-interruptor" role="switch" aria-checked={activo} disabled={deshabilitado} onClick={alCambiar}>
      <span>{children}{detalle && <small>{detalle}</small>}</span>
      <i aria-hidden="true" />
    </button>
  );
}

function Panel() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const panel = ref.current!;
    panel.focus();
    return () => {
      if (panel.contains(document.activeElement)) document.querySelector<HTMLElement>('.boton-ajustes')?.focus();
    };
  }, []);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrarPanel(); };
    addEventListener('keydown', escape);
    return () => removeEventListener('keydown', escape);
  }, []);
  return (
    <div className="ajustes" ref={ref} role="dialog" aria-label="Ajustes" tabIndex={-1}
      // En las casillas y deslizadores los atajos generales no actúan: la O se atiende aquí.
      onKeyDown={(e) => { if (e.code === 'KeyO' && (e.target as Element).tagName === 'INPUT') cerrarPanel(); }}>
      <header>
        <h2>Ajustes</h2>
        <button type="button" className="ajustes-cerrar" aria-label="Cerrar ajustes" onClick={cerrarPanel}>×</button>
      </header>
      <div className="ajustes-cuerpo">
        <Moverse />
        <Dron />
        <Hora />
        <Imagen />
        <button type="button" className="ajustes-opcion" onClick={verTutorial}>Ver tutorial</button>
        <Privacidad />
      </div>
    </div>
  );
}

function Moverse() {
  const aereo = useUi((u) => u.aereo), dron = useUi((u) => u.dron), rapido = useUi((u) => u.rapido), guiado = useUi((u) => u.guiado);
  const gps = useUi((u) => u.gps), brujula = useUi((u) => u.brujula);
  const conGps = gps !== null && !['denegado', 'sin-https', 'sin-soporte'].includes(gps.estado);
  const conBrujula = brujula === 'buscando' || brujula === 'activa' || brujula === 'sin-norte';
  const elegir = (cambiar: () => void) => () => { cambiar(); cerrarPanel(); };
  return (
    <section aria-labelledby="ajustes-moverse">
      <h3 id="ajustes-moverse">Moverse</h3>
      <div className="ajustes-grupo" role="group" aria-label="Modo">
        <Opcion elegida={!aereo && !dron} alElegir={elegir(volverALaCalle)}>A pie</Opcion>
        <Opcion elegida={aereo} alElegir={elegir(() => { if (!aereo) alternarAereo(); })}>Vista aérea{atajo('V')}</Opcion>
        <Opcion elegida={dron} alElegir={elegir(() => { if (!dron) alternarDron(); })}>Dron{atajo('F')}</Opcion>
      </div>
      <Interruptor activo={rapido} deshabilitado={guiado || dron} alCambiar={alternarRapido}>Ir rápido{dron ? '' : atajo('R')}</Interruptor>
      {/* Los permisos se piden dentro del propio gesto: se llama sin intermediarios. */}
      {/* En apaisado el panel tapa el aviso: el fallo se explica aquí. */}
      <Interruptor activo={conGps} detalle={gps && !conGps ? texto(gps) : undefined} alCambiar={alternarGps}>Seguir mi ubicación{atajo('G')}</Interruptor>
      {TACTIL && <Interruptor activo={conBrujula} detalle={brujula && !conBrujula ? BRUJULA[brujula] : undefined} alCambiar={alternarBrujula}>Brújula</Interruptor>}
    </section>
  );
}

function Dron() {
  const dron = useUi((u) => u.dron), modo = useUi((u) => u.modoVuelo), camara = useUi((u) => u.camara);
  if (!dron) return null;
  return (
    <section aria-labelledby="ajustes-dron">
      <h3 id="ajustes-dron">Dron</h3>
      <p>Modo de vuelo{atajo('T')}</p>
      <div className="ajustes-grupo" role="group" aria-label="Modo de vuelo">
        {(['nivelado', 'acro'] as const).map((m) => (
          <Opcion key={m} elegida={modo === m} alElegir={() => { if (modo !== m) alternarModoVuelo(); }}>{m === 'acro' ? 'Acro' : 'Nivelado'}</Opcion>
        ))}
      </div>
      <p>Inclinación de la cámara{atajo('C')}</p>
      <div className="ajustes-grupo" role="group" aria-label="Inclinación de la cámara">
        {INCLINACIONES.map((g) => <Opcion key={g} elegida={camara === g} alElegir={() => setUi({ camara: g })}>{g}°</Opcion>)}
      </div>
    </section>
  );
}

function Hora() {
  const hora = useAjustes((a) => a.hora);
  return (
    <section aria-labelledby="ajustes-hora">
      <h3 id="ajustes-hora">Hora</h3>
      <div className="ajustes-grupo" role="group" aria-label="Hora del día">
        <Opcion elegida={hora === null} alElegir={() => setAjustes({ hora: null })}>La real</Opcion>
        <Opcion elegida={hora !== null} alElegir={() => { if (hora === null) setAjustes({ hora: Math.floor(horaLocal(Date.now()) * 4) / 4 }); }}>Fija</Opcion>
      </div>
      {hora !== null && (
        <label className="ajustes-deslizador">
          <output aria-hidden="true">{reloj(hora)}</output>
          <input type="range" min={0} max={23.75} step={0.25} value={hora} aria-label="Hora fija" aria-valuetext={reloj(hora)}
            onChange={(e) => setAjustes({ hora: Number(e.target.value) })} />
        </label>
      )}
    </section>
  );
}

function Imagen() {
  const calidad = useAjustes((a) => a.calidad), efectos = useAjustes((a) => a.efectos);
  const baja = calidad === 'baja';
  return (
    <section aria-labelledby="ajustes-imagen">
      <h3 id="ajustes-imagen">Imagen</h3>
      <div className="ajustes-grupo" role="group" aria-label="Calidad">
        {CALIDADES.map(([c, nombre]) => (
          // Repetir la elegida desharía lo que haya recortado la calidad automática.
          <Opcion key={c} elegida={calidad === c} alElegir={() => { if (calidad !== c) setAjustes({ calidad: c }); }}>{nombre}</Opcion>
        ))}
      </div>
      {SIN_SUAVIZADO && !baja && <p>El suavizado de bordes vuelve al recargar la página.</p>}
      <details>
        <summary>Efectos</summary>
        {baja && <p>La calidad baja quita todos los efectos para que el visor vaya más fluido.</p>}
        {EFECTOS.map((e) => (
          <Interruptor key={e} activo={!baja && efectos[e]} deshabilitado={baja}
            detalle={e === 'oclusion' ? 'Oscurece rincones y el pie de los muros' : undefined}
            alCambiar={() => setAjustes({ efectos: { ...efectos, [e]: !efectos[e] } })}>{NOMBRES[e]}</Interruptor>
        ))}
      </details>
    </section>
  );
}
