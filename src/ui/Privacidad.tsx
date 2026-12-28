import { useState } from 'react';
import { olvidar } from '../ajustes';
import { entrada } from '../entrada';
import { NOTAS } from '../parametros';
import './privacidad.css';

/** Quién responde de la web y cómo escribirle. */
const RESPONSABLE = 'Pendiente de completar';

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
      <p>Aquí no hay cookies, analítica ni publicidad.</p>
      <p>En este navegador se guardan la calidad y los efectos que elijas, si ya has visto el tutorial y si ya sabes mirar con el dedo. No se envían.</p>
      <p>La ubicación y la orientación solo se usan si activas «Seguir mi ubicación» o la brújula. La web no las guarda ni las envía.</p>
      <p>El servicio que aloja la web recibe los datos técnicos de cualquier visita, como la dirección IP.</p>
      {hayNotas() && <p>Las notas de corrección se quedan en este navegador con el punto donde se toman, que es tu ubicación si la estás siguiendo. El botón de abajo no las borra.</p>}
      <p>Responsable y contacto: {RESPONSABLE}</p>
      <button type="button" onClick={borrar}>Borrar lo guardado</button>
      <p role="status">{borrado ? 'Borrado. La imagen vuelve a los ajustes de partida.' : ''}</p>
    </details>
  );
}
