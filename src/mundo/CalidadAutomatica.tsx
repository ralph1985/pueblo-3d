import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { AjusteCalidad, pasosDeRecorte } from '../calidad';
import { recortar, useAjustes } from '../ajustes';
import { getUi } from '../entrada';
import { TACTIL } from '../parametros';

/** Recorta resolución, hierba, sombras u oclusión si el dispositivo va justo y eso lo alivia. */
export function CalidadAutomatica() {
  const base = useAjustes((a) => a.base);
  const ajuste = useMemo(
    () => new AjusteCalidad(base, pasosDeRecorte(TACTIL, { ...base, dpr: Math.min(devicePixelRatio, base.dpr) })),
    [base],
  );
  useFrame((_, dt) => {
    if (!getUi().dentro) return;
    const recorte = ajuste.fotograma(dt);
    if (recorte) recortar(recorte);
  });
  return null;
}
