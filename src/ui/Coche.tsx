import { useEffect, useRef } from 'react';
import { TACTIL } from '../parametros';
import { carTelemetry } from '../rc-car/driving';
import './coche.css';

/** Marcador en pantalla del coche radiocontrol. */
export default function MarcadorCoche() {
  const speed = useRef<HTMLElement>(null);
  useEffect(() => {
    let f = 0;
    const paint = () => {
      f = requestAnimationFrame(paint);
      if (speed.current) speed.current.textContent = String(Math.round(carTelemetry.speed));
    };
    paint();
    return () => cancelAnimationFrame(f);
  }, []);
  return (
    <>
      <div className="velocimetro" aria-hidden="true">
        <strong ref={speed}>0</strong> km/h
      </div>
      {!TACTIL && <p className="dron-ayuda">W/S gas y marcha atrás · A/D dirección · Espacio freno · X: vista</p>}
    </>
  );
}
