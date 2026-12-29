/**
 * Enviar las fotos por correo. `mailto:` no adjunta archivos y compartir no deja fijar el destinatario: según
 * lo que admita el navegador, se comparte el archivo, se comparten las fotos sueltas o se descarga y se adjunta
 * a mano. La web nunca sabe si el correo ha salido.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { asunto, contar, enlaceCorreo, llenarCorreo, MAXIMO_FOTOS, MAXIMO_SUELTAS, type Enviada } from '../campo/envio';
import { reducir } from '../campo/reducir';
import { leerImagen } from '../campo/fotos';
import { archivoDe, documentoLote, type Ficha } from '../campo/lote';
import { respuestasDelEnvio, type Respuesta } from '../campo/respuestas';
import { LARGO_NOMBRE, limpiarNombre } from '../colaboradores';
import { crearZip } from '../campo/zip';
import { CONTACTO } from '../contacto';
import type { OrigenEscena } from '../geografia';
import { aceptarEnvio, envioAceptado, guardarColaborador, leerColaborador } from '../preferencias';

export function entregar(archivo: File) {
  const url = URL.createObjectURL(archivo),
    a = document.createElement('a');
  a.href = url;
  a.download = archivo.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** La hoja de compartir del móvil o, si no la hay, una descarga. Hay que llamarla desde un toque. */
export function compartir(archivo: File) {
  const datos = { files: [archivo] };
  if (!navigator.canShare?.(datos)) {
    entregar(archivo);
    return;
  }
  navigator.share(datos).catch((e) => {
    if ((e as DOMException).name !== 'AbortError') entregar(archivo);
  });
}

type Modo = 'archivo' | 'sueltas' | 'descarga';
const admite = (datos: ShareData) => !!navigator.share && !!navigator.canShare?.(datos);
/** Chrome no comparte ZIP, pero sí imágenes y texto: se prueba con archivos de muestra. */
function modoPosible(): Modo {
  const muestra = (nombre: string, type: string) => new File(['0'], nombre, { type });
  if (admite({ files: [muestra('a.zip', 'application/zip')] })) return 'archivo';
  return admite({ files: [muestra('a.jpg', 'image/jpeg'), muestra('a.txt', 'text/plain')] }) ? 'sueltas' : 'descarga';
}

const copiar = () => navigator.clipboard?.writeText(CONTACTO) ?? Promise.reject(new Error('sin portapapeles'));

type Props = {
  municipio: string;
  pueblo: string;
  origen: OrigenEscena;
  fotos: Ficha[];
  /** Todas las del móvil y las respuestas que habría que mandar. */
  todasLasFotos: Ficha[];
  respuestas: Respuesta[];
  alVolver: () => void;
  alCompartir: (ids: string[], fecha: string, respuestas: string[]) => void;
};

export default function CampoEnvio(props: Props) {
  const [aceptado, setAceptado] = useState(() => envioAceptado());
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titulo.current?.focus();
  }, [aceptado]);
  return (
    <>
      <header>
        <h2 ref={titulo} tabIndex={-1}>
          {aceptado ? 'Enviar por correo' : 'Antes de enviar'}
        </h2>
        <button type="button" onClick={props.alVolver}>
          Volver
        </button>
      </header>
      {aceptado ? (
        <Pasos {...props} />
      ) : (
        <>
          <ul className="campo-condiciones">
            <li className="paso">Procura que no salgan personas ni matrículas.</li>
            <li className="paso">
              Se envían una copia reducida de las fotos, dónde y cuándo se hizo cada una, tus respuestas sobre muros y
              otros sitios y las notas que hayas escrito.
            </li>
            <li className="paso">Al enviarlas autorizas a usarlas para mejorar la maqueta.</li>
            <li className="paso">Las fotos no se publican.</li>
            <li className="paso">Pueden analizarse con herramientas de inteligencia artificial de terceros.</li>
            <li className="paso">Se borran como mucho a los 12 meses. Para retirarlas antes, escribe a {CONTACTO}.</li>
            <li className="paso">Solo pueden enviar los mayores de 18 años.</li>
            <li className="paso">Respetamos a quien no quiere que salga su casa: puede pedirlo en los ajustes.</li>
          </ul>
          <button
            type="button"
            className="principal"
            onClick={() => {
              aceptarEnvio();
              setAceptado(true);
            }}
          >
            Tengo 18 años o más y acepto
          </button>
        </>
      )}
    </>
  );
}

type Preparado = { fotos: Ficha[]; respuestas: Respuesta[]; adjuntos: File[]; modo: Modo; colaborador: string };

/** Sin teclear durante este rato, se vuelve a preparar el archivo con el nombre. */
const PAUSA = 600;

