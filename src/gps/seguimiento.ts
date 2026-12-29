import type { Lectura } from './posicion';

export type ErrorGps = 'denegado' | 'sin-https' | 'sin-soporte';

/** Sigue la posición del dispositivo y mantiene la pantalla encendida. Devuelve cómo detenerlo. */
export function seguirPosicion(alLeer: (l: Lectura) => void, alFallar: (e: ErrorGps) => void): () => void {
  if (!window.isSecureContext) {
    alFallar('sin-https');
    return () => {};
  }
  if (!navigator.geolocation) {
    alFallar('sin-soporte');
    return () => {};
  }
  let activo = true;
  let pantalla: WakeLockSentinel | undefined;
  // El sistema suelta el bloqueo al ocultar la página: se pide otra vez al volver.
  const despertar = () => {
    if (document.visibilityState !== 'visible') return;
    navigator.wakeLock?.request('screen').then(
      (s) => {
        if (activo) pantalla = s;
        else void s.release();
      },
      () => {},
    );
  };
  despertar();
  document.addEventListener('visibilitychange', despertar);
  const id = navigator.geolocation.watchPosition(
    ({ coords }) => {
      if (activo) alLeer({ lat: coords.latitude, lon: coords.longitude, precision: coords.accuracy });
    },
    // Sin señal o con retraso, el navegador sigue intentándolo; solo la negativa es definitiva.
    (e) => {
      if (activo && e.code === e.PERMISSION_DENIED) alFallar('denegado');
    },
    { enableHighAccuracy: true, maximumAge: 1000 },
  );
  return () => {
    activo = false;
    navigator.geolocation.clearWatch(id);
    document.removeEventListener('visibilitychange', despertar);
    void pantalla?.release();
  };
}
