import type { Datos } from '../datos';
import avisoLicencia from '../../NOTICE?raw';
import { ordenarColaboradores } from '../colaboradores';
import './creditos.css';

/** Los que han pedido salir y se han aprobado, de config.json. */
declare const __COLABORADORES__: string[];
const COLABORADORES = ordenarColaboradores(__COLABORADORES__);

/** Las dependencias de ejecución de package.json; la prueba unitaria avisa si falta alguna. */
const SOFTWARE = [
  ['React y React DOM', 'MIT', 'https://react.dev'],
  ['Three.js', 'MIT', 'https://threejs.org'],
  ['React Three Fiber', 'MIT', 'https://github.com/pmndrs/react-three-fiber'],
  ['Convex', 'Apache-2.0', 'https://www.convex.dev'],
];

/** La licencia va dentro del enlace: una sola fila que tocar. */
function Enlace({ url, nota, children }: { url: string; nota?: string; children: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      <span>{children}</span>
      {nota && (
        <>
          {' '}
          <small>{nota}</small>
        </>
      )}
    </a>
  );
}

export function ForecastCredit() {
  return (
    <p className="credito-prevision">
      Previsión:{' '}
      <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">
        Open-Meteo
      </a>
      <span aria-hidden="true">{' · '}</span>
      <a href="https://open-meteo.com/en/licence" target="_blank" rel="noopener noreferrer">
        CC BY 4.0
      </a>
    </p>
  );
}

/** La única lista de créditos: la usan el panel de ajustes y la atribución de abajo. */
export default function Creditos({ atribucion }: { atribucion: Datos['attribution'] }) {
  return (
    <div className="lista-creditos">
      <section className="creditos-seccion creditos-proyecto">
        <h3>Proyecto</h3>
        <a className="credito-destacado" href="https://conquense.dev/" target="_blank" rel="noopener noreferrer">
          <strong>conquense.dev</strong>
        </a>
        <ul className="creditos-enlaces">
          <li>
            <Enlace url="https://github.com/noentiendox/pueblo-3d">Proyecto original de noentiendox</Enlace>
          </li>
          <li>
            <Enlace url="https://github.com/ralph1985/pueblo-3d">Esta adaptación, en GitHub</Enlace>
          </li>
        </ul>
      </section>

      <section className="creditos-seccion">
        <h3>Datos del mapa</h3>
        <p>{atribucion.texto}</p>
        <ul className="creditos-enlaces creditos-fuentes">
          {atribucion.fuentes.map(({ nombre, licencia, url }) => (
            <li key={nombre + url}>
              <Enlace url={url} nota={licencia}>
                {nombre}
              </Enlace>
            </li>
          ))}
        </ul>
      </section>

      <section className="creditos-seccion">
        <h3>Datos del tiempo</h3>
        <ForecastCredit />
        <p>La maqueta adapta el pronóstico a sus efectos de cielo, precipitación y viento.</p>
      </section>

      {COLABORADORES.length > 0 && (
        <section className="creditos-seccion">
          <h3>Colaboradores</h3>
          <ul className="colaboradores">
            {COLABORADORES.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="creditos-seccion">
        <h3>Asistencia de IA</h3>
        <dl className="creditos-ia">
          <dt>Claude</dt>
          <dd>Opus 5.6, Sonnet 5.6 y Haiku 5.5</dd>
          <dt>Codex</dt>
          <dd>Sol 6.2 y Luna 6</dd>
        </dl>
      </section>

      <section className="creditos-seccion">
        <h3>Licencia del código</h3>
        <p>{avisoLicencia.trim()}</p>
        <ul className="creditos-enlaces">
          <li>
            <Enlace url="https://polyformproject.org/licenses/noncommercial/1.0.0">PolyForm Noncommercial 1.0.0</Enlace>
          </li>
        </ul>
      </section>

      <section className="creditos-seccion">
        <h3>Hecho con</h3>
        <ul className="creditos-enlaces creditos-software">
          {SOFTWARE.map(([nombre, licencia, url]) => (
            <li key={url}>
              <Enlace url={url} nota={licencia}>
                {nombre}
              </Enlace>
            </li>
          ))}
          <li>
            <Enlace url="./licencias/librerias.txt">Textos de estas licencias</Enlace>
          </li>
          <li>
            <Enlace url="./licencias/phosphor-icons.txt" nota="MIT">
              Iconos Phosphor
            </Enlace>
          </li>
          <li>
            <Enlace url="./licencias/alegreya-sc.txt" nota="OFL 1.1">
              Letra Alegreya SC
            </Enlace>
          </li>
          <li>
            <Enlace url="./licencias/source-serif-4.txt" nota="OFL 1.1">
              Letra Source Serif 4
            </Enlace>
          </li>
        </ul>
      </section>
    </div>
  );
}
