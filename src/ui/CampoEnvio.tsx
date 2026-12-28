/**
 * Enviar las fotos por correo. `mailto:` no adjunta archivos y compartir no deja fijar el destinatario: según
 * lo que admita el navegador, se comparte el archivo, se comparten las fotos sueltas o se descarga y se adjunta
 * a mano. La web nunca sabe si el correo ha salido.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { asunto, enlaceCorreo, MAXIMO, MAXIMO_SUELTAS, repartir } from '../campo/envio';
import { leerImagen } from '../campo/fotos';
import { archivoDe, documentoLote, type Ficha } from '../campo/lote';
import { crearZip } from '../campo/zip';
import { CONTACTO } from '../contacto';
import type { OrigenEscena } from '../geografia';
import { aceptarEnvio, envioAceptado } from '../preferencias';

export function entregar(archivo: File) {
  const url = URL.createObjectURL(archivo), a = document.createElement('a');
  a.href = url; a.download = archivo.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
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
const contar = (n: number) => `${n} ${n === 1 ? 'foto' : 'fotos'}`;

type Props = {
  municipio: string; pueblo: string; origen: OrigenEscena; fotos: Ficha[];
  alVolver: () => void; alCompartir: (ids: string[], fecha: string) => void;
};

export default function CampoEnvio(props: Props) {
  const [aceptado, setAceptado] = useState(() => envioAceptado());
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => { titulo.current?.focus(); }, [aceptado]);
  return (
    <>
      <header><h2 ref={titulo} tabIndex={-1}>{aceptado ? 'Enviar por correo' : 'Antes de enviar'}</h2><button type="button" onClick={props.alVolver}>Volver</button></header>
      {aceptado ? <Pasos {...props} /> : <>
        <ul className="campo-condiciones">
          <li className="paso">Procura que no salgan personas ni matrículas.</li>
          <li className="paso">Se envían las fotos, dónde y cuándo se hizo cada una y las notas que hayas escrito.</li>
          <li className="paso">Al enviarlas autorizas a usarlas para mejorar la maqueta.</li>
          <li className="paso">Las fotos no se publican.</li>
          <li className="paso">Pueden analizarse con herramientas de inteligencia artificial de terceros.</li>
          <li className="paso">Para retirarlas, escribe a {CONTACTO}.</li>
          <li className="paso">Respetamos a quien no quiere que salga su casa: puede pedirlo en los ajustes.</li>
        </ul>
        <button type="button" className="principal" onClick={() => { aceptarEnvio(); setAceptado(true); }}>Acepto, continuar</button>
      </>}
    </>
  );
}

type Preparado = { numero: number; fotos: Ficha[]; adjuntos: File[]; modo: Modo };

function Pasos({ municipio, pueblo, origen, fotos, alCompartir }: Props) {
  const posible = useMemo(modoPosible, []);
  // El reparto se decide una vez: marcar lo compartido no lo cambia a medio camino.
  const lote = useRef({ fotos, fecha: new Date() });
  const [grupos, setGrupos] = useState<Ficha[][]>();
  const [numero, setNumero] = useState(0);
  const [modo, setModo] = useState(posible);
  const [preparado, setPreparado] = useState<Preparado>();
  const [hecho, setHecho] = useState<number[]>([]);
  const [descargado, setDescargado] = useState(false);
  const [aviso, setAviso] = useState('');
  const [copia, setCopia] = useState('');
  const [fallo, setFallo] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const pesadas = [];
      // De una en una, para no tener todas las imágenes a la vez en memoria.
      for (const ficha of lote.current.fotos) pesadas.push({ ficha, bytes: (await leerImagen(ficha.id)).length });
      if (vivo) setGrupos(repartir(pesadas, MAXIMO, posible === 'sueltas' ? MAXIMO_SUELTAS : Infinity).map((g) => g.map((x) => x.ficha)));
    })().catch((e) => { console.error(e); if (vivo) setFallo(true); });
    return () => { vivo = false; };
  }, [posible, intento]);

  // Se prepara antes del toque: compartir exige que sea inmediato.
  useEffect(() => {
    const grupo = grupos?.[numero];
    if (!grupo) return;
    let vivo = true;
    setPreparado(undefined);
    (async () => {
      const { fecha } = lote.current;
      const sello = fecha.toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');
      const envio = { id: `${municipio}-${sello}`, parte: numero + 1, total: grupos.length };
      const datos = JSON.stringify(documentoLote(municipio, origen, grupo, fecha, envio, modo === 'sueltas'), null, 1);
      const nombre = `fotos-${envio.id}${grupos.length > 1 ? `-${numero + 1}-de-${grupos.length}` : ''}`;
      let adjuntos: File[];
      if (modo === 'sueltas') {
        adjuntos = [new File([datos], `${nombre}.txt`, { type: 'text/plain' })];
        for (const f of grupo) adjuntos.push(new File([await leerImagen(f.id)], archivoDe(f).slice('fotos/'.length), { type: 'image/jpeg' }));
      } else {
        const texto = new TextEncoder().encode(datos);
        const zip = await crearZip([
          { nombre: 'lote.json', datos: async () => texto },
          ...grupo.map((f) => ({ nombre: archivoDe(f), datos: () => leerImagen(f.id) })),
        ], fecha);
        adjuntos = [new File([zip], `${nombre}.zip`, { type: 'application/zip' })];
      }
      if (vivo) setPreparado({ numero, fotos: grupo, adjuntos, modo });
    })().catch((e) => { console.error(e); if (vivo) setFallo(true); });
    return () => { vivo = false; };
  }, [grupos, numero, modo, municipio, origen, intento]);

  if (fallo) return (
    <>
      <p role="alert">No se han podido preparar las fotos. Siguen guardadas.</p>
      <button type="button" className="principal" onClick={() => { setFallo(false); setIntento((n) => n + 1); }}>Reintentar</button>
    </>
  );
  const total = grupos?.length ?? 0;
  const listo = preparado && preparado.numero === numero && preparado.modo === modo ? preparado : undefined;
  const titulo = listo ? asunto(pueblo, listo.fotos.length, numero + 1, total) : '';
  const enviado = hecho.includes(numero);
  const anotar = () => {
    if (!listo) return;
    setHecho((h) => h.includes(numero) ? h : [...h, numero]);
    alCompartir(listo.fotos.map((f) => f.id), new Date().toISOString());
  };
  const irA = (n: number) => { setNumero(n); setDescargado(false); setAviso(''); setCopia(''); };
  const copiarDireccion = () => copiar().then(() => setCopia('Dirección copiada.'), () => setCopia('No se ha podido copiar la dirección: mantén pulsada para copiarla.'));

  /** Sin `await` antes de `share`: iOS solo lo permite dentro del toque. Copiar va primero porque no lo gasta. */
  const compartir = () => {
    if (!listo) return;
    const files = listo.adjuntos;
    const completo = { files, title: titulo, text: `Para: ${CONTACTO}\n${titulo}` };
    const datos = admite(completo) ? completo : { files };
    setAviso('');
    void copiarDireccion();
    if (!admite(datos)) { setModo('descarga'); return; }
    navigator.share(datos).then(
      () => { anotar(); setAviso('Compartidas. La web no puede saber si el correo ha salido: compruébalo en tu correo.'); },
      (e) => {
        if ((e as DOMException).name === 'AbortError') { setAviso('No se ha compartido nada. Puedes intentarlo otra vez.'); return; }
        setModo('descarga');
        setAviso('Este navegador no ha podido compartir. Descarga las fotos y adjúntalas tú.');
      },
    );
  };

  const siguiente = grupos?.findIndex((_, i) => !hecho.includes(i)) ?? -1;
  const suelta = modo !== 'descarga';
  return (
    <>
      {total > 1 && <>
        <p>Son demasiadas para un solo correo: se reparten en {total}.</p>
        <progress max={total} value={hecho.length} aria-label="Correos compartidos" />
      </>}
      <p role="status" aria-label="Preparación">{!listo ? 'Preparando las fotos…'
        : `${total > 1 ? `Correo ${numero + 1} de ${total}: ` : ''}${contar(listo.fotos.length)}, ${(listo.adjuntos.reduce((n, a) => n + a.size, 0) / 1e6).toLocaleString('es', { maximumFractionDigits: 1 })} MB`}</p>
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
          <li className="paso">Adjunta el archivo descargado{listo && <> (<span className="campo-nombre">{listo.adjuntos[0].name}</span>)</>} y envía.</li>
        </ol>
      )}
      <div className="campo-direccion">
        <strong>{CONTACTO}</strong>
        <button type="button" onClick={() => void copiarDireccion()}>Copiar</button>
      </div>
      <p role="status" aria-label="Copia">{copia}</p>
      <p role="status" aria-label="Envío">{aviso}</p>
      {suelta ? (
        <button type="button" className={enviado ? undefined : 'principal'} disabled={!listo} onClick={compartir}>{enviado ? 'Volver a compartir' : 'Compartir'}</button>
      ) : <>
        <button type="button" className={descargado ? undefined : 'principal'} disabled={!listo} onClick={() => { entregar(listo!.adjuntos[0]); setDescargado(true); }}>Descargar las fotos</button>
        {descargado && listo && <>
          <a className="boton" href={enlaceCorreo(CONTACTO, titulo, listo.adjuntos[0].name)}>Abrir el correo</a>
          {!enviado && <button type="button" onClick={() => { anotar(); setAviso('Anotadas como compartidas.'); }}>Ya he enviado el correo</button>}
        </>}
      </>}
      {enviado && (siguiente >= 0
        ? <button type="button" className="principal" onClick={() => irA(siguiente)}>Seguir con el correo {siguiente + 1} de {total}</button>
        : <p><strong>No queda nada por compartir.</strong></p>)}
    </>
  );
}