function Pasos({ municipio, pueblo, origen, fotos, todasLasFotos, respuestas, alCompartir }: Props) {
  const posible = useMemo(modoPosible, []);
  // Qué entra en el correo se decide una vez: marcar lo compartido no lo cambia a medio camino.
  const lote = useRef({ fotos, todasLasFotos, respuestas, fecha: new Date() });
  const [copias, setCopias] = useState<Enviada[]>();
  const [modo, setModo] = useState(posible);
  const [preparado, setPreparado] = useState<Preparado>();
  const [enviado, setEnviado] = useState(false);
  const [descargado, setDescargado] = useState(false);
  const [aviso, setAviso] = useState('');
  const [copia, setCopia] = useState('');
  const [fallo, setFallo] = useState(false);
  const [intento, setIntento] = useState(0);
  const [recordado] = useState(() => leerColaborador());
  const [salir, setSalir] = useState(recordado !== null);
  const [escrito, setEscrito] = useState(recordado ?? '');
  const nombre = salir ? limpiarNombre(escrito) : '';
  // El nombre que va dentro del archivo: sigue a lo escrito con una pausa.
  const [colaborador, setColaborador] = useState(nombre);
  // Un archivo ya descargado no se pisa: si luego cambia el nombre, el nuevo se llama de otra forma.
  const [repeticion, setRepeticion] = useState(1);

  useEffect(() => {
    if (nombre === colaborador) return;
    const t = setTimeout(() => {
      setColaborador(nombre);
      if (descargado) {
        setDescargado(false);
        setRepeticion((n) => n + 1);
      }
    }, PAUSA);
    return () => clearTimeout(t);
  }, [nombre, colaborador, descargado]);

  useEffect(() => {
    let vivo = true;
    // De una en una, para no tener todas las originales a la vez en memoria.
    llenarCorreo(
      lote.current.fotos,
      async (ficha) => reducir(ficha, await leerImagen(ficha.id)),
      posible === 'sueltas' ? MAXIMO_SUELTAS : MAXIMO_FOTOS,
    )
      .then((c) => {
        if (vivo) setCopias(c);
      })
      .catch((e) => {
        console.error(e);
        if (vivo) setFallo(true);
      });
    return () => {
      vivo = false;
    };
  }, [posible, intento]);

  // Se prepara antes del toque: compartir exige que sea inmediato.
  useEffect(() => {
    if (!copias) return;
    let vivo = true;
    setPreparado(undefined);
    (async () => {
      const { fecha } = lote.current;
      const van = respuestasDelEnvio(
        lote.current.respuestas,
        lote.current.todasLasFotos,
        copias.map((c) => c.ficha),
        true,
      );
      const sello = fecha.toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
      const datos = JSON.stringify(
        documentoLote(
          municipio,
          origen,
          copias.map((c) => c.ficha),
          fecha,
          modo === 'sueltas',
          van,
          colaborador,
        ),
        null,
        1,
      );
      const nombre = `fotos-${municipio}-${sello}${repeticion > 1 ? `-${repeticion}` : ''}`;
      let adjuntos: File[];
      if (modo === 'sueltas') {
        adjuntos = [new File([datos], `${nombre}.txt`, { type: 'text/plain' })];
        for (const c of copias)
          adjuntos.push(new File([c.datos], archivoDe(c.ficha).slice('fotos/'.length), { type: 'image/jpeg' }));
      } else {
        const texto = new TextEncoder().encode(datos);
        const zip = await crearZip(
          [
            { nombre: 'lote.json', datos: async () => texto },
            ...copias.map((c) => ({ nombre: archivoDe(c.ficha), datos: async () => c.datos })),
          ],
          fecha,
        );
        adjuntos = [new File([zip], `${nombre}.zip`, { type: 'application/zip' })];
      }
      if (vivo) setPreparado({ fotos: copias.map((c) => c.ficha), respuestas: van, adjuntos, modo, colaborador });
    })().catch((e) => {
      console.error(e);
      if (vivo) setFallo(true);
    });
    return () => {
      vivo = false;
    };
  }, [copias, modo, municipio, origen, colaborador, repeticion]);

  if (fallo)
    return (
      <>
        <p role="alert">No se han podido preparar las fotos. Siguen guardadas.</p>
        <button
          type="button"
          className="principal"
          onClick={() => {
            setFallo(false);
            setIntento((n) => n + 1);
          }}
        >
          Reintentar
        </button>
      </>
    );
  // Mientras no coincida con lo escrito, no se puede enviar.
  const listo = preparado && preparado.modo === modo && preparado.colaborador === nombre ? preparado : undefined;
  const titulo = listo ? asunto(pueblo, listo.fotos.length, listo.respuestas.length) : '';
  const quedan = copias ? lote.current.fotos.length - copias.length : 0;
  const anotar = () => {
    if (!listo) return;
    setEnviado(true);
    alCompartir(
      listo.fotos.map((f) => f.id),
      new Date().toISOString(),
      listo.respuestas.map((r) => r.id),
    );
  };
  const copiarDireccion = () =>
    copiar().then(
      () => setCopia('Dirección copiada.'),
      () => setCopia('No se ha podido copiar la dirección: mantén pulsada para copiarla.'),
    );

  /** Sin `await` antes de `share`: iOS solo lo permite dentro del toque. Copiar va primero porque no lo gasta. */
  const compartir = () => {
    if (!listo) return;
    const files = listo.adjuntos;
    const completo = { files, title: titulo, text: `Para: ${CONTACTO}\n${titulo}` };
    const datos = admite(completo) ? completo : { files };
    setAviso('');
    void copiarDireccion();
    if (!admite(datos)) {
      setModo('descarga');
      return;
    }
    navigator.share(datos).then(
      () => {
        anotar();
        setAviso('Compartidas. La web no puede saber si el correo ha salido: compruébalo en tu correo.');
      },
      (e) => {
        if ((e as DOMException).name === 'AbortError') {
          setAviso('No se ha compartido nada. Puedes intentarlo otra vez.');
          return;
        }
        setModo('descarga');
        setAviso('Este navegador no ha podido compartir. Descarga las fotos y adjúntalas tú.');
      },
    );
  };

  const suelta = modo !== 'descarga';
  return (
    <>
      <p role="status" aria-label="Preparación">
        {!listo
          ? 'Preparando las fotos…'
          : `${[listo.fotos.length && contar(listo.fotos.length), listo.respuestas.length && contar(listo.respuestas.length, 'respuesta')].filter(Boolean).join(' y ')}, ${(listo.adjuntos.reduce((n, a) => n + a.size, 0) / 1e6).toLocaleString('es', { maximumFractionDigits: 1 })} MB`}
      </p>
      {quedan > 0 && (
        <p>
          <strong>
            {quedan === 1 ? 'Queda 1 foto pendiente' : `Quedan ${quedan} fotos pendientes`} para el siguiente correo.
          </strong>
        </p>
      )}
      <div className="campo-colaborador">
        <label className="campo-casilla">
          <input
            type="checkbox"
            checked={salir}
            onChange={(e) => {
              const marcada = e.target.checked;
              setSalir(marcada);
              guardarColaborador(marcada ? escrito : null);
            }}
          />
          Quiero salir en los créditos
        </label>
        {salir && (
          <>
            <label className="campo-texto">
              Nombre o apodo
              <input
                type="text"
                value={escrito}
                maxLength={LARGO_NOMBRE}
                autoComplete="nickname"
                autoCapitalize="words"
                enterKeyHint="done"
                aria-describedby="campo-colaborador-aviso"
                // El teclado tapa media pantalla: el campo sube arriba de la hoja.
                onFocus={(e) => e.currentTarget.parentElement!.scrollIntoView({ block: 'start' })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
                onChange={(e) => {
                  setEscrito(e.target.value);
                  guardarColaborador(e.target.value);
                }}
              />
            </label>
            <p id="campo-colaborador-aviso">
              Será público en la web y en el historial del proyecto en GitHub. Puedes retirarlo escribiendo a {CONTACTO}
              , aunque en el historial seguirá.
            </p>
            {!nombre && (
              <p>
                <strong>Sin nombre no saldrás en los créditos. Puedes enviar igual.</strong>
              </p>
            )}
          </>
        )}
      </div>
      {suelta ? (
        <ol>
          <li className="paso">Pulsa «Compartir» y elige tu correo (Mail, Gmail…).</li>
          <li className="paso">En «Para», pega la dirección. Se copia sola al pulsar.</li>
          <li className="paso">Envía el correo.</li>
        </ol>
      ) : (
        <ol>
          <li className="paso">Pulsa «Descargar las fotos».</li>
          <li className="paso">Pulsa «Abrir el correo»: la dirección ya va puesta.</li>
          <li className="paso">
            Adjunta el archivo descargado
            {listo && (
              <>
                {' '}
                (<span className="campo-nombre">{listo.adjuntos[0].name}</span>)
              </>
            )}{' '}
            y envía.
          </li>
        </ol>
      )}
      <div className="campo-direccion">
        <strong>{CONTACTO}</strong>
        <button type="button" onClick={() => void copiarDireccion()}>
          Copiar
        </button>
      </div>
      <p role="status" aria-label="Copia">
        {copia}
      </p>
      <p role="status" aria-label="Envío">
        {aviso}
      </p>
      {suelta ? (
        <button type="button" className={enviado ? undefined : 'principal'} disabled={!listo} onClick={compartir}>
          {enviado ? 'Volver a compartir' : 'Compartir'}
        </button>
      ) : (
        <>
          <button
            type="button"
            className={descargado ? undefined : 'principal'}
            disabled={!listo}
            onClick={() => {
              entregar(listo!.adjuntos[0]);
              setDescargado(true);
            }}
          >
            Descargar las fotos
          </button>
          {descargado && listo && (
            <>
              <a className="boton" href={enlaceCorreo(CONTACTO, titulo, listo.adjuntos[0].name)}>
                Abrir el correo
              </a>
              {!enviado && (
                <button
                  type="button"
                  onClick={() => {
                    anotar();
                    setAviso('Anotadas como compartidas.');
                  }}
                >
                  Ya he enviado el correo
                </button>
              )}
            </>
          )}
        </>
      )}
      {enviado && (
        <p>
          <strong>
            {quedan
              ? 'Para mandar el resto, vuelve y pulsa «Enviar por correo» otra vez.'
              : 'No queda nada por compartir.'}
          </strong>
        </p>
      )}
    </>
  );
}
