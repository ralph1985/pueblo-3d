import { useEffect, useMemo, useRef, useState } from 'react';
import { alternarBrujula, alternarGps, ajusteBrujula, entrada, getUi, rumboFiable, setUi, useUi } from '../entrada';
import { getCasa, setCasa, useCasa } from '../campo/estado';
import { referencias } from '../campo/estados';
import { CAMARA, capturar, useCamara } from '../campo/camara';
import { useMaqueta, type Escena } from '../campo/maqueta';
import { EQUIPO } from '../parametros';
import CampoPlano, { useCapaPlano } from './CampoPlano';
import { MAXIMO_FOTOS, porEnviar } from '../campo/envio';
import {
  borrarRespuestas,
  guardarFoto,
  guardarRespuesta,
  listarFotos,
  listarRespuestas,
  marcarCompartidas,
} from '../campo/fotos';
import { largoDe, lineaDe, respuestaEn } from '../campo/muros';
import { CATEGORIAS, geoDe, idNuevo, lugar, RESPUESTAS, type Respuesta } from '../campo/respuestas';
import CampoMuro from './CampoMuro';
import CampoTutorial from './CampoTutorial';
import { recordarRecorrido, recorridoVisto, type Recorrido } from '../preferencias';
import { archivoDe, crearFicha, type Ficha } from '../campo/lote';
import { compartir } from './CampoEnvio';
import Palanca from './CampoPalanca';
import Sensores from './CampoSensores';
import Casa, { useAvance } from './CampoCasa';
import Lista, { PRIVACIDAD, salida } from './CampoLista';
import './campo.css';

const OJOS = 1.65;
/** Desde estas fotos de la misma casa se avisa: más no suelen aportar. */
const BASTAN = 3;
const APAGADOS = 'GPS y brújula apagados. Si estás en el pueblo, enciéndelos.';
const MODOS = { casa: 'Casa', muro: 'Muro', otro: 'Otra cosa' } as const;

