/**
 * «No quiero que salga mi casa»: se señala en la maqueta, en el plano o en el croquis y se manda un correo.
 * No bloquea la maqueta, para poder moverse y mirar mientras se elige.
 */
import { useEffect, useRef, useState } from 'react';
import { setCasa, useCasa } from '../campo/estado';
import { CONTACTO } from '../contacto';
import type { Datos } from '../datos';
import { entrada, girar, mirada, setUi, useUi } from '../entrada';
import { colorTema } from './colorTema';
import { centro, mailtoPeticion, peticion, vecina } from '../exclusion';
import { edificioEn } from '../notas';
import './excluir.css';
import { discardTapClick } from './tap-click';

/** Metros a cada lado de la casa elegida que enseña el croquis. */
const RADIO = 35;
const FLECHAS: Record<string, [number, number]> = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

type Paso = 'elegir' | 'confirmar' | 'enviar';

export default function Excluir({ datos, municipio }: { datos: Datos; municipio: string }) {
  const tapado = useUi((u) => u.mapa);
  const id = useCasa((c) => c.tocada);
  const casa = datos.edificios.find((e) => e.id === id);
  const [paso, setPaso] = useState<Paso>('elegir');
  const [sinCasa, setSinCasa] = useState(false);
  const [aviso, setAviso] = useState('');
  const titulo = useRef<HTMLHeadingElement>(null);
  const cerrar = () => setUi({ excluir: false });

  const elegir = (nueva: string | undefined, si_no = 'Ahí no hay ninguna casa. Prueba otra vez.') => {
    if (!nueva) {
      setAviso(si_no);
      return;
    }
    setCasa({ tocada: nueva });
    setSinCasa(false);
    setPaso('confirmar');
    setAviso('');
  };

  useEffect(() => {
    titulo.current?.focus();
  }, [paso, tapado]);
  useEffect(
    () => () => {
      setCasa({ tocada: undefined });
      entrada.capa = null;
    },
    [],
  );
  useEffect(() => {
    const tinta = colorTema('--tinta');
    entrada.capa = casa
      ? (g, esc, ox, oz) => {
          g.fillStyle = '#e8890c';
          g.strokeStyle = tinta;
          g.lineWidth = 1;
          g.beginPath();
          for (let k = 0; k < casa.p.length; k += 2)
            g[k ? 'lineTo' : 'moveTo'](ox + casa.p[k] * esc, oz + casa.p[k + 1] * esc);
          g.closePath();
          g.fill();
          g.stroke();
          // Con el pueblo entero en pantalla una casa mide dos píxeles: se le añade un punto.
          g.beginPath();
          g.arc(ox + casa.p[0] * esc, oz + casa.p[1] * esc, 4, 0, 7);
          g.fill();
          g.stroke();
        }
      : null;
  }, [casa]);

  useEffect(() => {
    entrada.alTocarPlano = (x, z) => elegir(edificioEn(datos.edificios, x, z, 25));
    // La escena: un toque o un clic elige; arrastrando con el ratón se mira (con el dedo ya lo hace el visor).
    let toque: { id: number; x: number; y: number; ux: number; uy: number; movido: boolean } | null = null;
    const abajo = (e: PointerEvent) => {
      const sobre = (e.target as Element).closest?.('.tactil, canvas[data-engine]');
      toque =
        sobre && e.isPrimary
          ? { id: e.pointerId, x: e.clientX, y: e.clientY, ux: e.clientX, uy: e.clientY, movido: false }
          : null;
    };
    const mover = (e: PointerEvent) => {
      if (!toque || toque.id !== e.pointerId) return;
      toque.movido ||= Math.hypot(e.clientX - toque.x, e.clientY - toque.y) > 9;
      if (toque.movido && e.pointerType === 'mouse') girar(toque.ux - e.clientX, toque.uy - e.clientY, 0.004);
      toque.ux = e.clientX;
      toque.uy = e.clientY;
    };
    const arriba = (e: PointerEvent) => {
      const q = toque;
      toque = null;
      const lienzo = document.querySelector('canvas[data-engine]');
      if (!q || q.id !== e.pointerId || q.movido || !lienzo) return;
      const r = lienzo.getBoundingClientRect();
      discardTapClick();
      elegir(
        mirada.leer?.(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2).edificio,
      );
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar();
    };
    addEventListener('pointerdown', abajo, true);
    addEventListener('pointermove', mover);
    addEventListener('pointerup', arriba, true);
    addEventListener('keydown', escape);
    return () => {
      entrada.alTocarPlano = null;
      removeEventListener('pointerdown', abajo, true);
      removeEventListener('pointermove', mover);
      removeEventListener('pointerup', arriba, true);
      removeEventListener('keydown', escape);
    };
  }, [datos]);

  const correo =
    paso === 'enviar' ? peticion(municipio, datos.origen, sinCasa ? undefined : casa, location.href) : null;
  const copiar = (texto: string, que: string) =>
    (navigator.clipboard?.writeText(texto) ?? Promise.reject(new Error())).then(
      () => setAviso(`${que} copiado.`),
      () => setAviso('No se ha podido copiar: selecciónalo y cópialo a mano.'),
    );

  return (
    <>
      {paso === 'elegir' && !tapado && <div className="mira" aria-hidden="true" />}
      <div
        className={paso === 'enviar' ? 'excluir alta' : 'excluir'}
        role="dialog"
        aria-label="No quiero que salga mi casa"
        hidden={tapado}
      >
        <header>
          <h2 ref={titulo} tabIndex={-1}>
            {paso === 'elegir' ? 'Señala tu casa' : paso === 'confirmar' ? '¿Es tu casa?' : 'Envía la petición'}
          </h2>
          <button type="button" onClick={cerrar}>
            Cancelar
          </button>
        </header>
        {paso === 'elegir' && (
          <>
            <p>Tu casa puede quedarse como un bloque sencillo. Tócala en la maqueta o en el plano grande.</p>
            <div className="excluir-botones">
              <button type="button" onClick={() => setUi({ mapa: true })}>
                Abrir el plano
              </button>
              <button
                type="button"
                aria-label="Girar a la izquierda"
                onClick={() => {
                  entrada.yaw += Math.PI / 12;
                }}
              >
                ↺ Girar
              </button>
              <button
                type="button"
                aria-label="Girar a la derecha"
                onClick={() => {
                  entrada.yaw -= Math.PI / 12;
                }}
              >
                Girar ↻
              </button>
            </div>
            <button
              type="button"
              onClick={() => elegir(mirada.leer?.().edificio, 'No tienes ninguna casa en el centro. Gira o acércate.')}
            >
              Elegir la casa que tengo delante
            </button>
            <button
              type="button"
              onClick={() => {
                setCasa({ tocada: undefined });
                setSinCasa(true);
                setPaso('enviar');
                setAviso('');
              }}
            >
              No la encuentro: escribir sin señalarla
            </button>
          </>
        )}
        {paso === 'confirmar' && casa && (
          <>
            <p aria-live="polite">
              Referencia <strong>{casa.id}</strong>
            </p>
            <Croquis datos={datos} casa={casa} alElegir={elegir} />
            <button
              type="button"
              className="principal"
              onClick={() => {
                setPaso('enviar');
                setAviso('');
              }}
            >
              Sí, es mi casa
            </button>
            <button
              type="button"
              onClick={() => {
                setCasa({ tocada: undefined });
                setPaso('elegir');
              }}
            >
              Elegir otra
            </button>
            <p>Si no es, toca otra en el dibujo o usa las flechas del teclado.</p>
          </>
        )}
        {correo && (
          <>
            <ul>
              <li>No hace falta demostrar nada ni dar motivos.</li>
              <li>No es inmediato: se verá cuando se publique la siguiente versión.</li>
              <li>
                Quedará como una casa sin fotografiar: la forma básica de los datos públicos del Catastro y una fachada
                genérica, sin colores, puertas ni detalles sacados de fotos.
              </li>
              <li>Se borrarán las fotos que hayamos recibido de ella.</li>
              <li>Lo publicado antes puede seguir en el historial del proyecto.</li>
              <li>Puedes deshacerlo escribiendo a la misma dirección.</li>
            </ul>
            <a className="principal" href={mailtoPeticion(CONTACTO, correo)}>
              Abrir el correo
            </a>
            <p>Si no se abre, copia la dirección y el texto en tu correo.</p>
            <div className="excluir-direccion">
              <strong>{CONTACTO}</strong>
              <button type="button" onClick={() => void copiar(CONTACTO, 'Dirección')}>
                Copiar dirección
              </button>
            </div>
            <label>
              Texto del correo
              <textarea readOnly rows={5} value={`Asunto: ${correo.asunto}\n\n${correo.cuerpo}`} />
            </label>
            <button type="button" onClick={() => void copiar(`${correo.asunto}\n\n${correo.cuerpo}`, 'Texto')}>
              Copiar texto
            </button>
            <button
              type="button"
              onClick={() => {
                setCasa({ tocada: undefined });
                setSinCasa(false);
                setPaso('elegir');
                setAviso('');
              }}
            >
              {sinCasa ? 'Señalarla en la maqueta' : 'Cambiar de casa'}
            </button>
          </>
        )}
        <p role="status">{aviso}</p>
      </div>
    </>
  );
}

