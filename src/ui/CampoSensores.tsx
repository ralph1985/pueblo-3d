import { alternarBrujula, alternarGps, useUi } from '../entrada';
import Icono from './Icono';

/** Enciende y apaga el GPS y la brújula. Tras un fallo, el mismo botón lo reintenta sin recargar. */
export default function Sensores({ alEncenderGps, alTocar }: { alEncenderGps: () => void; alTocar: () => void }) {
  const gps = useUi((u) => u.gps?.estado),
    brujula = useUi((u) => u.brujula);
  const falloGps = gps === 'denegado' || gps === 'sin-https' || gps === 'sin-soporte';
  const falloBrujula = brujula === 'denegado' || brujula === 'sin-https' || brujula === 'sin-sensor';
  // Se llama directamente desde el toque: iOS solo pide la orientación así.
  return (
    <div className="campo-sensores" role="group" aria-label="Sensores">
      <button
        type="button"
        aria-label={falloGps ? 'Reintentar GPS' : 'GPS'}
        aria-pressed={!!gps && !falloGps}
        onClick={() => {
          if (!gps || falloGps) alEncenderGps();
          alternarGps();
          alTocar();
        }}
      >
        <Icono nombre={falloGps ? 'reiniciar' : 'ubicacion'} />
        <span>GPS</span>
      </button>
      <button
        type="button"
        aria-label={falloBrujula ? 'Reintentar brújula' : 'Brújula'}
        aria-pressed={!!brujula && !falloBrujula}
        onClick={() => {
          alternarBrujula();
          alTocar();
        }}
      >
        <Icono nombre={falloBrujula ? 'reiniciar' : 'brujula'} />
        <span>Brújula</span>
      </button>
    </div>
  );
}
