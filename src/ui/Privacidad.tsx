import { useEffect, useState } from 'react';
import { olvidar } from '../ajustes';
import { CONTACTO, RESPONSABLE } from '../contacto';
import { entrada } from '../entrada';
import { NOTAS } from '../parametros';
import './privacidad.css';

/** También si se tomaron en otra visita, con `?notas`. */
const hayNotas = () => {
  try { return NOTAS || Object.keys(localStorage).some((k) => k.startsWith('pueblo-notas')); } catch { return NOTAS; }
};

/** Apartado de privacidad dentro del panel de ajustes. */
export default function Privacidad() {
  const [borrado, setBorrado] = useState(false);
  // Sin abrir el almacén de fotos, que lo crearía: basta con saber si existe.
  const [hayFotos, setHayFotos] = useState(false);
  useEffect(() => {
    void indexedDB.databases?.().then((b) => setHayFotos(b.some((d) => d.name === 'pueblo-campo')), () => {});
  }, []);
  const borrar = () => {
    olvidar();
    entrada.sabeMirar = false;
    setBorrado(true);
  };
  return (
    <details className="privacidad" onToggle={() => setBorrado(false)}>
      <summary>Privacidad</summary>
      <p>Sin cookies, sin analítica y sin publicidad.</p>
      <p>Tu navegador recuerda la calidad, los efectos, si has visto los tutoriales, si ya miras con el pulgar y si has aceptado las condiciones para enviar fotos. Nada de eso se envía.</p>
      <p>La ubicación y la brújula solo funcionan si las activas. La web no las guarda ni las envía, salvo lo que queda anotado en las fotos que tú hagas.</p>
      <p>Fotografiar casas: las fotos, dónde y cuándo se hicieron, tus respuestas sobre muros y otros sitios y las notas se guardan en este navegador. La web no las sube a ningún sitio; solo salen si tú las envías por correo (en una copia reducida) o las guardas fuera.</p>
      <p>Si las envías a {CONTACTO}, autorizas a usarlas para mejorar la maqueta. No se publican. Pueden analizarse con herramientas de inteligencia artificial de terceros. El correo llega con tu dirección. Para retirarlas, escribe a esa dirección.</p>
      <p>El alojamiento recibe los datos técnicos de cada visita, como la IP.</p>
      <p>Si no quieres que salga tu casa, usa «No quiero que salga mi casa» o escribe a {CONTACTO}. Cuando se publique la siguiente versión quedará como un volumen genérico, con la forma básica de los datos públicos del Catastro, y se borrarán las fotos recibidas de ella. Lo publicado antes puede seguir en el historial del proyecto. No se publica ninguna lista de quién lo ha pedido.</p>
      {hayNotas() && <p>Las notas de corrección se quedan en este navegador con el punto donde se toman, que es tu ubicación si la estás siguiendo. El botón de abajo no las borra.</p>}
      <p>Responsable: {RESPONSABLE}. Contacto: <a href={`mailto:${CONTACTO}`}>{CONTACTO}</a></p>
      {hayFotos && <p>El botón de abajo no borra las fotos ni las respuestas que hayas guardado: se borran en «Enviar», dentro de «Fotografiar casas».</p>}
      <button type="button" onClick={borrar}>Borrar lo guardado</button>
      <p role="status">{borrado ? 'Borrado. Todo vuelve a su valor inicial.' : ''}</p>
    </details>
  );
}
