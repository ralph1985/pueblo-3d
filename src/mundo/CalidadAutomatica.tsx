import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { AjusteCalidad, pasosDeRecorte } from '../calidad';
import { recortar, useAjustes } from '../ajustes';
import { getUi } from '../entrada';
import { TACTIL } from '../parametros';
import { hasPrecipitation } from '../weather/conditions';
import { quieto } from './vegetacion';

/** Recorta precipitación, resolución, hierba, sombras u oclusión si el dispositivo va justo y eso lo alivia. */
export function CalidadAutomatica() {
  const base = useAjustes((a) => a.base),
    tiempo = useAjustes((a) => a.tiempo),
    efectoPrecipitacion = useAjustes((a) => a.efectos.precipitacion);
  const ajuste = useMemo(
    () =>
      new AjusteCalidad(base, pasosDeRecorte(TACTIL, { ...base, dpr: Math.min(devicePixelRatio, base.dpr) }, false)),
    [base],
  );
  useFrame((_, dt) => {
    if (!getUi().dentro) return;
    const activa = efectoPrecipitacion && hasPrecipitation(tiempo) && !quieto();
    const recorte = ajuste.considerarPrecipitacion(activa) ?? ajuste.fotograma(dt);
    if (recorte) recortar(recorte);
  });
  return null;
}