export default function Campo({
  municipio,
  pueblo,
  escena,
  avance: archivo,
}: {
  municipio: string;
  pueblo: string;
  escena?: Escena;
  avance?: string;
}) {
  const dentro = useUi((u) => u.dentro),
    cargado = useUi((u) => u.cargado),
    avance = useUi((u) => u.avance);
  const error = useUi((u) => u.error),
    tapado = useUi((u) => u.mapa || u.panel),
    guiado = useUi((u) => u.guiado);
  const [iniciado, setIniciado] = useState(false);
  const activo = iniciado && dentro;
  /** Tutorial en marcha y, en la pantalla inicial, si se ha pedido volver a verlo. */
  // Un objeto nuevo cada vez: pedirlo otra vez lo empieza de cero.
  const [tutorial, setTutorial] = useState<{ recorrido: Recorrido } | null>(null);
  const [repetir, setRepetir] = useState(false);
  const modo = useCasa((c) => c.modo),
    fotoDe = useCasa((c) => c.fotoDe);
  // Los muros se repasan a pantalla completa y sin cámara, salvo para hacerles una foto.
  const entera = modo === 'muro' && !fotoDe;
  const { video, estado, reintentar } = useCamara(activo && !entera);
  const { mando, centrar, olvidar } = useMaqueta(escena, activo);
  const [fotos, setFotos] = useState<Ficha[]>([]);
  const [aviso, setAviso] = useState('');
  /** Lo último quitado, mientras siga a la vista su aviso. */
  const [deshacer, setDeshacer] = useState<{ texto: string; id: string; antes?: Respuesta } | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const [lista, setLista] = useState(false);
  const [pendiente, setPendiente] = useState<{ ficha: Ficha; jpeg: ArrayBuffer } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  /** Mientras se guarda una respuesta, un segundo toque la anotaría otra vez. */
  const respondiendo = useRef(false);

  useEffect(() => {
    document.documentElement.classList.add('campo');
    return () => document.documentElement.classList.remove('campo');
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('campo-entera', activo && entera);
    return () => document.documentElement.classList.remove('campo-entera');
  }, [activo, entera]);
  useEffect(() => {
    listarFotos(municipio).then(setFotos, () => setAviso('Este navegador no deja guardar fotos.'));
  }, [municipio]);
  const publicado = useAvance(archivo, escena, municipio);
  const refs = useMemo(() => (escena ? referencias(escena.datos.edificios) : null), [escena]);
  const propias = useMemo(() => new Set(fotos.flatMap((f) => f.referencia ?? [])), [fotos]);
  useCapaPlano(refs, publicado, propias, EQUIPO);
  const enPlano = useUi((u) => u.mapa && !u.panel);
  const muro = useCasa((c) => c.muro),
    respuestas = useCasa((c) => c.respuestas),
    punto = useCasa((c) => c.punto);
  const [categoria, setCategoria] = useState<keyof typeof CATEGORIAS>('parque');
  useEffect(() => {
    listarRespuestas(municipio).then(
      (r) => setCasa({ respuestas: r }),
      () => {},
    );
  }, [municipio]);
  const elegida = muro && muro.clase !== undefined ? respuestaEn(respuestas, muro.x, muro.z) : undefined;

  const empezar = (sensores = true) => {
    if (!cargado) return;
    if (!iniciado) {
      // iOS solo da permiso de orientación dentro del gesto: va lo primero.
      if (sensores) {
        alternarBrujula();
        alternarGps();
      }
      void navigator.storage?.persist?.().catch(() => {});
      setIniciado(true);
      const r = sensores ? 'camara' : 'muros';
      if (repetir || !recorridoVisto(r)) setTutorial({ recorrido: r });
    } else if (repetir) repasar();
    setRepetir(false);
    setUi({ dentro: true, tutorial: false });
  };
  /** Vuelve a enseñar el tutorial de lo que se está haciendo. */
  const repasar = () => {
    const r = getCasa().modo === 'muro' ? 'muros' : 'camara';
    if (r === 'camara') setCasa({ modo: 'casa', punto: undefined, fotoDe: undefined });
    setTutorial({ recorrido: r });
  };
  const terminarTutorial = () => {
    if (tutorial) recordarRecorrido(tutorial.recorrido);
    setTutorial(null);
  };

  const guardar = async (ficha: Ficha, jpeg: ArrayBuffer) => {
    try {
      await guardarFoto(ficha, jpeg);
      setFotos((f) => [...f, ficha]);
      setPendiente(null);
      // Con una foto nueva, la respuesta vuelve a estar por enviar: si no, la foto viajaría sin ella.
      const vuelve = getCasa().respuestas.find((r) => r.id === ficha.respuesta && r.compartida);
      if (vuelve) {
        const { compartida: _, ...r } = vuelve;
        await guardarRespuesta(r).catch(() => {});
        setCasa({ respuestas: getCasa().respuestas.map((x) => (x.id === r.id ? r : x)) });
      }
      const misma = ficha.referencia ? fotos.filter((x) => x.referencia === ficha.referencia).length + 1 : 0;
      const sinEnviar = fotos.filter((x) => !x.compartida).length + 1;
      setAviso(
        `Foto guardada${ficha.referencia ? ` · ${ficha.referencia}` : ''}${
          sinEnviar === MAXIMO_FOTOS
            ? `. Ya van ${MAXIMO_FOTOS} sin enviar: mándalas desde «Enviar».`
            : misma >= BASTAN
              ? `. Ya van ${misma} de esta casa: no hacen falta muchas más.`
              : ''
        }`,
      );
    } catch {
      setPendiente({ ficha, jpeg });
      setAviso('');
    }
  };

  const reintentarFoto = async () => {
    if (!pendiente || ocupado) return;
    setOcupado(true);
    try {
      await guardar(pendiente.ficha, pendiente.jpeg);
    } finally {
      setOcupado(false);
    }
  };

  /** Crea o cambia la respuesta sobre lo elegido. Devuelve su id, o null si no se ha podido guardar. */
  const responder = async (
    respuesta: keyof typeof RESPUESTAS,
    extra: { material?: Respuesta & { tipo: 'muro' } extends { material?: infer M } ? M : never; nota?: string } = {},
  ) => {
    if (!escena || !muro || respondiendo.current) return null;
    respondiendo.current = true;
    const { datos } = escena,
      linea = lineaDe(datos.tapias ?? [], muro);
    const r: Respuesta = {
      id: elegida?.id ?? idNuevo(),
      municipio,
      fecha: new Date().toISOString(),
      nota: extra.nota?.trim() ?? '',
      punto: lugar(datos.origen, muro.x, muro.z),
      tipo: 'muro',
      respuesta,
      clase: muro.clase,
      linea,
      geo: geoDe(datos.origen, linea),
      ...(extra.material && { material: extra.material }),
    };
    try {
      await guardarRespuesta(r);
      setCasa({ respuestas: [...getCasa().respuestas.filter((x) => x.id !== r.id), r] });
      if (respuesta === 'no-existe') {
        // Se cierra solo, para seguir con el siguiente.
        const texto =
          muro.clase === 'tapia' && muro.largo && muro.largo < largoDe(datos.tapias![muro.muro]) - 0.5
            ? 'Trozo de muro quitado'
            : 'Muro quitado';
        setDeshacer({ texto, id: r.id, antes: elegida });
        setAviso(texto);
        setCasa({ muro: undefined });
      } else setAviso(`Anotado: ${RESPUESTAS[respuesta].toLowerCase()}`);
      return r.id;
    } catch {
      setAviso('No se ha podido guardar la respuesta.');
      return null;
    } finally {
      respondiendo.current = false;
    }
  };
  const quitar = async (id: string) => {
    try {
      await borrarRespuestas([id]);
      setCasa({ respuestas: getCasa().respuestas.filter((x) => x.id !== id) });
      setAviso('Respuesta quitada');
    } catch {
      setAviso('No se ha podido quitar.');
    }
  };

  const volverAtras = async () => {
    if (!deshacer) return;
    const { id, antes } = deshacer;
    try {
      await (antes ? guardarRespuesta(antes) : borrarRespuestas([id]));
      setCasa({ respuestas: getCasa().respuestas.flatMap((x) => (x.id !== id ? [x] : antes ? [antes] : [])) });
      setAviso('Como estaba');
    } catch {
      setAviso('No se ha podido deshacer.');
    }
  };

  /** Foto y nota de un parque, un árbol o lo que sea: en el punto tocado o, sin él, donde se está. */
  const anotarSitio = async () => {
    const v = video.current;
    if (!escena || !v?.videoWidth || ocupado || pendiente) return;
    const r: Respuesta = {
      id: idNuevo(),
      municipio,
      fecha: new Date().toISOString(),
      nota: nota?.trim() ?? '',
      tipo: 'punto',
      categoria,
      punto: lugar(escena.datos.origen, punto?.x ?? entrada.x, punto?.z ?? entrada.z),
    };
    // Desde ya, no al disparar: un segundo toque mientras se guarda anotaría el sitio otra vez.
    setOcupado(true);
    try {
      try {
        await guardarRespuesta(r);
      } catch {
        setAviso('No se ha podido guardar la nota.');
        return;
      }
      setCasa({ respuestas: [...getCasa().respuestas, r], punto: undefined });
      await disparar(r.id);
    } finally {
      setOcupado(false);
    }
  };

  /** Con `respuesta`, la foto acompaña a un muro u otro sitio y no lleva casa. */
  const disparar = async (respuesta?: string) => {
    const v = video.current;
    if (!escena || !v?.videoWidth || ocupado || pendiente) return;
    const casa = getCasa(),
      lectura = entrada.lecturaGps,
      fiable = rumboFiable();
    if (!respuesta && !fiable && !casa.tocada) {
      setAviso('Antes de la foto, toca la casa en la maqueta.');
      return;
    }
    setOcupado(true);
    setAviso('Guardando…');
    // Los datos se toman en el mismo instante que la imagen, antes de comprimirla.
    const ficha = crearFicha({
      municipio,
      origen: escena.datos.origen,
      ancho: v.videoWidth,
      alto: v.videoHeight,
      nota: nota ?? '',
      // `delante` puede ser de justo antes de apagarse la brújula.
      parte: respuesta ? undefined : (casa.tocada ?? (fiable ? casa.delante : undefined)),
      tocada: !!casa.tocada,
      respuesta,
      gps: lectura && { ...lectura },
      posicion: [entrada.x, entrada.z],
      yaw: entrada.yaw,
      ajuste: fiable ? ajusteBrujula() : null,
      inclinacion: entrada.pitch,
      altura: OJOS + entrada.altura,
    });
    try {
      const jpeg = await capturar(v);
      // Sin rumbo no se sabe si la siguiente es de la misma casa: cada foto pide su toque.
      if (!respuesta && !fiable && getCasa().tocada === casa.tocada) setCasa({ tocada: undefined });
      await guardar(ficha, jpeg);
      setNota(null);
      setCasa({ fotoDe: undefined });
    } catch {
      setAviso('No se ha podido hacer la foto. Prueba otra vez.');
    } finally {
      setOcupado(false);
    }
  };

  if (!activo) {
    return (
      <div className="entrada campo-inicio">
        <div className="tarjeta">
          <h1>Fotografiar casas</h1>
          <p>
            Ayuda a que la maqueta del pueblo se parezca más a la de verdad: haz fotos a las fachadas y envíalas por
            correo.
          </p>
          <p>
            «Empezar» enseña la cámara y la maqueta a la vez, y pide permiso para la cámara, la ubicación y la
            orientación.
          </p>
          <p>{PRIVACIDAD}</p>
          <div className="campo-empezar">
            <button type="button" disabled={!cargado} onClick={() => empezar()}>
              {error
                ? 'No se ha podido cargar el pueblo'
                : !cargado
                  ? `Cargando ${Math.round(avance * 100)} %`
                  : iniciado
                    ? 'Continuar'
                    : 'Empezar'}
            </button>
            {!iniciado && !error && (
              <button
                type="button"
                className="secundario"
                disabled={!cargado}
                onClick={() => {
                  setCasa({ modo: 'muro' });
                  empezar(false);
                }}
              >
                Solo muros, sin cámara
              </button>
            )}
          </div>
          <div className="campo-pie">
            {!error && (iniciado || recorridoVisto('camara') || recorridoVisto('muros')) && (
              <label className="campo-casilla">
                <input type="checkbox" checked={repetir} onChange={(e) => setRepetir(e.target.checked)} />
                Ver el tutorial al entrar
              </label>
            )}
            <a href={salida()}>Salir del modo campo</a>
          </div>
        </div>
      </div>
    );
  }

  const avisos = (
    <div className="campo-aviso">
      <p role="status" aria-label="Fotos">
        {aviso}
      </p>
      {deshacer && aviso === deshacer.texto && (
        <button type="button" onClick={() => void volverAtras()}>
          Deshacer
        </button>
      )}
    </div>
  );
  return (
    <>
      <CampoTutorial
        marcha={tutorial}
        tapado={tapado || lista || !!pendiente || nota !== null}
        enviando={lista}
        fotos={fotos.length}
        alTerminar={terminarTutorial}
      />
      <section className="campo-camara" aria-label="Cámara">
        <video ref={video} playsInline muted autoPlay />
        {estado !== 'activa' && (
          <div className="campo-sin-camara" role="alert">
            <p>{CAMARA[estado]}</p>
            {(estado === 'denegada' || estado === 'ausente' || estado === 'error') && (
              <button type="button" onClick={reintentar}>
                Reintentar
              </button>
            )}
          </div>
        )}
      </section>
      {!tapado && (
        <div className="campo-mandos">
          <Sensores alEncenderGps={olvidar} alTocar={() => setAviso((a) => (a === APAGADOS ? '' : a))} />
          <div className="campo-mira" aria-hidden="true" />
          <div className="campo-arriba">
            <div className="campo-segmentos campo-modos" role="group" aria-label="Qué vas a anotar">
              {(Object.keys(MODOS) as (keyof typeof MODOS)[]).map((m) => (
                <button
                  type="button"
                  key={m}
                  aria-pressed={modo === m}
                  onClick={() => {
                    setCasa({ modo: m, muro: undefined, punto: undefined, fotoDe: undefined });
                    setAviso(m !== 'muro' && !getUi().gps && !getUi().brujula ? APAGADOS : '');
                  }}
                >
                  {MODOS[m]}
                </button>
              ))}
            </div>
            {modo === 'casa' && <Casa refs={refs} avance={publicado} />}
            {entera && !muro && aviso !== deshacer?.texto && (
              <p className="campo-pista">Toca un muro en la maqueta. Si falta uno, toca dónde está.</p>
            )}
            {modo === 'otro' && (
              <div className="campo-sitio">
                <select
                  aria-label="Qué es"
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value as keyof typeof CATEGORIAS)}
                >
                  {Object.entries(CATEGORIAS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <p className="campo-pista">{punto ? 'Punto marcado. Haz la foto.' : 'Toca el sitio y haz la foto.'}</p>
              </div>
            )}
            {entera && avisos}
          </div>
          {nota !== null && modo !== 'muro' && (
            <label className="campo-nota">
              Nota para la próxima foto
              <input
                type="text"
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                autoFocus
                enterKeyHint="done"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
              />
            </label>
          )}
          {!entera && avisos}
          {fotoDe ? (
            <section className="campo-muro" aria-label="Foto del muro">
              <header>
                <strong>Foto del muro</strong>
              </header>
              <div className="campo-fila">
                <button
                  type="button"
                  className="principal"
                  disabled={estado !== 'activa' || ocupado || !!pendiente}
                  onClick={() => void disparar(fotoDe)}
                >
                  Hacer foto
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCasa({ fotoDe: undefined });
                    setAviso('');
                  }}
                >
                  Cancelar
                </button>
              </div>
            </section>
          ) : modo === 'muro' && muro ? (
            <CampoMuro
              key={`${muro.x},${muro.z}`}
              seleccion={muro}
              respuesta={elegida?.tipo === 'muro' ? elegida : undefined}
              tapias={escena?.datos.tapias ?? []}
              alResponder={responder}
              alQuitar={quitar}
            />
          ) : (
            <>
              <Palanca mando={mando} />
              {modo !== 'muro' && (
                <button
                  type="button"
                  className="campo-disparo"
                  aria-label="Hacer foto"
                  disabled={estado !== 'activa' || ocupado || !!pendiente}
                  onClick={() => void (modo === 'otro' ? anotarSitio() : disparar())}
                />
              )}
              <div className="campo-botones">
                {modo !== 'muro' && (
                  <button
                    type="button"
                    aria-expanded={nota !== null}
                    onClick={() => setNota(nota === null ? '' : null)}
                  >
                    {nota?.trim() ? 'Nota ✓' : 'Nota'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={centrar}
                  title={guiado ? 'Quita las correcciones de posición y rumbo' : 'Quita la corrección del rumbo'}
                >
                  Centrar
                </button>
                <button
                  type="button"
                  className={
                    fotos.filter((f) => !f.compartida).length >= MAXIMO_FOTOS ? 'campo-toca-enviar' : undefined
                  }
                  onClick={() => setLista(true)}
                >
                  Enviar · {porEnviar(fotos, false).length + porEnviar(respuestas, false).length}
                </button>
              </div>
            </>
          )}
        </div>
      )}
      {enPlano && refs && (
        <CampoPlano
          refs={refs}
          avance={publicado}
          equipo={EQUIPO}
          locales={{
            muros: respuestas.filter((r) => r.tipo === 'muro').length,
            puntos: respuestas.filter((r) => r.tipo === 'punto').length,
          }}
        />
      )}
      {pendiente && (
        <div className="campo-fondo">
          <div className="campo-hoja" role="alertdialog" aria-label="Foto sin guardar">
            <h2>La foto no se ha guardado</h2>
            <p>
              Puede que no quede espacio. Sigue en memoria: guárdala fuera o libera sitio y reintenta. Si cierras la
              página, se pierde.
            </p>
            <button
              type="button"
              className="principal"
              onClick={() =>
                compartir(new File([pendiente.jpeg], archivoDe(pendiente.ficha).slice(6), { type: 'image/jpeg' }))
              }
            >
              Guardar fuera
            </button>
            <button type="button" disabled={ocupado} onClick={() => void reintentarFoto()}>
              Reintentar
            </button>
            <button type="button" onClick={() => setLista(true)}>
              Ver fotos para liberar sitio
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirm('¿Descartar esta foto? No se podrá recuperar.')) setPendiente(null);
              }}
            >
              Descartar
            </button>
          </div>
        </div>
      )}
      {lista && escena && (
        <Lista
          municipio={municipio}
          pueblo={pueblo}
          datos={escena.datos}
          fotos={fotos}
          respuestas={respuestas}
          alCerrar={() => setLista(false)}
          alVerTutorial={() => {
            setLista(false);
            repasar();
          }}
          alBorrar={(ids) => setFotos((f) => f.filter((x) => !ids.includes(x.id)))}
          alQuitar={quitar}
          alCompartir={(ids, fecha, idsRespuestas) => {
            setFotos((f) => f.map((x) => (ids.includes(x.id) ? { ...x, compartida: fecha } : x)));
            setCasa({
              respuestas: getCasa().respuestas.map((r) =>
                idsRespuestas.includes(r.id) ? { ...r, compartida: fecha } : r,
              ),
            });
            marcarCompartidas(ids, fecha, idsRespuestas).catch(() => setAviso('No se ha podido anotar lo compartido.'));
          }}
        />
      )}
    </>
  );
}
