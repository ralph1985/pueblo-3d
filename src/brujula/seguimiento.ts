export type Lectura = { alpha: number; beta: number; gamma: number; norte: boolean };
export type ErrorBrujula = 'denegado' | 'sin-https' | 'sin-sensor';

type Evento = DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };
type ConPermiso = { requestPermission?: (absoluta: boolean) => Promise<'granted' | 'denied'> };

/** Sigue la orientación del dispositivo. Hay que llamarlo desde un gesto. Devuelve cómo detenerlo. */
export function seguirOrientacion(alLeer: (l: Lectura) => void, alFallar: (e: ErrorBrujula) => void): () => void {
  if (!window.isSecureContext) {
    alFallar('sin-https');
    return () => {};
  }
  if (!window.DeviceOrientationEvent) {
    alFallar('sin-sensor');
    return () => {};
  }
  let activo = true,
    absoluta = false,
    plazo: number | undefined;
  // En iOS `alpha` parte de un origen arbitrario: se corrige con el rumbo de la brújula.
  let correccion: number | undefined;
  const leer = (e: Evento) => {
    if (!activo || e.alpha === null || e.beta === null || e.gamma === null) return;
    const esAbsoluto = e.type === 'deviceorientationabsolute' || e.absolute;
    // Android emite los dos eventos: en cuanto llega el absoluto, se ignora el relativo.
    if (absoluta && !esAbsoluto) return;
    absoluta = esAbsoluto;
    clearTimeout(plazo);
    const rumbo = e.webkitCompassHeading;
    // El rumbo solo es fiable con el móvil poco inclinado; después se conserva la corrección.
    if (
      rumbo !== undefined &&
      (e.webkitCompassAccuracy ?? 0) >= 0 &&
      (correccion === undefined || (Math.abs(e.beta) < 60 && Math.abs(e.gamma) < 45))
    ) {
      correccion = 360 - rumbo - e.alpha;
    }
    alLeer({
      alpha: e.alpha + (correccion ?? 0),
      beta: e.beta,
      gamma: e.gamma,
      norte: absoluta || correccion !== undefined,
    });
  };
  const escuchar = () => {
    if (!activo) return;
    addEventListener('deviceorientationabsolute', leer);
    addEventListener('deviceorientation', leer);
    plazo = window.setTimeout(() => alFallar('sin-sensor'), 3000);
  };
  const permiso = (DeviceOrientationEvent as unknown as ConPermiso).requestPermission;
  if (permiso)
    permiso(true).then(
      (r) => {
        if (r === 'granted') escuchar();
        else if (activo) alFallar('denegado');
      },
      () => {
        if (activo) alFallar('denegado');
      },
    );
  else escuchar();
  return () => {
    activo = false;
    clearTimeout(plazo);
    removeEventListener('deviceorientationabsolute', leer);
    removeEventListener('deviceorientation', leer);
  };
}
