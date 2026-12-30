import { useEffect, useState } from 'react';
import { leerNovedades, type Entrada } from '../novedades';

const fecha = new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeZone: 'UTC' });
/** El único marcado que admite un elemento es `código`. */
const conCodigo = (texto: string) => texto.split('`').map((t, i) => (i % 2 ? <code key={i}>{t}</code> : t));

export default function Novedades() {
  const [entradas, setEntradas] = useState<Entrada[] | null>();
  // El historial solo se descarga al abrir este apartado.
  useEffect(() => {
    import('../../CHANGELOG.md?raw').then((m) => setEntradas(leerNovedades(m.default))).catch(() => setEntradas(null));
  }, []);
  if (entradas === undefined) return <p role="status">Cargando…</p>;
  if (entradas === null) return <p role="alert">No se han podido cargar las novedades. Recarga la página.</p>;
  return (
    <div className="novedades">
      {entradas.map((e, i) => (
        <details key={e.version} open={i === 0}>
          <summary>
            <strong>Versión {e.version}</strong> <time dateTime={e.fecha}>{fecha.format(new Date(e.fecha))}</time>
          </summary>
          {e.secciones.map((s) => (
            <section key={s.nombre}>
              <h3>{s.nombre}</h3>
              <ul>
                {s.elementos.map((t) => (
                  <li key={t}>{conCodigo(t)}</li>
                ))}
              </ul>
            </section>
          ))}
        </details>
      ))}
    </div>
  );
}
