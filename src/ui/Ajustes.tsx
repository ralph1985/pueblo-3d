import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { EFECTOS, getAjustes, setAjustes, useAjustes, type Calidad, type Efecto } from '../ajustes';
import { INCLINACIONES, alternarAereo, alternarBrujula, alternarDron, alternarGps, alternarModoVuelo, alternarRapido, cerrarPanel, setUi, useUi, verTutorial, volverALaCalle } from '../entrada';
import { cieloDelDia, horaLocal } from '../mundo/hora';
import { TACTIL } from '../parametros';
import { BRUJULA, texto } from './Avisos';
import Icono, { type NombreIcono } from './Icono';
import Privacidad from './Privacidad';
import './ajustes.css';

// El suavizado de bordes se decide al crear el lienzo, con la calidad de partida.
const SIN_SUAVIZADO = getAjustes().calidad === 'baja';
const CALIDADES: [Calidad, string][] = [['automatica', 'Automática'], ['normal', 'Alta'], ['baja', 'Ligera']];
const NOMBRES: Record<Efecto, string> = {
  sombras: 'Sombras', oclusion: 'Sombra en los rincones', hierba: 'Hierba', nubes: 'Nubes',
  relieve: 'Relieve en paredes y suelo', reflejos: 'Reflejos en las ventanas',
};
const atajo = (tecla: string) => TACTIL ? null : <kbd> ({tecla})</kbd>;
const reloj = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h * 60 % 60)).padStart(2, '0')}`;

type Lugar = { lat: number; lon: number };

export default function Ajustes(lugar: Lugar) {
  const abierto = useUi((u) => u.panel && u.dentro);
  return abierto ? <Panel {...lugar} /> : null;
}

/** Opción de una fila en la que solo hay una elegida. */
function Opcion({ elegida, alElegir, icono, children }: { elegida: boolean; alElegir: () => void; icono?: NombreIcono; children: React.ReactNode }) {
  return <button type="button" aria-pressed={elegida} onClick={alElegir}>{icono && <Icono nombre={icono} />}{children}</button>;
}

function Interruptor({ activo, alCambiar, deshabilitado, icono, children }: { activo: boolean; alCambiar: () => void; deshabilitado?: boolean; icono?: NombreIcono; children: React.ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={activo} disabled={deshabilitado} onClick={alCambiar}>
      {icono && <Icono nombre={icono} />}{children}{!icono && <i aria-hidden="true" />}
    </button>
  );
}

function Panel(lugar: Lugar) {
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
        <button type="button" className="ajustes-cerrar" aria-label="Cerrar ajustes" onClick={cerrarPanel}><Icono nombre="cerrar" /></button>
      </header>
      <div className="ajustes-cuerpo">
        <Moverse />
        <Dron />
        <Hora {...lugar} />
        <Imagen />
        <button type="button" className="ajustes-tutorial" onClick={verTutorial}><Icono nombre="ayuda" />Ver tutorial</button>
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
    <section aria-label="Moverse">
      <div className="ajustes-fila" role="group" aria-label="Modo">
        <Opcion icono="andar" elegida={!aereo && !dron} alElegir={elegir(volverALaCalle)}>A pie</Opcion>
        <Opcion icono="aerea" elegida={aereo} alElegir={elegir(() => { if (!aereo) alternarAereo(); })}>Vista aérea{atajo('V')}</Opcion>
        <Opcion icono="dron" elegida={dron} alElegir={elegir(() => { if (!dron) alternarDron(); })}>Dron{atajo('F')}</Opcion>
      </div>
      <div className="ajustes-fila">
        <Interruptor icono="correr" activo={rapido} deshabilitado={guiado || dron} alCambiar={alternarRapido}>Correr{!dron && atajo('R')}</Interruptor>
      {/* Los permisos se piden dentro del propio gesto: se llama sin intermediarios. */}
        <Interruptor icono="ubicacion" activo={conGps} alCambiar={alternarGps}>Mi ubicación{atajo('G')}</Interruptor>
        {TACTIL && <Interruptor icono="brujula" activo={conBrujula} alCambiar={alternarBrujula}>Brújula</Interruptor>}
      </div>
      {/* En apaisado el panel tapa el aviso: el fallo se explica aquí. */}
      {gps && !conGps && <p>{texto(gps)}</p>}
      {brujula && !conBrujula && <p>{BRUJULA[brujula]}</p>}
    </section>
  );
}

function Dron() {
  const dron = useUi((u) => u.dron), modo = useUi((u) => u.modoVuelo), camara = useUi((u) => u.camara);
  if (!dron) return null;
  return (
    <section aria-label="Dron">
      <h3>Vuelo{atajo('T')}</h3>
      <div className="ajustes-tira" role="group" aria-label="Modo de vuelo">
        {(['nivelado', 'acro'] as const).map((m) => (
          <Opcion key={m} elegida={modo === m} alElegir={() => { if (modo !== m) alternarModoVuelo(); }}>{m === 'acro' ? 'Acro' : 'Nivelado'}</Opcion>
        ))}
      </div>
      <h3>Cámara{atajo('C')}</h3>
      <div className="ajustes-tira" role="group" aria-label="Inclinación de la cámara">
        {INCLINACIONES.map((g) => <Opcion key={g} elegida={camara === g} alElegir={() => setUi({ camara: g })}>{g}°</Opcion>)}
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
      <h3 id="ajustes-hora">Hora <output aria-hidden="true">{reloj(visible)}</output></h3>
      <div className="ajustes-hora" style={{ '--cielo': cielo } as React.CSSProperties}>
        <input type="range" min={0} max={23.75} step={0.25} value={visible} aria-label="Hora"
          aria-valuetext={hora === null ? `Ahora, ${reloj(visible)}` : reloj(hora)} onChange={(e) => setAjustes({ hora: Number(e.target.value) })} />
        <Opcion icono="hora" elegida={hora === null} alElegir={() => setAjustes({ hora: null })}>Ahora</Opcion>
      </div>
    </section>
  );
}

function Imagen() {
  const calidad = useAjustes((a) => a.calidad), efectos = useAjustes((a) => a.efectos);
  const baja = calidad === 'baja';
  return (
    <section aria-labelledby="ajustes-imagen">
      <h3 id="ajustes-imagen">Calidad de imagen</h3>
      <div className="ajustes-tira" role="group" aria-label="Calidad">
        {CALIDADES.map(([c, nombre]) => (
          // Repetir la elegida desharía lo que haya recortado la calidad automática.
          <Opcion key={c} elegida={calidad === c} alElegir={() => { if (calidad !== c) setAjustes({ calidad: c }); }}>{nombre}</Opcion>
        ))}
      </div>
      {SIN_SUAVIZADO && !baja && <p>Los bordes se suavizan al recargar.</p>}
      <details>
        <summary>Efectos</summary>
        {baja && <p>La calidad ligera los quita todos.</p>}
        {EFECTOS.map((e) => (
          <Interruptor key={e} activo={!baja && efectos[e]} deshabilitado={baja}
            alCambiar={() => setAjustes({ efectos: { ...efectos, [e]: !efectos[e] } })}>{NOMBRES[e]}</Interruptor>
        ))}
      </details>
    </section>
  );
}