/** Las casas de alrededor, con el norte arriba. */
function Croquis({
  datos,
  casa,
  alElegir,
}: {
  datos: Datos;
  casa: Datos['edificios'][number];
  alElegir: (id: string) => void;
}) {
  const [x, z] = centro(casa);
  const cerca = datos.edificios.filter((e) => {
    const [a, b] = centro(e);
    return Math.abs(a - x) < RADIO * 1.5 && Math.abs(b - z) < RADIO * 1.5;
  });
  return (
    <svg
      className="excluir-croquis"
      viewBox={`${x - RADIO} ${z - RADIO} ${2 * RADIO} ${2 * RADIO}`}
      tabIndex={0}
      role="group"
      aria-label="Casas de alrededor. Con las flechas se pasa a la de al lado."
      onKeyDown={(e) => {
        const d = FLECHAS[e.key];
        if (!d) return;
        // Que las flechas no muevan además al paseante.
        e.preventDefault();
        e.stopPropagation();
        e.nativeEvent.stopPropagation();
        const otra = vecina(cerca, casa, ...d);
        if (otra) alElegir(otra.id);
      }}
    >
      {datos.calles.map((c) => (
        <polyline
          key={c.id}
          fill="none"
          stroke="#fff"
          strokeWidth={c.ancho}
          points={Array.from({ length: c.p.length / 3 }, (_, i) => `${c.p[i * 3]},${c.p[i * 3 + 2]}`).join(' ')}
        />
      ))}
      {cerca.map((e) => (
        <polygon
          key={e.id}
          data-casa={e.id}
          className={e.id === casa.id ? 'elegida' : undefined}
          onClick={() => alElegir(e.id)}
          points={Array.from({ length: e.p.length / 2 }, (_, i) => `${e.p[i * 2]},${e.p[i * 2 + 1]}`).join(' ')}
        />
      ))}
    </svg>
  );
}
