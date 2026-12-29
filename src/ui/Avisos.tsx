import { useUi, type EstadoBrujula, type EstadoGps } from '../entrada';

export const BRUJULA: Record<EstadoBrujula, string> = {
  buscando: 'Brújula: esperando al sensor…',
  activa: 'Brújula · arrastra para ajustar',
  'sin-norte': 'Sin norte: arrastra para ajustar',
  denegado: 'No hay permiso para usar la orientación',
  'sin-https': 'La orientación solo funciona con HTTPS',
  'sin-sensor': 'Este dispositivo no ofrece orientación',
};

export function texto(g: EstadoGps) {
  switch (g.estado) {
    case 'buscando':
      return 'GPS: buscando señal…';
    case 'activo':
      return `GPS · precisión ±${Math.round(g.precision)} m`;
    case 'debil':
      return `GPS: señal débil (±${Math.round(g.precision)} m)`;
    case 'fuera':
      return `GPS: estás a ${g.distancia < 1000 ? `${Math.round(g.distancia)} m` : `${Math.round(g.distancia / 1000)} km`} del escenario`;
    case 'denegado':
      return 'No hay permiso para usar la ubicación';
    case 'sin-https':
      return 'La ubicación solo funciona con HTTPS';
    case 'sin-soporte':
      return 'Este navegador no ofrece ubicación';
  }
}

export default function Avisos() {
  const gps = useUi((u) => u.gps),
    brujula = useUi((u) => u.brujula),
    dentro = useUi((u) => u.dentro);
  return (
    <div className="avisos" role="status">
      {dentro && gps && <span>{texto(gps)}</span>}
      {dentro && brujula && <span>{BRUJULA[brujula]}</span>}
    </div>
  );
}
