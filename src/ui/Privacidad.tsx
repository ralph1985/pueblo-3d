import { useState } from 'react';
import { olvidar } from '../ajustes';
import { entrada } from '../entrada';
import { NOTAS } from '../parametros';
import './privacidad.css';

/** Quién responde de la web y cómo escribirle. */
const RESPONSABLE = 'Rafael García', CONTACTO = 'hola@conquense.dev';

/** También si se tomaron en otra visita, con `?notas`. */
const hayNotas = () => {
  try { return NOTAS || Object.keys(localStorage).some((k) => k.startsWith('pueblo-notas')); } catch { return NOTAS; }
};

/** Apartado de privacidad dentro del panel de ajustes. */
export default function Privacidad() {
  const [borrado, setBorrado] = useState(false);
  const borrar = () => {
    olvidar();
    entrada.sabeMirar = false;
    setBorrado(true);
  };
  return (
    <details className="privacidad" onToggle={() => setBorrado(false)}>
      <summary>Privacidad</summary>
      <p>Sin cookies, sin analítica y sin publicidad.</p>
      <p>Tu navegador recuerda la calidad, los efectos, si has visto el tutorial y si ya miras con el pulgar. Nada de eso se envía.</p>
      <p>La ubicación y la brújula solo funcionan si las activas. La web no las guarda ni las envía.</p>
      <p>El alojamiento recibe los datos técnicos de cada visita, como la IP.</p>
      {hayNotas() && <p>Las notas de corrección se quedan en este navegador con el punto donde se toman, que es tu ubicación si la estás siguiendo. El botón de abajo no las borra.</p>}
      <p>Responsable: {RESPONSABLE}. Contacto: <a href={`mailto:${CONTACTO}`}>{CONTACTO}</a></p>
      <button type="button" onClick={borrar}>Borrar lo guardado</button>
      <p role="status">{borrado ? 'Borrado. Todo vuelve a su valor inicial.' : ''}</p>
    </details>
  );
}
