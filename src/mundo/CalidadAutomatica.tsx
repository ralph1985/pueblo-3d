import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { AjusteCalidad, pasosDeRecorte } from '../calidad';
import { RECORTE_INICIAL, TACTIL, getUi, setUi } from '../entrada';

/** Recorta resolución, hierba, sombras u oclusión si el dispositivo va justo y eso lo alivia. */
export function CalidadAutomatica() {
  const ajuste = useMemo(() => new AjusteCalidad(RECORTE_INICIAL, pasosDeRecorte(TACTIL, { ...RECORTE_INICIAL, dpr: Math.min(devicePixelRatio, RECORTE_INICIAL.dpr) })), []);
  useFrame((_, dt) => {
    if (!getUi().dentro) return;
    const recorte = ajuste.fotograma(dt);
    if (recorte) setUi({ recorte });
  });
  return null;
}
