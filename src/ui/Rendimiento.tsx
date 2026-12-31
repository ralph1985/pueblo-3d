import { useEffect, useRef, useState } from 'react';
import { describirRecorte } from '../calidad';
import { getAjustes } from '../ajustes';
import { entrada, getUi } from '../entrada';
import { TACTIL } from '../parametros';
import { resumirFrames } from '../rendimiento';

const SEGUNDOS = 20;

function equipo() {
  const lienzo = document.querySelector<HTMLCanvasElement>('canvas[data-engine]');
  const gl = lienzo?.getContext('webgl2');
  const ext = gl?.getExtension('WEBGL_debug_renderer_info');
  return {
    gpu: gl && ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'desconocida',
    contextoPerdido: gl?.isContextLost() ?? null,
    ventana: `${innerWidth}x${innerHeight}`,
    dpr: devicePixelRatio,
    lienzo: lienzo ? `${lienzo.width}x${lienzo.height}` : null,
  };
}

/** Panel de `?perf=panel`: mide un tramo y muestra el resultado en el dispositivo, sin enviarlo. */
export default function Rendimiento() {
  const [resta, setResta] = useState(0);
  const [informe, setInforme] = useState('');
  const [copiado, setCopiado] = useState('');
  const parar = useRef(() => {});
  useEffect(() => () => parar.current(), []);

  const medir = () => {
    parar.current();
    setInforme('');
    setCopiado('');
    setResta(SEGUNDOS);
    const duraciones: number[] = [];
    const modo = () =>
      (getUi().coche ? 'coche' : getUi().dron ? 'dron' : entrada.aereo ? 'aérea' : 'a pie') +
      (getUi().mapa ? ' con plano' : '');
    const inicio = { modo: modo(), x: Math.round(entrada.x), z: Math.round(entrada.z), tiempo: getAjustes().tiempo };
    let f = 0,
      previo = 0,
      medido = 0,
      interrumpida = false;
    const ocultar = () => {
      interrumpida ||= document.hidden;
    };
    document.addEventListener('visibilitychange', ocultar);
    parar.current = () => {
      cancelAnimationFrame(f);
      document.removeEventListener('visibilitychange', ocultar);
    };
    const tick = (t: number) => {
      if (previo) {
        duraciones.push(t - previo);
        medido += t - previo;
      }
      previo = t;
      if (medido < SEGUNDOS * 1000) {
        setResta(Math.ceil(SEGUNDOS - medido / 1000));
        f = requestAnimationFrame(tick);
        return;
      }
      parar.current();
      setResta(0);
      const perf: Record<string, unknown> & { grupos?: Record<string, number> } =
        (window as Window & { __perf?: typeof perf }).__perf ?? {};
      const { montaje, llamadas, triangulos, geometrias, texturas, grupos } = perf;
      const { calidad, base, recorte, tiempo } = getAjustes();
      setInforme(
        JSON.stringify(
          {
            escena: document.title,
            calidad: calidad === 'automatica' ? 'automática' : calidad,
            recortes: describirRecorte(base, recorte),
            tactil: TACTIL,
            interrumpida,
            inicio,
            fin: { modo: modo(), x: Math.round(entrada.x), z: Math.round(entrada.z), tiempo },
            ...resumirFrames(duraciones),
            montaje,
            llamadas,
            triangulos,
            triangulosPrecipitacion: grupos?.precipitation ?? 0,
            geometrias,
            texturas,
            ...equipo(),
          },
          null,
          1,
        ),
      );
    };
    f = requestAnimationFrame(tick);
  };
  const copiar = () => {
    // Sin portapapeles (HTTP o permiso denegado) el texto se puede seleccionar a mano.
    const intento = navigator.clipboard?.writeText(informe) ?? Promise.reject(new Error('sin portapapeles'));
    intento.then(
      () => setCopiado('Copiado'),
      () => setCopiado('Selecciona el texto para copiarlo'),
    );
  };
  return (
    <aside className="rendimiento" aria-label="Medición de rendimiento">
      <button type="button" disabled={resta > 0} onClick={medir}>
        {resta > 0 ? `Midiendo… ${resta} s` : `Medir ${SEGUNDOS} s`}
      </button>
      {informe && (
        <button type="button" onClick={copiar}>
          Copiar resultado
        </button>
      )}
      <span role="status" aria-label="Estado de la medición">
        {copiado}
      </span>
      {informe && <pre>{informe}</pre>}
    </aside>
  );
}
