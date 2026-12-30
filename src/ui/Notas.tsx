import { useEffect, useRef, useState } from 'react';
import { abrirNota, capturarRaton, entrada, getUi, mirada, setUi, useUi } from '../entrada';
import { TACTIL } from '../parametros';
import { enlaceVista, guardarNotas, leerNotas, type Mirada, type Nota } from '../notas';
import './notas.css';

/**
 * Inspirado en las notas de la versión 2 de Pueblo 3D, © noentiendox.
 *
 * Con `?notas`, apunta correcciones mientras se pasea. Se quedan en el navegador: no se envían a ningún sitio.
 */
export default function Notas({ municipio }: { municipio: string }) {
  const abierta = useUi((u) => u.nota),
    dentro = useUi((u) => u.dentro);
  const [notas, setNotas] = useState(() => leerNotas(municipio, localStorage));
  const [texto, setTexto] = useState(''),
    [aviso, setAviso] = useState('');
  const [mira, setMira] = useState<Mirada>({});
  const [volcado, setVolcado] = useState('');
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!abierta) return;
    setMira(mirada.leer?.() ?? {});
    setAviso('');
    setVolcado('');
    area.current?.focus();
  }, [abierta]);

  const cerrar = () => {
    setUi({ nota: false });
    capturarRaton();
  };
  const cambiar = (lista: Nota[]) => {
    const bien = guardarNotas(municipio, lista, localStorage);
    setNotas(lista);
    if (!bien) setAviso('El navegador no permite guardar: copia las notas antes de salir.');
    return bien;
  };
  const guardar = () => {
    if (!texto.trim()) return;
    const nota: Nota = {
      n: (notas.at(-1)?.n ?? 0) + 1,
      texto: texto.trim(),
      fecha: new Date().toISOString(),
      lugar: getUi().lugar,
      ...mira,
      x: +entrada.x.toFixed(1),
      z: +entrada.z.toFixed(1),
      vista: enlaceVista(location.href, {
        x: entrada.x,
        z: entrada.z,
        altura: entrada.altura,
        yaw: entrada.yaw,
        pitch: entrada.pitch,
      }),
    };
    if (cambiar([...notas, nota])) {
      setTexto('');
      cerrar();
    }
  };
  const copiar = () => {
    const json = JSON.stringify(notas, null, 1);
    // Sin portapapeles (HTTP o permiso denegado) el texto se puede seleccionar a mano.
    (navigator.clipboard?.writeText(json) ?? Promise.reject(new Error('sin portapapeles'))).then(
      () => setAviso('Notas copiadas'),
      () => {
        setVolcado(json);
        setAviso('Selecciona el texto para copiarlo');
      },
    );
  };
  const borrar = () => {
    if (confirm(`¿Borrar las ${notas.length} notas de este navegador?`)) cambiar([]);
  };

  if (!dentro) return null;
  if (!abierta)
    return (
      <button type="button" className="notas-boton" onClick={abrirNota}>
        Nota{TACTIL ? '' : ' (N)'}
        {notas.length ? ` · ${notas.length}` : ''}
      </button>
    );
  return (
    <div className="notas-fondo">
      <form
        className="notas"
        role="dialog"
        aria-modal="true"
        aria-label="Nota de corrección"
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            cerrar();
          }
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) guardar();
        }}
      >
        <h2>Nota de corrección</h2>
        <p>
          {getUi().lugar || 'Sin nombre'}
          {mira.edificio && ` · mirando a ${mira.edificio}`}
        </p>
        <textarea
          ref={area}
          rows={4}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          aria-label="Qué hay que corregir"
          placeholder="Qué está mal y cómo es en realidad"
        />
        <div>
          <button type="submit" disabled={!texto.trim()}>
            Guardar
          </button>
          <button type="button" onClick={cerrar}>
            Cancelar
          </button>
          {notas.length > 0 && (
            <button type="button" onClick={copiar}>
              Copiar las {notas.length}
            </button>
          )}
          {notas.length > 0 && (
            <button type="button" onClick={borrar}>
              Borrar todas
            </button>
          )}
        </div>
        <p role="status">{aviso}</p>
        {volcado && <pre>{volcado}</pre>}
      </form>
    </div>
  );
}
