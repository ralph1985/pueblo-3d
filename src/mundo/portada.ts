import { Quaternion, Vector3, type Camera } from 'three';

/** Vuelta lenta sobre el pueblo, en metros, radianes por segundo y segundos de bajada. */
const RADIO = 105,
  ALTO = 62,
  GIRO = 0.025,
  BAJADA = 2.2;
const suave = (u: number) => u * u * (3 - 2 * u);

/**
 * Cámara de la portada: gira alrededor de `centro` y, al entrar, baja hasta donde esté el paseante.
 * Solo antes de la primera entrada. Con `quieta` no gira y la entrada es un corte.
 */
export function camaraPortada(centro: Vector3, quieta: boolean) {
  const desde = new Vector3(),
    mira = new Vector3(),
    calle = new Vector3(),
    giro = new Quaternion(),
    giroCalle = new Quaternion();
  let angulo = 0.9,
    avance = 0;
  /** Se llama con la cámara ya puesta en la calle. Devuelve false cuando ha terminado. */
  return (camera: Camera, dt: number, dentro: boolean) => {
    if (dentro) avance = quieta ? 1 : Math.min(1, avance + dt / BAJADA);
    if (avance >= 1) return false;
    if (!quieta) angulo += GIRO * dt * (1 - avance);
    calle.copy(camera.position);
    giroCalle.copy(camera.quaternion);
    desde.set(centro.x + Math.sin(angulo) * RADIO, centro.y + ALTO, centro.z + Math.cos(angulo) * RADIO);
    camera.position.copy(desde);
    // La franja de abajo tapa parte de la vista: se mira algo por debajo del centro para subir el pueblo.
    camera.lookAt(mira.set(centro.x, centro.y - 22, centro.z));
    giro.copy(camera.quaternion);
    // Primero se llega encima de la calle y luego se baja, para no cruzar tejados.
    const llano = suave(1 - (1 - avance) ** 2),
      caida = suave(avance ** 1.6);
    camera.position.set(
      desde.x + (calle.x - desde.x) * llano,
      desde.y + (calle.y - desde.y) * caida,
      desde.z + (calle.z - desde.z) * llano,
    );
    camera.quaternion.slerpQuaternions(giro, giroCalle, caida);
    return true;
  };
}
