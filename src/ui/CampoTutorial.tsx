/** Tutoriales del modo campo. No bloquean nada ni anotan nada: avanzan al hacer lo que piden, o con el botón. */
import { useEffect, useRef, useState } from 'react';
import { entrada, useUi } from '../entrada';
import { getCasa, setCasa, useCasa } from '../campo/estado';
import type { Recorrido } from '../preferencias';
import type { NombreIcono } from './Icono';
import TarjetaTutorial from './TarjetaTutorial';

/** `clave` elige el control que se resalta. `conGps`, el texto cuando la palanca corrige la posición. */
type Paso = { clave: string; titulo: string; icono: NombreIcono; texto: string; conGps?: string };
const PASOS: Record<Recorrido, Paso[]> = {
  camara: [
    {
      clave: 'casa',
      titulo: 'Casa',
      icono: 'casa',
      texto:
        'Si la maqueta sigue a tu móvil, la casa de delante se elige sola. Si no, tócala en la maqueta antes de cada foto.',
    },
    {
      clave: 'foto',
      titulo: 'Foto',
      icono: 'foto',
      texto: 'Haz la foto de la fachada con este botón. Se guarda en tu móvil.',
    },
    {
      clave: 'colocar',
      titulo: 'Colocar',
      icono: 'andar',
      texto: 'Muévete por la maqueta con «Andar» y arrástrala para girarla.',
      conGps: 'Si la maqueta no coincide con lo que ves, arrástrala para girarla y corrige tu sitio con «Posición».',
    },
    {
      clave: 'enviar',
      titulo: 'Enviar',
      icono: 'enviar',
      texto: 'Al terminar, manda las fotos por correo con «Enviar». Si no las mandas, no salen de tu móvil.',
    },
  ],
  muros: [
    {
      clave: 'tocar',
      titulo: 'Elegir',
      icono: 'tocar',
      texto: 'Toca un muro en la maqueta. Si falta uno, toca donde está.',
    },
    {
      clave: 'responder',
      titulo: 'Responder',
      icono: 'ayuda',
      texto: 'Revisa el largo y responde. Con «No existe» desaparece, y puedes deshacerlo.',
    },
    {
      clave: 'colocar',
      titulo: 'Moverse',
      icono: 'andar',
      texto: 'Para ir a otro muro, usa «Andar» y arrastra la maqueta para mirar.',
      conGps: 'La maqueta te sigue al andar. Si no acierta dónde estás, corrígelo con «Posición».',
    },
    {
      clave: 'enviar',
      titulo: 'Enviar',
      icono: 'enviar',
      texto: 'Al terminar, manda tus respuestas por correo con «Enviar». Si no las mandas, no salen de tu móvil.',
    },
  ],
};

type Props = {
  marcha: { recorrido: Recorrido } | null;
  /** Hay algo abierto encima. */ tapado: boolean;
  /** Está abierto «Enviar». */ enviando: boolean;
  /** Fotos guardadas en el móvil. */ fotos: number;
  alTerminar: () => void;
};

export default function CampoTutorial({ marcha, tapado, enviando, fotos, alTerminar }: Props) {
  const recorrido = marcha?.recorrido;
  const [paso, setPaso] = useState(0);
  const guiado = useUi((u) => u.guiado);
  const modo = useCasa((c) => c.modo),
    fotoDe = useCasa((c) => c.fotoDe);
  const tocada = useCasa((c) => c.tocada),
    muro = useCasa((c) => c.muro),
    respuestas = useCasa((c) => c.respuestas);
  // Cada recorrido explica una pantalla: en otra, espera.
  const visible = !!recorrido && !tapado && (recorrido === 'muros' ? modo === 'muro' && !fotoDe : modo === 'casa');
  const actual = recorrido && PASOS[recorrido][paso];
  const clave = actual?.clave;
  const tarjeta = useRef<HTMLElement>(null);
  /** Lo que había al empezar el paso, para saber si se ha hecho algo. */
  const antes = useRef({ fotos, tocada, respuestas });
  const siguiente = () => {
    if (recorrido && paso < PASOS[recorrido].length - 1) setPaso(paso + 1);
    else terminar();
  };
  /** Si el foco estaba en la tarjeta, se deja en el modo elegido para que no se pierda. */
  const terminar = () => {
    if (tarjeta.current?.contains(document.activeElement))
      document.querySelector<HTMLElement>('.campo-modos [aria-pressed="true"]')?.focus({ preventScroll: true });
    alTerminar();
  };

  useEffect(() => {
    setPaso(0);
  }, [marcha]);
  // Foto fija al empezar el paso: si siguiera a `fotos`, nunca se vería la foto nueva.
  useEffect(() => {
    antes.current = { fotos, tocada: getCasa().tocada, respuestas: getCasa().respuestas };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marcha, paso]);
  // La palanca y los botones se esconden con el panel del muro abierto.
  useEffect(() => {
    if (visible && recorrido === 'muros' && clave === 'colocar') setCasa({ muro: undefined });
  }, [visible, recorrido, clave]);
  useEffect(() => {
    if (enviando && clave === 'enviar') terminar();
    if (!visible) return;
    const hecho =
      clave === 'casa'
        ? !!tocada && tocada !== antes.current.tocada
        : clave === 'foto'
          ? fotos > antes.current.fotos
          : clave === 'tocar'
            ? !!muro && muro.clase !== null
            : clave === 'responder' && respuestas !== antes.current.respuestas;
    if (hecho) siguiente();
    // `siguiente` y `terminar` cambian en cada render y solo importan cuando cambia lo observado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, enviando, clave, tocada, fotos, muro, respuestas]);
  // La palanca se da por usada al soltarla.
  useEffect(() => {
    if (!visible || clave !== 'colocar') return;
    let usada = false;
    const reloj = setInterval(() => {
      if (entrada.joyX || entrada.joyY) usada = true;
      else if (usada) {
        usada = false;
        siguiente();
      }
    }, 100);
    return () => clearInterval(reloj);
    // Con la misma `clave`, `siguiente` hace lo mismo; como dependencia reiniciaría el reloj en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, clave]);

  // Al salir recoge el foco, para que el teclado y el lector de pantalla empiecen por aquí.
  useEffect(() => {
    if (visible) tarjeta.current?.focus({ preventScroll: true });
  }, [visible]);
  useEffect(() => {
    if (!visible) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') terminar();
    };
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  });

  return (
    <TarjetaTutorial
      visible={visible}
      titulo={actual?.titulo ?? ''}
      icono={actual?.icono ?? 'ayuda'}
      texto={(guiado && actual?.conGps) || actual?.texto || ''}
      paso={paso}
      total={recorrido ? PASOS[recorrido].length : 4}
      clase={`campo-tutorial de-${recorrido} ct-${clave}`}
      tarjeta={tarjeta}
      alSeguir={siguiente}
      alSaltar={terminar}
    />
  );
}
