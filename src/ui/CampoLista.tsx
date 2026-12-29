import { useEffect, useRef, useState } from 'react';
import type { Datos } from '../datos';
import { contar, MAXIMO_FOTOS, porEnviar } from '../campo/envio';
import { borrarFotos, leerImagen } from '../campo/fotos';
import { CATEGORIAS, RESPUESTAS, type Respuesta } from '../campo/respuestas';
import { archivoDe, documentoLote, type Ficha } from '../campo/lote';
import { crearZip } from '../campo/zip';
import CampoEnvio, { compartir } from './CampoEnvio';
import Icono from './Icono';

export const PRIVACIDAD =
  'Las fotos y las respuestas se quedan en este móvil y solo salen si tú las envías o las guardas fuera. Envíalas al terminar: el navegador puede borrar lo guardado.';

type PropsLista = {
  municipio: string;
  pueblo: string;
  datos: Datos;
  fotos: Ficha[];
  respuestas: Respuesta[];
  alCerrar: () => void;
  alVerTutorial: () => void;
  alBorrar: (ids: string[]) => void;
  alQuitar: (id: string) => Promise<void>;
  alCompartir: (ids: string[], fecha: string, respuestas: string[]) => void;
};

export default function Lista({
  municipio,
  pueblo,
  datos,
  fotos,
  respuestas,
  alCerrar,
  alVerTutorial,
  alBorrar,
  alQuitar,
  alCompartir,
}: PropsLista) {
  const [enviando, setEnviando] = useState<Ficha[] | null>(null);
  const [todas, setTodas] = useState(false);
  const compartidas = fotos.filter((f) => f.compartida),
    elegidas = porEnviar(fotos, todas);
  const porMandar = porEnviar(respuestas, todas),
    enviadas = respuestas.filter((r) => r.compartida);
  const [preparado, setPreparado] = useState<{ zip: File; resumen: string; fotos: Ficha[]; respuestas: Respuesta[] }>();
  const [estado, setEstado] = useState('');
  // Si cambia la lista, el ZIP preparado ya no vale, tampoco el que se estuviera preparando.
  const vigente = preparado?.fotos === fotos && preparado.respuestas === respuestas ? preparado : undefined;
  const preparar = async () => {
    setEstado('Preparando el lote…');
    try {
      const fecha = new Date();
      const lote = new TextEncoder().encode(
        JSON.stringify(documentoLote(municipio, datos.origen, fotos, fecha, false, respuestas), null, 1),
      );
      const blob = await crearZip(
        [
          { nombre: 'lote.json', datos: async () => lote },
          ...fotos.map((f) => ({ nombre: archivoDe(f), datos: () => leerImagen(f.id) })),
        ],
        fecha,
      );
      const zip = new File(
        [blob],
        `campo-${municipio}-${fecha.toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-')}.zip`,
        { type: 'application/zip' },
      );
      const resumen = `Lote listo: ${fotos.length} ${fotos.length === 1 ? 'foto' : 'fotos'}${respuestas.length ? `, ${contar(respuestas.length, 'respuesta')}` : ''}, ${(blob.size / 1048576).toLocaleString('es', { maximumFractionDigits: 1 })} MB`;
      setPreparado({ zip, resumen, fotos, respuestas });
      setEstado('');
    } catch (e) {
      console.error(e);
      setEstado('No se ha podido preparar el lote. Las fotos siguen guardadas.');
    }
  };
  const borrar = async (f: Ficha) => {
    if (!confirm(`¿Borrar la foto de ${f.referencia ?? 'sin casa'}? No se podrá recuperar.`)) return;
    try {
      await borrarFotos([f.id]);
      alBorrar([f.id]);
    } catch {
      setEstado('No se ha podido borrar.');
    }
  };
  const borrarCompartidas = async () => {
    const n = compartidas.length;
    if (
      !confirm(
        `¿Borrar de este móvil lo ya compartido (${contar(n, 'foto')}, ${contar(enviadas.length, 'respuesta')})? Comprueba antes que el correo ha salido. No se podrá recuperar.`,
      )
    )
      return;
    const ids = compartidas.map((f) => f.id);
    try {
      await borrarFotos(ids);
      alBorrar(ids);
      for (const r of enviadas) await alQuitar(r.id);
    } catch {
      setEstado('No se ha podido borrar.');
    }
  };
  return (
    <div className="campo-fondo">
      <div className="campo-hoja" role="dialog" aria-modal="true" aria-label="Fotos">
        {enviando ? (
          <CampoEnvio
            municipio={municipio}
            pueblo={pueblo}
            origen={datos.origen}
            fotos={enviando}
            todasLasFotos={fotos}
            respuestas={porMandar}
            alVolver={() => setEnviando(null)}
            alCompartir={alCompartir}
          />
        ) : (
          <>
            <header>
              <h2>
                {respuestas.length
                  ? [fotos.length && contar(fotos.length, 'foto'), contar(respuestas.length, 'respuesta')]
                      .filter(Boolean)
                      .join(' y ')
                  : `Fotos · ${fotos.length}`}
              </h2>
              <button type="button" onClick={alCerrar}>
                Cerrar
              </button>
            </header>
            <p>{PRIVACIDAD}</p>
            <button
              type="button"
              className="principal"
              disabled={!elegidas.length && !porMandar.length}
              onClick={() => setEnviando(elegidas)}
            >
              Enviar por correo
            </button>
            {porMandar.length > 0 && <p>Con {contar(porMandar.length, 'respuesta')} sobre muros y otros sitios.</p>}
            <p>
              {!fotos.length
                ? respuestas.length
                  ? ''
                  : 'Todavía no hay fotos.'
                : !elegidas.length
                  ? 'Ya has compartido todas las fotos.'
                  : elegidas.length > MAXIMO_FOTOS
                    ? `Hay ${elegidas.length}. Cada correo lleva como mucho ${MAXIMO_FOTOS}: las demás esperan al siguiente.`
                    : elegidas.length === 1
                      ? 'Se enviará 1 foto.'
                      : `Se enviarán ${elegidas.length} fotos.`}
            </p>
            {compartidas.length + enviadas.length > 0 && (
              <>
                <label className="campo-casilla">
                  <input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} />
                  Incluir lo ya compartido ({compartidas.length + enviadas.length})
                </label>
                <button type="button" onClick={() => void borrarCompartidas()}>
                  Borrar lo ya compartido
                </button>
              </>
            )}
            <button type="button" className="campo-ayuda" onClick={alVerTutorial}>
              <Icono nombre="ayuda" />
              Ver tutorial
            </button>
            <details>
              <summary>Opciones avanzadas</summary>
              {vigente ? (
                <button type="button" onClick={() => compartir(vigente.zip)}>
                  Guardar o compartir el ZIP
                </button>
              ) : (
                <button
                  type="button"
                  disabled={(!fotos.length && !respuestas.length) || estado === 'Preparando el lote…'}
                  onClick={() => void preparar()}
                >
                  Exportar lote
                </button>
              )}
              <p role="status" aria-label="Estado del lote">
                {vigente?.resumen ?? estado}
              </p>
            </details>
            <ul>
              {respuestas.toReversed().map((r) => {
                const titulo =
                  r.tipo === 'muro' ? `Muro: ${RESPUESTAS[r.respuesta].toLowerCase()}` : CATEGORIAS[r.categoria];
                return (
                  <li key={r.id}>
                    <span>
                      <strong>{titulo}</strong>
                      {fechaCorta(r.fecha)}
                      {r.compartida && <b>Compartida el {fechaCorta(r.compartida)}</b>}
                      {r.nota && <em>{r.nota}</em>}
                    </span>
                    <button
                      type="button"
                      aria-label={`Quitar la respuesta ${titulo}`}
                      onClick={() => void alQuitar(r.id)}
                    >
                      Quitar
                    </button>
                  </li>
                );
              })}
              {fotos.toReversed().map((f) => (
                <li key={f.id}>
                  <Miniatura id={f.id} />
                  <span>
                    <strong>
                      {f.referencia ??
                        (f.respuesta ? nombreDe(respuestas.find((r) => r.id === f.respuesta)) : 'Sin casa')}
                    </strong>
                    {fechaCorta(f.fecha)}
                    {f.compartida && <b>Compartida el {fechaCorta(f.compartida)}</b>}
                    {f.nota && <em>{f.nota}</em>}
                  </span>
                  <button
                    type="button"
                    aria-label={`Borrar la foto de ${f.referencia ?? 'sin casa'}`}
                    onClick={() => void borrar(f)}
                  >
                    Borrar
                  </button>
                </li>
              ))}
            </ul>
            <a href={salida()}>Salir del modo campo</a>
          </>
        )}
      </div>
    </div>
  );
}

/** Lo que rotula una foto sin casa: sin su respuesta no se sabe de qué era. */
const nombreDe = (r?: Respuesta) => (!r ? 'Sin casa' : r.tipo === 'punto' ? 'Otro sitio' : 'Muro');

const fechaCorta = (f: string) =>
  new Date(f).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** La misma dirección sin `?campo`. */
export function salida() {
  const url = new URL(location.href);
  url.searchParams.delete('campo');
  return url.href;
}

/** Se lee del almacén solo cuando la fila está a la vista. */
function Miniatura({ id }: { id: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    let url = '',
      vivo = true;
    const ver = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      ver.disconnect();
      leerImagen(id).then(
        (b) => {
          if (vivo && ref.current) ref.current.src = url = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }));
        },
        () => {},
      );
    });
    ver.observe(ref.current!);
    return () => {
      vivo = false;
      ver.disconnect();
      URL.revokeObjectURL(url);
    };
  }, [id]);
  return <img ref={ref} alt="" width={56} height={56} />;
}
