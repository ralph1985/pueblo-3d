import { useState } from 'react';
import { olvidar } from '../ajustes';
import { entrada } from '../entrada';
import { NOTAS } from '../parametros';
import './privacidad.css';

/** Quién responde de la web y cómo escribirle. */
const RESPONSABLE = 'Pendiente de completar';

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
      <p>La ubicación y la orientación solo se usan si activas el modo GPS o la brújula. Se usan en tu dispositivo, sin guardarlas ni enviarlas.</p>
      <p>El alojamiento (Vercel) recibe los datos técnicos de cualquier visita, como la dirección IP.</p>
      {NOTAS && <p>Las notas de corrección se quedan en este navegador, con el punto donde las tomas. El botón de abajo no las borra.</p>}
      <p>Responsable y contacto: {RESPONSABLE}</p>
      <button type="button" onClick={borrar}>Borrar lo guardado</button>
      <p role="status">{borrado ? 'Borrado. La imagen vuelve a los ajustes de partida.' : ''}</p>
    </details>
  );
}
