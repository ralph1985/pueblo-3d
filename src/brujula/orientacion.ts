import { Euler, Quaternion, Vector3 } from 'three';

const RAD = Math.PI / 180;
const TRASERA = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const EJE_Z = new Vector3(0, 0, 1);

/**
 * Orientación de la cámara a partir de los ángulos del sensor (W3C), en grados.
 * Con `alpha` referido al norte, el norte de la escena (-z) coincide con el real.
 */
export function orientar(alpha: number, beta: number, gamma: number, pantalla: number, q = new Quaternion()) {
  q.setFromEuler(new Euler(beta * RAD, alpha * RAD, -gamma * RAD, 'YXZ'));
  // Se mira por la parte trasera del móvil, y la imagen gira con la pantalla.
  return q.multiply(TRASERA).multiply(new Quaternion().setFromAxisAngle(EJE_Z, -pantalla * RAD));
}
