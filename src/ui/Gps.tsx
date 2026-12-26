import { useUi, type EstadoGps } from '../entrada';

function texto(g: EstadoGps) {
  switch (g.estado) {
    case 'buscando': return 'GPS: buscando señal…';
    case 'activo': return `GPS · precisión ±${Math.round(g.precision)} m`;
    case 'debil': return `GPS: señal débil (±${Math.round(g.precision)} m)`;
    case 'fuera': return `GPS: estás a ${g.distancia < 1000 ? `${Math.round(g.distancia)} m` : `${Math.round(g.distancia / 1000)} km`} del escenario`;
    case 'denegado': return 'No hay permiso para usar la ubicación';
    case 'sin-https': return 'La ubicación solo funciona con HTTPS';
    case 'sin-soporte': return 'Este navegador no ofrece ubicación';
  }
}

export default function AvisoGps() {
  const gps = useUi((u) => u.gps), dentro = useUi((u) => u.dentro);
  return <div className="gps-estado" role="status">{dentro && gps ? texto(gps) : ''}</div>;
}
