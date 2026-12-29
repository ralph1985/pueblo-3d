import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { alternarBrujula, alternarGps, ajusteBrujula, centrarBrujula, entrada, getUi, mirada, setUi, useUi } from '../entrada';
import type { Datos } from '../datos';
import type { Pueblo } from '../mundo/ensamblar';
import { crearCorrector } from '../campo/desvio';
import { getCasa, setCasa, useCasa } from '../campo/estado';
import { cargarAvance, estadosDe, referencias, type Referencia } from '../campo/estados';
import { EQUIPO } from '../parametros';
import CampoPlano, { ASPECTO, useCapaPlano, type AvanceCargado } from './CampoPlano';
import { contar, MAXIMO_FOTOS, porEnviar } from '../campo/envio';
import { borrarFotos, borrarRespuestas, guardarFoto, guardarRespuesta, leerImagen, listarFotos, listarRespuestas, marcarCompartidas } from '../campo/fotos';
import { largoDe, largoInicial, lineaDe, muroEn, puntoDe, respuestaEn } from '../campo/muros';
import { CATEGORIAS, geoDe, idNuevo, lugar, RESPUESTAS, type Respuesta } from '../campo/respuestas';
import CampoMuro from './CampoMuro';
import CampoTutorial from './CampoTutorial';
import { recordarRecorrido, recorridoVisto, type Recorrido } from '../preferencias';
import Icono from './Icono';
import { archivoDe, crearFicha, documentoLote, referenciaDe, type Ficha } from '../campo/lote';
import { crearZip } from '../campo/zip';
import CampoEnvio, { entregar } from './CampoEnvio';
import { palanca, R } from './joystick';
import './campo.css';

const OJOS = 1.65;
/** Al alejarse estos metros, la casa elegida a mano se suelta: si no, las fotos siguientes llevarían su referencia. */
const SOLTAR = 12;
/** Desde estas fotos de la misma casa se avisa: más no suelen aportar. */
const BASTAN = 3;
const APAGADOS = 'GPS y brújula apagados. Si estás en el pueblo, enciéndelos.';
const MODOS = { casa: 'Casa', muro: 'Muro', otro: 'Otra cosa' } as const;
const PRIVACIDAD = 'Las fotos y las respuestas se quedan en este móvil y solo salen si tú las envías o las guardas fuera. Envíalas al terminar: el navegador puede borrar lo guardado.';

type Escena = { datos: Datos; pueblo: Pueblo };
type EstadoCamara = 'apagada' | 'abriendo' | 'activa' | 'denegada' | 'ausente' | 'sin-https' | 'error';
const CAMARA: Record<EstadoCamara, string> = {
  apagada: 'Cámara apagada', abriendo: 'Abriendo la cámara…', activa: '',
  denegada: 'No hay permiso para usar la cámara. Dáselo en los ajustes del navegador.',
  ausente: 'No se encuentra ninguna cámara.',
  'sin-https': 'La cámara solo funciona con HTTPS.',
  error: 'No se ha podido abrir la cámara.',
};

/** La cámara trasera, encendida solo mientras `activa` y la página está a la vista. */
function useCamara(activa: boolean) {
  const video = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<EstadoCamara>('apagada');
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    if (!activa) return;
    let pista: MediaStream | null = null, turno = 0;
    const apagar = () => {
      turno++;
      pista?.getTracks().forEach((t) => t.stop());
      pista = null;
      if (video.current) video.current.srcObject = null;
      setEstado('apagada');
    };
    const abrir = async () => {
      apagar();
      if (document.hidden) return;
      if (!window.isSecureContext) { setEstado('sin-https'); return; }
      if (!navigator.mediaDevices?.getUserMedia) { setEstado('ausente'); return; }
      const mio = turno;
      setEstado('abriendo');
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 4032 }, height: { ideal: 3024 } },
        });
        // Mientras se pedía permiso se ha podido ocultar la página o salir.
        if (mio !== turno) { s.getTracks().forEach((t) => t.stop()); return; }
        pista = s;
        s.getVideoTracks()[0]?.addEventListener('ended', () => { if (mio === turno) setEstado('error'); });
        const v = video.current!;
        v.srcObject = s;
        await v.play().catch(() => {});
        if (mio === turno) setEstado('activa');
      } catch (e) {
        if (mio !== turno) return;
        const n = (e as DOMException).name;
        setEstado(n === 'NotAllowedError' || n === 'SecurityError' ? 'denegada' : n === 'NotFoundError' || n === 'OverconstrainedError' ? 'ausente' : 'error');
      }
    };
    const visibilidad = () => { if (document.hidden) apagar(); else void abrir(); };
    const volver = (e: PageTransitionEvent) => { if (e.persisted) void abrir(); };
    document.addEventListener('visibilitychange', visibilidad);
    addEventListener('pagehide', apagar);
    addEventListener('pageshow', volver);
    void abrir();
    return () => {
      document.removeEventListener('visibilitychange', visibilidad);
      removeEventListener('pagehide', apagar);
      removeEventListener('pageshow', volver);
      apagar();
    };
  }, [activa, intento]);
  return { video, estado, reintentar: () => setIntento((n) => n + 1) };
}

