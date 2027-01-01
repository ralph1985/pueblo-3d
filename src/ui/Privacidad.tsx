import { useEffect, useState } from 'react';
import { olvidar } from '../ajustes';
import { CONTACTO, RESPONSABLE } from '../contacto';
import { entrada } from '../entrada';
import { NOTAS } from '../parametros';
import { clearForecastCache } from '../weather/source';
import './privacidad.css';

/** También si se tomaron en otra visita, con `?notas`. */
const hayNotas = () => {
  try {
    return NOTAS || Object.keys(localStorage).some((k) => k.startsWith('pueblo-notas'));
  } catch {
    return NOTAS;
  }
};

/** Apartado de privacidad dentro del panel de ajustes. */
export default function Privacidad({ clearPresence }: { clearPresence?: () => void }) {
  const [borrado, setBorrado] = useState(false);
  // Sin abrir el almacén de fotos, que lo crearía: basta con saber si existe.
  const [hayFotos, setHayFotos] = useState(false);
  useEffect(() => {
    void indexedDB.databases?.().then(
      (b) => setHayFotos(b.some((d) => d.name === 'pueblo-campo')),
      () => {},
    );
  }, []);
  const borrar = () => {
    clearForecastCache();
    clearPresence?.();
    olvidar();
    entrada.sabeMirar = false;
    setBorrado(true);
  };
  return (
    <details className="privacidad" onToggle={() => setBorrado(false)}>
      <summary>Privacidad</summary>
      <p>
        <strong>Si visitas la maqueta.</strong> Sin cookies ni publicidad. Tu navegador recuerda la calidad, los
        efectos, la decoración de Navidad, si has visto los tutoriales, si ya miras con el pulgar y si has aceptado las
        condiciones para enviar fotos. Nada de eso se envía. La ubicación y la brújula solo funcionan si las activas. El
        alojamiento, Vercel (Estados Unidos), recibe los datos técnicos de cada visita, como la IP.
      </p>
      {clearPresence && (
        <>
          <p>
            <strong>Contador de presencia.</strong> Convex sirve el total y recibe datos técnicos de la conexión, como
            la IP. Si eliges participar, enviamos un identificador temporal de la sesión mientras tienes el visor
            visible. El identificador se guarda en la pestaña. El registro de presencia caduca tras un minuto sin señal.
            Solo se muestra el total. La elección se guarda en tu navegador hasta que te desmarcas o borras lo guardado.
          </p>
          <p>
            <strong>Si compartes tu posición en la maqueta.</strong> Convex muestra tu punto anónimo a quienes también
            comparten el suyo. Se conserva temporalmente la posición, la altura, la orientación y el modo de movimiento
            más recientes dentro de la maqueta. Al desactivar la opción o dejar de enviar señales, el punto y la figura
            desaparecen. El navegador recuerda tu elección hasta que te desmarcas o borras lo guardado. Si activas Mi
            ubicación, compartir la posición se pausa durante esa visita.
          </p>
          <p>
            <strong>Si contribuyes a las estadísticas.</strong> Tu navegador recuerda la elección. Convex suma la
            visita, el tiempo con el visor visible, los metros a pie y el uso del plano, el dron y el coche. El panel
            público presenta totales. La medición utiliza un identificador temporal propio y solo funciona mientras
            eliges contribuir. Puedes retirar tu permiso en Ajustes o con «Borrar lo guardado».
          </p>
        </>
      )}
      <p>
        <strong>Si usas la previsión.</strong> El navegador consulta a{' '}
        <a href="https://open-meteo.com/en/terms" target="_blank" rel="noreferrer">
          Open-Meteo
        </a>{' '}
        con las coordenadas del pueblo. Open-Meteo recibe tu IP y puede conservar registros técnicos hasta 90 días. La
        previsión se reutiliza durante 24 horas en el almacenamiento local de tu navegador. Puedes elegir otro cielo en
        Ajustes.
      </p>
      <p>
        <strong>Si haces fotos.</strong> Las fotos, tus respuestas y tus notas se guardan en este navegador hasta que tú
        las envías por correo, en una copia reducida, o las guardas fuera. Con ellas van la fecha, la ubicación, la
        dirección en que mirabas y la casa. Si las envías, también recibimos tu dirección de correo.
      </p>
      <p>
        <strong>Si quieres salir en los créditos.</strong> Es un permiso aparte y opcional. El nombre o apodo que
        escribas será público en la web y en el historial del proyecto en GitHub. Puedes retirarlo escribiendo a{' '}
        {CONTACTO}, aunque el historial puede conservarlo. Tu navegador lo recuerda para el siguiente envío.
      </p>
      <p>
        <strong>Para qué se usan.</strong> Solo para mejorar la maqueta. Las fotos no se publican; sí lo que se saca de
        ellas, como el color de una fachada o la forma de una puerta.
      </p>
      <p>
        <strong>Con qué permiso.</strong> Tratamos tus datos porque nos los envías y lo aceptas; puedes retirarlo cuando
        quieras. Las fachadas, por el interés legítimo de representar el pueblo; si es tu casa, puedes oponerte sin dar
        motivos.
      </p>
      <p>
        <strong>Quién las ve.</strong> El responsable, el proveedor del correo (DonDominio) y herramientas de
        inteligencia artificial de Anthropic y OpenAI, que pueden tratarlas en Estados Unidos.
      </p>
      <p>
        <strong>Personas, matrículas y menores.</strong> Evita que salgan. Si se reconoce a alguien o se lee una
        matrícula, la foto se borra o se recorta antes de analizarla. Solo pueden enviar fotos los mayores de 18 años.
      </p>
      <p>
        <strong>Cuánto tiempo.</strong> Las fotos y el correo se borran como mucho 12 meses después de recibirlos. Las
        peticiones de no salir se conservan mientras exista la maqueta, para poder respetarlas.
      </p>
      <p>
        <strong>Tus derechos.</strong> Puedes pedir ver, corregir, borrar, limitar o llevarte tus datos, u oponerte a su
        uso, en {CONTACTO}. Si no quedas conforme, puedes reclamar ante la{' '}
        <a href="https://www.aepd.es" target="_blank" rel="noreferrer">
          Agencia Española de Protección de Datos
        </a>
        .
      </p>
      <p>
        <strong>Si no quieres que salga tu casa.</strong> Usa «No quiero que salga mi casa» o escribe a {CONTACTO}.
        Cuando se publique la siguiente versión quedará como un volumen genérico, con la forma básica de los datos
        públicos del Catastro, y se borrarán las fotos recibidas de ella. Lo publicado antes puede seguir en el
        historial del proyecto. No se publica ninguna lista de quién lo ha pedido.
      </p>
      {hayNotas() && (
        <p>
          Las notas de corrección se quedan en este navegador con el punto donde se toman, que es tu ubicación si la
          estás siguiendo. El botón de abajo no las borra.
        </p>
      )}
      <p>
        <strong>Responsable:</strong> {RESPONSABLE}. Contacto: <a href={`mailto:${CONTACTO}`}>{CONTACTO}</a>
      </p>
      {hayFotos && (
        <p>
          El botón de abajo no borra las fotos ni las respuestas que hayas guardado: se borran en «Enviar», dentro de
          «Fotografiar casas».
        </p>
      )}
      <button type="button" onClick={borrar}>
        Borrar lo guardado
      </button>
      <p role="status">{borrado ? 'Borrado. Todo vuelve a su valor inicial.' : ''}</p>
    </details>
  );
}
