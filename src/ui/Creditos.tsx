import type { Datos } from '../datos';
import avisoLicencia from '../../NOTICE?raw';
import './creditos.css';

/** Las dependencias de ejecución de package.json; la prueba unitaria avisa si falta alguna. */
const SOFTWARE = [
  ['React y React DOM', 'MIT', 'https://react.dev'],
  ['Three.js', 'MIT', 'https://threejs.org'],
  ['React Three Fiber', 'MIT', 'https://github.com/pmndrs/react-three-fiber'],
];

/** La licencia va dentro del enlace: una sola fila que tocar. */
function Enlace({ url, nota, children }: { url: string; nota?: string; children: string }) {
  return <a href={url}><span>{children}</span>{nota && <> <small>{nota}</small></>}</a>;
}

/** La única lista de créditos: la usan el panel de ajustes y la atribución de abajo. */
export default function Creditos({ atribucion }: { atribucion: Datos['attribution'] }) {
  return (
    <div className="lista-creditos">
      <h3>Datos del mapa</h3>
      <p>{atribucion.texto}</p>
      <ul>
        {atribucion.fuentes.map(({ nombre, licencia, url }) => <li key={nombre + url}><Enlace url={url} nota={licencia}>{nombre}</Enlace></li>)}
      </ul>
      <h3>Proyecto</h3>
      <ul>
        <li><Enlace url="https://github.com/noentiendox/pueblo-3d">Proyecto original de noentiendox</Enlace></li>
        <li><Enlace url="https://github.com/ralph1985/pueblo-3d">Esta adaptación, en GitHub</Enlace></li>
      </ul>
      <h3>Licencia del código</h3>
      <p>{avisoLicencia.trim()}</p>
      <ul>
        <li><Enlace url="https://polyformproject.org/licenses/noncommercial/1.0.0">PolyForm Noncommercial 1.0.0</Enlace></li>
      </ul>
      <h3>Hecho con</h3>
      <ul>
        {SOFTWARE.map(([nombre, licencia, url]) => <li key={url}><Enlace url={url} nota={licencia}>{nombre}</Enlace></li>)}
        <li><Enlace url="./licencias/librerias.txt">Textos de estas licencias</Enlace></li>
        <li><Enlace url="./licencias/phosphor-icons.txt" nota="MIT">Iconos Phosphor</Enlace></li>
        <li><Enlace url="./licencias/alegreya-sc.txt" nota="OFL 1.1">Letra Alegreya SC</Enlace></li>
        <li><Enlace url="./licencias/source-serif-4.txt" nota="OFL 1.1">Letra Source Serif 4</Enlace></li>
      </ul>
    </div>
  );
}