/**
 * Corrige la posición y averigua la casa que se tiene delante. Un toque en la maqueta elige otra.
 */
function useMaqueta(escena: Escena | undefined, activo: boolean) {
  const mando = useRef({ tocando: false });
  const corrector = useRef<ReturnType<typeof crearCorrector> | null>(null);
  useEffect(() => {
    if (!escena) return;
    const { paredes, libre } = escena.pueblo;
    const c = crearCorrector({ libre, mover: (x, z, dx, dz) => paredes.mover(x, z, dx, dz, 0.35) });
    corrector.current = c;
    entrada.corregir = (gps, dt) => c.corregir(gps, {
      tocando: mando.current.tocando, ejeX: entrada.joyX, ejeY: entrada.joyY, yaw: entrada.yaw, dt,
      precision: entrada.lecturaGps?.precision ?? 0,
    });
    return () => { entrada.corregir = null; corrector.current = null; };
  }, [escena]);
  useEffect(() => {
    if (!activo) return;
    let elegidaEn = { x: 0, z: 0 };
    const mirar = () => {
      if (getCasa().tocada && Math.hypot(entrada.x - elegidaEn.x, entrada.z - elegidaEn.z) > SOLTAR) setCasa({ tocada: undefined });
      if (!document.hidden && !getCasa().tocada) setCasa({ delante: mirada.leer?.().edificio });
    };
    const reloj = setInterval(mirar, 400);
    // La capa táctil tapa el lienzo: el toque se reconoce aquí, y solo si no llega a ser un arrastre.
    let toque: { id: number; x: number; y: number; t: number } | null = null;
    const abajo = (e: PointerEvent) => {
      const sobre = (e.target as Element).closest?.('.tactil, .campo-maqueta');
      toque = sobre && e.isPrimary ? { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
    };
    const arriba = (e: PointerEvent) => {
      const q = toque;
      toque = null;
      if (!q || q.id !== e.pointerId || e.timeStamp - q.t > 600 || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 9) return;
      const r = document.querySelector('.campo-maqueta')?.getBoundingClientRect();
      if (!r || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
      const visto = mirada.leer?.(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
      if (!visto?.punto) return;
      let [x, , z] = visto.punto;
      const enMuro = getCasa().modo === 'muro';
      if (getCasa().fotoDe) return;
      if (getCasa().modo === 'otro') { setCasa({ punto: { x, z } }); return; }
      // Tocar un muro lo elige también desde el modo casa.
      if (visto.tapia || enMuro) {
        const tapias = escena?.datos.tapias ?? [], cerca = muroEn(tapias, x, z, visto.tapia ? 1.5 : 0.8);
        // Un muro ya quitado se toca en el suelo: el punto se lleva a su línea para dar con la respuesta.
        if (cerca && !visto.tapia) [x, z] = puntoDe(tapias[cerca.muro], cerca.s);
        setCasa({ modo: 'muro', muro: cerca ? { clase: 'tapia', muro: cerca.muro, s: cerca.s, largo: largoInicial(tapias[cerca.muro]), x, z } : { clase: visto.tapia ? 'contencion' : null, x, z } });
      } else if (visto.edificio) { elegidaEn = { x: entrada.x, z: entrada.z }; setCasa({ tocada: visto.edificio }); }
    };
    addEventListener('pointerdown', abajo, true);
    addEventListener('pointerup', arriba, true);
    return () => {
      clearInterval(reloj);
      removeEventListener('pointerdown', abajo, true);
      removeEventListener('pointerup', arriba, true);
    };
  }, [activo, escena]);
  const centrar = () => { corrector.current?.centrar(); centrarBrujula(); };
  /** Al volver a encender el GPS se parte de la lectura, sin la corrección de antes. */
  const olvidar = () => corrector.current?.centrar();
  return { mando, centrar, olvidar };
}

/** Palanca fija. Con GPS corrige la posición; sin él, anda. */
function Palanca({ mando }: { mando: React.RefObject<{ tocando: boolean }> }) {
  const guiado = useUi((u) => u.guiado);
  const pomo = useRef<HTMLDivElement>(null);
  const dedo = useRef<number | null>(null);
  const mover = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const p = palanca(r.left + r.width / 2, r.top + r.height / 2, e.clientX, e.clientY, false);
    entrada.joyX = p.ejeX; entrada.joyY = p.ejeY;
    pomo.current!.style.transform = `translate(${(p.dx * 34) / R}px, ${(p.dy * 34) / R}px)`;
  };
  const soltar = useCallback(() => {
    if (dedo.current === null) return;
    dedo.current = null;
    mando.current.tocando = false;
    entrada.joyX = entrada.joyY = 0;
    if (pomo.current) pomo.current.style.transform = '';
  }, [mando]);
  useEffect(() => {
    addEventListener('blur', soltar); addEventListener('orientationchange', soltar);
    document.addEventListener('visibilitychange', soltar);
    return () => {
      soltar();
      removeEventListener('blur', soltar); removeEventListener('orientationchange', soltar);
      document.removeEventListener('visibilitychange', soltar);
    };
  }, [soltar]);
  return (
    <div className="campo-palanca" role="group" aria-label={guiado ? 'Corregir la posición' : 'Andar'}
      onPointerDown={(e) => {
        if (dedo.current !== null) return;
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        dedo.current = e.pointerId;
        mando.current.tocando = true;
        mover(e);
      }}
      onPointerMove={(e) => { if (e.pointerId === dedo.current) mover(e); }}
      onPointerUp={soltar} onPointerCancel={soltar} onLostPointerCapture={soltar}>
      <div className="pomo" ref={pomo} />
      <span>{guiado ? 'Posición' : 'Andar'}</span>
    </div>
  );
}

/** El avance publicado. Opcional: si falta o no vale, se dice y no se inventan cifras. */
function useAvance(archivo: string | undefined, escena: Escena | undefined, municipio: string) {
  const [avance, setAvance] = useState<AvanceCargado>(archivo ? undefined : 'sin-datos');
  useEffect(() => {
    if (!escena || !archivo) return;
    cargarAvance(import.meta.env.BASE_URL, archivo, escena.datos, municipio).then(setAvance, (e) => {
      console.warn('Avance del pueblo omitido', e);
      setAvance('fallo');
    });
  }, [archivo, escena, municipio]);
  return avance;
}

/** «Ya está» o «faltan fotos»; para el equipo, el estado exacto. Solo de las casas, salvo lo ya terminado. */
function estadoDe(id: string, refs: Map<string, Referencia> | null, avance: AvanceCargado) {
  if (!refs || typeof avance !== 'object') return '';
  const ref = referenciaDe(id), e = estadosDe(avance).get(ref) ?? 'sinDatos';
  if (!refs.get(ref)?.casa && e !== 'terminada') return '';
  return EQUIPO ? ASPECTO[e].detalle : ASPECTO[e].vecino;
}

function Casa({ refs, avance }: { refs: Map<string, Referencia> | null; avance: AvanceCargado }) {
  const tocada = useCasa((c) => c.tocada), delante = useCasa((c) => c.delante);
  const id = tocada ?? delante;
  const estado = id ? estadoDe(id, refs, avance) : '';
  return (
    <div className="campo-casa">
      <p aria-live="polite">
        <strong>{id ? referenciaDe(id) : 'Sin casa delante'}</strong>
        {estado && <b>{estado}</b>}
        <span>{id ? `${id.includes('_part') ? `${id.slice(id.indexOf('_part') + 1)} · ` : ''}${tocada ? 'elegida' : 'automática'}` : 'Mira a una o tócala'}</span>
      </p>
      {tocada && <button type="button" onClick={() => setCasa({ tocada: undefined })}>Volver a automática</button>}
    </div>
  );
}

/** La foto a la resolución real del vídeo. */
async function capturar(v: HTMLVideoElement) {
  const c = document.createElement('canvas');
  c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext('2d')!.drawImage(v, 0, 0);
  const blob = await new Promise<Blob | null>((bien) => c.toBlob(bien, 'image/jpeg', 0.92));
  // Safari retiene la memoria del lienzo si no se vacía.
  c.width = c.height = 0;
  if (!blob) throw new Error('sin imagen');
  return blob.arrayBuffer();
}

/** La hoja de compartir del móvil o, si no la hay, una descarga. Hay que llamarla desde un toque. */
function compartir(archivo: File) {
  const datos = { files: [archivo] };
  if (!navigator.canShare?.(datos)) { entregar(archivo); return; }
  navigator.share(datos).catch((e) => { if ((e as DOMException).name !== 'AbortError') entregar(archivo); });
}

/** Enciende y apaga el GPS y la brújula. Tras un fallo, el mismo botón lo reintenta sin recargar. */
function Sensores({ alEncenderGps, alTocar }: { alEncenderGps: () => void; alTocar: () => void }) {
  const gps = useUi((u) => u.gps?.estado), brujula = useUi((u) => u.brujula);
  const falloGps = gps === 'denegado' || gps === 'sin-https' || gps === 'sin-soporte';
  const falloBrujula = brujula === 'denegado' || brujula === 'sin-https' || brujula === 'sin-sensor';
  // Se llama directamente desde el toque: iOS solo pide la orientación así.
  return (
    <div className="campo-sensores" role="group" aria-label="Sensores">
      <button type="button" aria-label={falloGps ? 'Reintentar GPS' : 'GPS'} aria-pressed={!!gps && !falloGps}
        onClick={() => { if (!gps || falloGps) alEncenderGps(); alternarGps(); alTocar(); }}>
        <Icono nombre={falloGps ? 'reiniciar' : 'ubicacion'} /><span>GPS</span>
      </button>
      <button type="button" aria-label={falloBrujula ? 'Reintentar brújula' : 'Brújula'} aria-pressed={!!brujula && !falloBrujula} onClick={() => { alternarBrujula(); alTocar(); }}>
        <Icono nombre={falloBrujula ? 'reiniciar' : 'brujula'} /><span>Brújula</span>
      </button>
    </div>
  );
}

export default function Campo({ municipio, pueblo, escena, avance: archivo }: { municipio: string; pueblo: string; escena?: Escena; avance?: string }) {
  const dentro = useUi((u) => u.dentro), cargado = useUi((u) => u.cargado), avance = useUi((u) => u.avance);
  const error = useUi((u) => u.error), tapado = useUi((u) => u.mapa || u.panel), guiado = useUi((u) => u.guiado);
  const [iniciado, setIniciado] = useState(false);
  const activo = iniciado && dentro;
  /** Tutorial en marcha y, en la pantalla inicial, si se ha pedido volver a verlo. */
  // Un objeto nuevo cada vez: pedirlo otra vez lo empieza de cero.
  const [tutorial, setTutorial] = useState<{ recorrido: Recorrido } | null>(null);
  const [repetir, setRepetir] = useState(false);
  const modo = useCasa((c) => c.modo), fotoDe = useCasa((c) => c.fotoDe);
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
  const refs = useMemo(() => escena ? referencias(escena.datos.edificios) : null, [escena]);
  const propias = useMemo(() => new Set(fotos.flatMap((f) => f.referencia ?? [])), [fotos]);
  useCapaPlano(refs, publicado, propias, EQUIPO);
  const enPlano = useUi((u) => u.mapa && !u.panel);
  const muro = useCasa((c) => c.muro), respuestas = useCasa((c) => c.respuestas), punto = useCasa((c) => c.punto);
  const [categoria, setCategoria] = useState<keyof typeof CATEGORIAS>('parque');
  useEffect(() => {
    listarRespuestas(municipio).then((r) => setCasa({ respuestas: r }), () => {});
  }, [municipio]);
  const elegida = muro && muro.clase !== undefined ? respuestaEn(respuestas, muro.x, muro.z) : undefined;

  const empezar = (sensores = true) => {
    if (!cargado) return;
    if (!iniciado) {
      // iOS solo da permiso de orientación dentro del gesto: va lo primero.
      if (sensores) { alternarBrujula(); alternarGps(); }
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
        setCasa({ respuestas: getCasa().respuestas.map((x) => x.id === r.id ? r : x) });
      }
      const misma = ficha.referencia ? fotos.filter((x) => x.referencia === ficha.referencia).length + 1 : 0;
      const sinEnviar = fotos.filter((x) => !x.compartida).length + 1;
      setAviso(`Foto guardada${ficha.referencia ? ` · ${ficha.referencia}` : ''}${
        sinEnviar === MAXIMO_FOTOS ? `. Ya van ${MAXIMO_FOTOS} sin enviar: mándalas desde «Enviar».`
          : misma >= BASTAN ? `. Ya van ${misma} de esta casa: no hacen falta muchas más.` : ''}`);
    } catch {
      setPendiente({ ficha, jpeg });
      setAviso('');
    }
  };

  /** Crea o cambia la respuesta sobre lo elegido. Devuelve su id, o null si no se ha podido guardar. */
  const responder = async (respuesta: keyof typeof RESPUESTAS, extra: { material?: Respuesta & { tipo: 'muro' } extends { material?: infer M } ? M : never; nota?: string } = {}) => {
    if (!escena || !muro) return null;
    const { datos } = escena, linea = lineaDe(datos.tapias ?? [], muro);
    const r: Respuesta = {
      id: elegida?.id ?? idNuevo(), municipio, fecha: new Date().toISOString(), nota: extra.nota?.trim() ?? '',
      punto: lugar(datos.origen, muro.x, muro.z), tipo: 'muro', respuesta, clase: muro.clase,
      linea, geo: geoDe(datos.origen, linea), ...(extra.material && { material: extra.material }),
    };
    try {
      await guardarRespuesta(r);
      setCasa({ respuestas: [...getCasa().respuestas.filter((x) => x.id !== r.id), r] });
      if (respuesta === 'no-existe') {
        // Se cierra solo, para seguir con el siguiente.
        const texto = muro.clase === 'tapia' && muro.largo && muro.largo < largoDe(datos.tapias![muro.muro]) - 0.5 ? 'Trozo de muro quitado' : 'Muro quitado';
        setDeshacer({ texto, id: r.id, antes: elegida });
        setAviso(texto);
        setCasa({ muro: undefined });
      } else setAviso(`Anotado: ${RESPUESTAS[respuesta].toLowerCase()}`);
      return r.id;
    } catch {
      setAviso('No se ha podido guardar la respuesta.');
      return null;
    }
  };
  const quitar = async (id: string) => {
    try {
      await borrarRespuestas([id]);
      setCasa({ respuestas: getCasa().respuestas.filter((x) => x.id !== id) });
      setAviso('Respuesta quitada');
    } catch { setAviso('No se ha podido quitar.'); }
  };

  const volverAtras = async () => {
    if (!deshacer) return;
    const { id, antes } = deshacer;
    try {
      await (antes ? guardarRespuesta(antes) : borrarRespuestas([id]));
      setCasa({ respuestas: getCasa().respuestas.flatMap((x) => x.id !== id ? [x] : antes ? [antes] : []) });
      setAviso('Como estaba');
    } catch { setAviso('No se ha podido deshacer.'); }
  };

  /** Foto y nota de un parque, un árbol o lo que sea: en el punto tocado o, sin él, donde se está. */
  const anotarSitio = async () => {
    const v = video.current;
    if (!escena || !v?.videoWidth || ocupado || pendiente) return;
    const r: Respuesta = {
      id: idNuevo(), municipio, fecha: new Date().toISOString(), nota: nota?.trim() ?? '', tipo: 'punto', categoria,
      punto: lugar(escena.datos.origen, punto?.x ?? entrada.x, punto?.z ?? entrada.z),
    };
    try {
      await guardarRespuesta(r);
    } catch {
      setAviso('No se ha podido guardar la nota.');
      return;
    }
    setCasa({ respuestas: [...getCasa().respuestas, r], punto: undefined });
    await disparar(r.id);
  };

  /** Con `respuesta`, la foto acompaña a un muro u otro sitio y no lleva casa. */
  const disparar = async (respuesta?: string) => {
    const v = video.current;
    if (!escena || !v?.videoWidth || ocupado || pendiente) return;
    setOcupado(true); setAviso('Guardando…');
    const casa = getCasa(), lectura = entrada.lecturaGps;
    // Los datos se toman en el mismo instante que la imagen, antes de comprimirla.
    const ficha = crearFicha({
      municipio, origen: escena.datos.origen, ancho: v.videoWidth, alto: v.videoHeight, nota: nota ?? '',
      parte: respuesta ? undefined : casa.tocada ?? casa.delante, tocada: !!casa.tocada, respuesta, gps: lectura && { ...lectura },
      posicion: [entrada.x, entrada.z], yaw: entrada.yaw,
      ajuste: entrada.orientacion && getUi().brujula === 'activa' ? ajusteBrujula() : null,
      inclinacion: entrada.pitch, altura: OJOS + entrada.altura,
    });
    try {
      await guardar(ficha, await capturar(v));
      setNota(null);
      setCasa({ fotoDe: undefined });
    } catch {
      setAviso('No se ha podido hacer la foto. Prueba otra vez.');
    } finally { setOcupado(false); }
  };

  if (!activo) {
    return (
      <div className="entrada campo-inicio">
        <div className="tarjeta">
          <h1>Fotografiar casas</h1>
          <p>Ayuda a que la maqueta del pueblo se parezca más a la de verdad: haz fotos a las fachadas y envíalas por correo.</p>
          <p>«Empezar» enseña la cámara y la maqueta a la vez, y pide permiso para la cámara, la ubicación y la orientación.</p>
          <p>{PRIVACIDAD}</p>
          <div className="campo-empezar">
          <button type="button" disabled={!cargado} onClick={() => empezar()}>
            {error ? 'No se ha podido cargar el pueblo' : !cargado ? `Cargando ${Math.round(avance * 100)} %` : iniciado ? 'Continuar' : 'Empezar'}
          </button>
          {!iniciado && !error && <button type="button" className="secundario" disabled={!cargado} onClick={() => { setCasa({ modo: 'muro' }); empezar(false); }}>Solo muros, sin cámara</button>}
          </div>
          <div className="campo-pie">
            {!error && (iniciado || recorridoVisto('camara') || recorridoVisto('muros')) && (
              <label className="campo-casilla"><input type="checkbox" checked={repetir} onChange={(e) => setRepetir(e.target.checked)} />Ver el tutorial al entrar</label>
            )}
            <a href={salida()}>Salir del modo campo</a>
          </div>
        </div>
      </div>
    );
  }

  const avisos = (
    <div className="campo-aviso">
      <p role="status" aria-label="Fotos">{aviso}</p>
      {deshacer && aviso === deshacer.texto && <button type="button" onClick={() => void volverAtras()}>Deshacer</button>}
    </div>
  );
  return (
    <>
      <CampoTutorial marcha={tutorial} tapado={tapado || lista || !!pendiente || nota !== null} enviando={lista} fotos={fotos.length} alTerminar={terminarTutorial} />
      <section className="campo-camara" aria-label="Cámara">
        <video ref={video} playsInline muted autoPlay />
        {estado !== 'activa' && (
          <div className="campo-sin-camara" role="alert">
            <p>{CAMARA[estado]}</p>
            {(estado === 'denegada' || estado === 'ausente' || estado === 'error') && <button type="button" onClick={reintentar}>Reintentar</button>}
          </div>
        )}
      </section>
      {!tapado && (
        <div className="campo-mandos">
          <Sensores alEncenderGps={olvidar} alTocar={() => setAviso((a) => a === APAGADOS ? '' : a)} />
          <div className="campo-mira" aria-hidden="true" />
          <div className="campo-arriba">
            <div className="campo-segmentos campo-modos" role="group" aria-label="Qué vas a anotar">
              {(Object.keys(MODOS) as (keyof typeof MODOS)[]).map((m) => (
                <button type="button" key={m} aria-pressed={modo === m} onClick={() => { setCasa({ modo: m, muro: undefined, punto: undefined, fotoDe: undefined }); setAviso(m !== 'muro' && !getUi().gps && !getUi().brujula ? APAGADOS : ''); }}>{MODOS[m]}</button>
              ))}
            </div>
            {modo === 'casa' && <Casa refs={refs} avance={publicado} />}
            {entera && !muro && aviso !== deshacer?.texto && <p className="campo-pista">Toca un muro en la maqueta. Si falta uno, toca dónde está.</p>}
            {modo === 'otro' && (
              <div className="campo-sitio">
                <select aria-label="Qué es" value={categoria} onChange={(e) => setCategoria(e.target.value as keyof typeof CATEGORIAS)}>
                  {Object.entries(CATEGORIAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <p className="campo-pista">{punto ? 'Punto marcado. Haz la foto.' : 'Toca el sitio y haz la foto.'}</p>
              </div>
            )}
            {entera && avisos}
          </div>
          {nota !== null && modo !== 'muro' && (
            <label className="campo-nota">Nota para la próxima foto
              <input type="text" value={nota} onChange={(e) => setNota(e.target.value)} autoFocus enterKeyHint="done"
                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
            </label>
          )}
          {!entera && avisos}
          {fotoDe ? (
            <section className="campo-muro" aria-label="Foto del muro">
              <header><strong>Foto del muro</strong></header>
              <div className="campo-fila">
                <button type="button" className="principal" disabled={estado !== 'activa' || ocupado || !!pendiente} onClick={() => void disparar(fotoDe)}>Hacer foto</button>
                <button type="button" onClick={() => { setCasa({ fotoDe: undefined }); setAviso(''); }}>Cancelar</button>
              </div>
            </section>
          ) : modo === 'muro' && muro ? (
            <CampoMuro key={`${muro.x},${muro.z}`} seleccion={muro} respuesta={elegida?.tipo === 'muro' ? elegida : undefined} tapias={escena?.datos.tapias ?? []} alResponder={responder} alQuitar={quitar} />
          ) : <>
          <Palanca mando={mando} />
          {modo !== 'muro' && <button type="button" className="campo-disparo" aria-label="Hacer foto" disabled={estado !== 'activa' || ocupado || !!pendiente} onClick={() => void (modo === 'otro' ? anotarSitio() : disparar())} />}
          <div className="campo-botones">
            {modo !== 'muro' && <button type="button" aria-expanded={nota !== null} onClick={() => setNota(nota === null ? '' : null)}>{nota?.trim() ? 'Nota ✓' : 'Nota'}</button>}
            <button type="button" onClick={centrar} title={guiado ? 'Quita las correcciones de posición y rumbo' : 'Quita la corrección del rumbo'}>Centrar</button>
            <button type="button" className={fotos.filter((f) => !f.compartida).length >= MAXIMO_FOTOS ? 'campo-toca-enviar' : undefined} onClick={() => setLista(true)}>Enviar · {porEnviar(fotos, false).length + porEnviar(respuestas, false).length}</button>
          </div>
          </>}
        </div>
      )}
      {enPlano && refs && <CampoPlano refs={refs} avance={publicado} equipo={EQUIPO} locales={{ muros: respuestas.filter((r) => r.tipo === 'muro').length, puntos: respuestas.filter((r) => r.tipo === 'punto').length }} />}
      {pendiente && (
        <div className="campo-fondo">
          <div className="campo-hoja" role="alertdialog" aria-label="Foto sin guardar">
            <h2>La foto no se ha guardado</h2>
            <p>Puede que no quede espacio. Sigue en memoria: guárdala fuera o libera sitio y reintenta. Si cierras la página, se pierde.</p>
            <button type="button" className="principal" onClick={() => compartir(new File([pendiente.jpeg], archivoDe(pendiente.ficha).slice(6), { type: 'image/jpeg' }))}>Guardar fuera</button>
            <button type="button" onClick={() => void guardar(pendiente.ficha, pendiente.jpeg)}>Reintentar</button>
            <button type="button" onClick={() => setLista(true)}>Ver fotos para liberar sitio</button>
            <button type="button" onClick={() => { if (confirm('¿Descartar esta foto? No se podrá recuperar.')) setPendiente(null); }}>Descartar</button>
          </div>
        </div>
      )}
      {lista && escena && <Lista municipio={municipio} pueblo={pueblo} datos={escena.datos} fotos={fotos} respuestas={respuestas}
        alCerrar={() => setLista(false)} alVerTutorial={() => { setLista(false); repasar(); }} alBorrar={(ids) => setFotos((f) => f.filter((x) => !ids.includes(x.id)))} alQuitar={quitar}
        alCompartir={(ids, fecha, idsRespuestas) => {
          setFotos((f) => f.map((x) => ids.includes(x.id) ? { ...x, compartida: fecha } : x));
          setCasa({ respuestas: getCasa().respuestas.map((r) => idsRespuestas.includes(r.id) ? { ...r, compartida: fecha } : r) });
          marcarCompartidas(ids, fecha, idsRespuestas).catch(() => setAviso('No se ha podido anotar lo compartido.'));
        }} />}
    </>
  );
}

type PropsLista = {
  municipio: string; pueblo: string; datos: Datos; fotos: Ficha[]; respuestas: Respuesta[]; alCerrar: () => void;
  alVerTutorial: () => void; alBorrar: (ids: string[]) => void; alQuitar: (id: string) => Promise<void>;
  alCompartir: (ids: string[], fecha: string, respuestas: string[]) => void;
};

function Lista({ municipio, pueblo, datos, fotos, respuestas, alCerrar, alVerTutorial, alBorrar, alQuitar, alCompartir }: PropsLista) {
  const [enviando, setEnviando] = useState<Ficha[] | null>(null);
  const [todas, setTodas] = useState(false);
  const compartidas = fotos.filter((f) => f.compartida), elegidas = porEnviar(fotos, todas);
  const porMandar = porEnviar(respuestas, todas), enviadas = respuestas.filter((r) => r.compartida);
  const [zip, setZip] = useState<File | null>(null);
  const [estado, setEstado] = useState('');
  // Si cambia la lista, el ZIP preparado ya no vale.
  useEffect(() => { setZip(null); }, [fotos, respuestas]);
  const preparar = async () => {
    setEstado('Preparando el lote…');
    try {
      const fecha = new Date();
      const lote = new TextEncoder().encode(JSON.stringify(documentoLote(municipio, datos.origen, fotos, fecha, false, respuestas), null, 1));
      const blob = await crearZip([
        { nombre: 'lote.json', datos: async () => lote },
        ...fotos.map((f) => ({ nombre: archivoDe(f), datos: () => leerImagen(f.id) })),
      ], fecha);
      setZip(new File([blob], `campo-${municipio}-${fecha.toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-')}.zip`, { type: 'application/zip' }));
      setEstado(`Lote listo: ${fotos.length} ${fotos.length === 1 ? 'foto' : 'fotos'}${respuestas.length ? `, ${contar(respuestas.length, 'respuesta')}` : ''}, ${(blob.size / 1048576).toLocaleString('es', { maximumFractionDigits: 1 })} MB`);
    } catch (e) {
      console.error(e);
      setEstado('No se ha podido preparar el lote. Las fotos siguen guardadas.');
    }
  };
  const borrar = async (f: Ficha) => {
    if (!confirm(`¿Borrar la foto de ${f.referencia ?? 'sin casa'}? No se podrá recuperar.`)) return;
    try { await borrarFotos([f.id]); alBorrar([f.id]); } catch { setEstado('No se ha podido borrar.'); }
  };
  const borrarCompartidas = async () => {
    const n = compartidas.length;
    if (!confirm(`¿Borrar de este móvil lo ya compartido (${contar(n, 'foto')}, ${contar(enviadas.length, 'respuesta')})? Comprueba antes que el correo ha salido. No se podrá recuperar.`)) return;
    const ids = compartidas.map((f) => f.id);
    try { await borrarFotos(ids); alBorrar(ids); for (const r of enviadas) await alQuitar(r.id); } catch { setEstado('No se ha podido borrar.'); }
  };
  return (
    <div className="campo-fondo">
      <div className="campo-hoja" role="dialog" aria-modal="true" aria-label="Fotos">
        {enviando ? <CampoEnvio municipio={municipio} pueblo={pueblo} origen={datos.origen} fotos={enviando} todasLasFotos={fotos} respuestas={porMandar} alVolver={() => setEnviando(null)} alCompartir={alCompartir} /> : <>
          <header><h2>{respuestas.length ? [fotos.length && contar(fotos.length, 'foto'), contar(respuestas.length, 'respuesta')].filter(Boolean).join(' y ') : `Fotos · ${fotos.length}`}</h2><button type="button" onClick={alCerrar}>Cerrar</button></header>
          <p>{PRIVACIDAD}</p>
          <button type="button" className="principal" disabled={!elegidas.length && !porMandar.length} onClick={() => setEnviando(elegidas)}>Enviar por correo</button>
          {porMandar.length > 0 && <p>Con {contar(porMandar.length, 'respuesta')} sobre muros y otros sitios.</p>}
          <p>{!fotos.length ? (respuestas.length ? '' : 'Todavía no hay fotos.') : !elegidas.length ? 'Ya has compartido todas las fotos.' : elegidas.length > MAXIMO_FOTOS ? `Hay ${elegidas.length}. Cada correo lleva como mucho ${MAXIMO_FOTOS}: las demás esperan al siguiente.`
            : elegidas.length === 1 ? 'Se enviará 1 foto.' : `Se enviarán ${elegidas.length} fotos.`}</p>
          {compartidas.length + enviadas.length > 0 && <>
            <label className="campo-casilla"><input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} />Incluir lo ya compartido ({compartidas.length + enviadas.length})</label>
            <button type="button" onClick={() => void borrarCompartidas()}>Borrar lo ya compartido</button>
          </>}
          <button type="button" className="campo-ayuda" onClick={alVerTutorial}><Icono nombre="ayuda" />Ver tutorial</button>
          <details>
            <summary>Opciones avanzadas</summary>
            {zip
              ? <button type="button" onClick={() => compartir(zip)}>Guardar o compartir el ZIP</button>
              : <button type="button" disabled={!fotos.length && !respuestas.length || estado === 'Preparando el lote…'} onClick={() => void preparar()}>Exportar lote</button>}
            <p role="status" aria-label="Estado del lote">{estado}</p>
          </details>
          <ul>
            {respuestas.toReversed().map((r) => {
              const titulo = r.tipo === 'muro' ? `Muro: ${RESPUESTAS[r.respuesta].toLowerCase()}` : CATEGORIAS[r.categoria];
              return (
                <li key={r.id}>
                  <span><strong>{titulo}</strong>
                    {fechaCorta(r.fecha)}
                    {r.compartida && <b>Compartida el {fechaCorta(r.compartida)}</b>}
                    {r.nota && <em>{r.nota}</em>}</span>
                  <button type="button" aria-label={`Quitar la respuesta ${titulo}`} onClick={() => void alQuitar(r.id)}>Quitar</button>
                </li>
              );
            })}
            {fotos.toReversed().map((f) => (
              <li key={f.id}>
                <Miniatura id={f.id} />
                <span><strong>{f.referencia ?? (f.respuesta ? (respuestas.find((r) => r.id === f.respuesta)?.tipo === 'punto' ? 'Otro sitio' : 'Muro') : 'Sin casa')}</strong>
                  {fechaCorta(f.fecha)}
                  {f.compartida && <b>Compartida el {fechaCorta(f.compartida)}</b>}
                  {f.nota && <em>{f.nota}</em>}</span>
                <button type="button" aria-label={`Borrar la foto de ${f.referencia ?? 'sin casa'}`} onClick={() => void borrar(f)}>Borrar</button>
              </li>
            ))}
          </ul>
          <a href={salida()}>Salir del modo campo</a>
        </>}
      </div>
    </div>
  );
}

const fechaCorta = (f: string) => new Date(f).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** La misma dirección sin `?campo`. */
function salida() {
  const url = new URL(location.href);
  url.searchParams.delete('campo');
  return url.href;
}

/** Se lee del almacén solo cuando la fila está a la vista. */
function Miniatura({ id }: { id: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    let url = '', vivo = true;
    const ver = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      ver.disconnect();
      leerImagen(id).then((b) => {
        if (vivo && ref.current) ref.current.src = url = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }));
      }, () => {});
    });
    ver.observe(ref.current!);
    return () => { vivo = false; ver.disconnect(); URL.revokeObjectURL(url); };
  }, [id]);
  return <img ref={ref} alt="" width={56} height={56} />;
}
