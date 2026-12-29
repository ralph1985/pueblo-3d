import { useEffect, useRef, useState } from 'react';

type EstadoCamara = 'apagada' | 'abriendo' | 'activa' | 'denegada' | 'ausente' | 'sin-https' | 'error';
export const CAMARA: Record<EstadoCamara, string> = {
  apagada: 'Cámara apagada',
  abriendo: 'Abriendo la cámara…',
  activa: '',
  denegada: 'No hay permiso para usar la cámara. Dáselo en los ajustes del navegador.',
  ausente: 'No se encuentra ninguna cámara.',
  'sin-https': 'La cámara solo funciona con HTTPS.',
  error: 'No se ha podido abrir la cámara.',
};

/** La cámara trasera, encendida solo mientras `activa` y la página está a la vista. */
export function useCamara(activa: boolean) {
  const video = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<EstadoCamara>('apagada');
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    if (!activa) return;
    let pista: MediaStream | null = null,
      turno = 0;
    const apagar = () => {
      turno++;
      pista?.getTracks().forEach((t) => t.stop());
      pista = null;
      if (video.current) video.current.srcObject = null;
      setEstado('apagada');
    };
    const abrir = async () => {
      apagar();
      if (document.hidden) return;
      if (!window.isSecureContext) {
        setEstado('sin-https');
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setEstado('ausente');
        return;
      }
      const mio = turno;
      setEstado('abriendo');
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 4032 }, height: { ideal: 3024 } },
        });
        // Mientras se pedía permiso se ha podido ocultar la página o salir.
        if (mio !== turno) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        pista = s;
        s.getVideoTracks()[0]?.addEventListener('ended', () => {
          if (mio === turno) setEstado('error');
        });
        const v = video.current!;
        v.srcObject = s;
        await v.play().catch(() => {});
        if (mio === turno) setEstado('activa');
      } catch (e) {
        if (mio !== turno) return;
        const n = (e as DOMException).name;
        setEstado(
          n === 'NotAllowedError' || n === 'SecurityError'
            ? 'denegada'
            : n === 'NotFoundError' || n === 'OverconstrainedError'
              ? 'ausente'
              : 'error',
        );
      }
    };
    const visibilidad = () => {
      if (document.hidden) apagar();
      else void abrir();
    };
    const volver = (e: PageTransitionEvent) => {
      if (e.persisted) void abrir();
    };
    document.addEventListener('visibilitychange', visibilidad);
    addEventListener('pagehide', apagar);
    addEventListener('pageshow', volver);
    void abrir();
    return () => {
      document.removeEventListener('visibilitychange', visibilidad);
      removeEventListener('pagehide', apagar);
      removeEventListener('pageshow', volver);
      apagar();
    };
  }, [activa, intento]);
  return { video, estado, reintentar: () => setIntento((n) => n + 1) };
}

/** La foto a la resolución real del vídeo. */
export async function capturar(v: HTMLVideoElement) {
  const c = document.createElement('canvas');
  c.width = v.videoWidth;
  c.height = v.videoHeight;
  c.getContext('2d')!.drawImage(v, 0, 0);
  const blob = await new Promise<Blob | null>((bien) => c.toBlob(bien, 'image/jpeg', 0.92));
  // Safari retiene la memoria del lienzo si no se vacía.
  c.width = c.height = 0;
  if (!blob) throw new Error('sin imagen');
  return blob.arrayBuffer();
}
