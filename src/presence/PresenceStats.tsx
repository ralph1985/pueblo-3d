import './presence-stats.css';

export type PresenceStatsStatus = 'loading' | 'ready' | 'empty' | 'error';

export interface PresenceStatsData {
  visits: number;
  totalDurationSeconds: number;
  averageDurationSeconds: number;
  walkedMeters: number;
  visitsWithMap: number;
  visitsWithDrone: number;
  visitsWithCar: number;
  dailyActivity: Array<{ date: string; visits: number }>;
}

interface PresenceStatsProps {
  status: PresenceStatsStatus;
  data?: PresenceStatsData | null;
}

const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });

function duration(seconds: number): string {
  if (seconds < 60) return `${Math.max(0, Math.round(seconds))} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining ? `${hours} h ${remaining} min` : `${hours} h`;
}

function distance(meters: number): string {
  if (meters >= 1000) {
    return `${new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 }).format(meters / 1000)} km`;
  }
  return `${number.format(meters)} m`;
}

function Activity({ days }: { days: PresenceStatsData['dailyActivity'] }) {
  const recent = days.slice(-7);
  const max = Math.max(1, ...recent.map((day) => day.visits));
  return (
    <div
      className="presence-stats-activity"
      role="img"
      aria-label="Visitas voluntarias por día durante los últimos días"
    >
      {recent.map((day) => {
        const date = new Date(`${day.date}T12:00:00`);
        const label = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric' }).format(date);
        const height = day.visits ? Math.max(8, (day.visits / max) * 100) : 3;
        return (
          <div className="presence-stats-day" key={day.date} title={`${label}: ${number.format(day.visits)} visitas`}>
            <span className="presence-stats-bar-wrap" aria-hidden="true">
              <span className="presence-stats-bar" style={{ height: `${height}%` }} />
            </span>
            <span className="presence-stats-day-label" aria-hidden="true">
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function PresenceStats({ status, data }: PresenceStatsProps) {
  return (
    <section className="presence-stats" aria-labelledby="presence-stats-title">
      <h3 id="presence-stats-title">Visitas a la maqueta</h3>
      <p className="presence-stats-note">
        Datos agregados de quienes eligen participar. El recorrido se estima caminando.
      </p>
      {status === 'loading' && (
        <p className="presence-stats-message" role="status">
          Cargando estadísticas…
        </p>
      )}
      {status === 'error' && (
        <p className="presence-stats-message" role="status">
          Ahora no se pueden consultar las estadísticas.
        </p>
      )}
      {status === 'empty' && (
        <p className="presence-stats-message" role="status">
          Aún no hay datos agregados para mostrar.
        </p>
      )}
      {status === 'ready' && data && (
        <>
          <dl className="presence-stats-grid">
            <div>
              <dt>Visitas voluntarias</dt>
              <dd>{number.format(data.visits)}</dd>
            </div>
            <div>
              <dt>Tiempo total</dt>
              <dd>{duration(data.totalDurationSeconds)}</dd>
            </div>
            <div>
              <dt>Media por visita</dt>
              <dd>{duration(data.averageDurationSeconds)}</dd>
            </div>
            <div>
              <dt>Distancia recorrida a pie</dt>
              <dd>{distance(data.walkedMeters)}</dd>
            </div>
          </dl>
          <div className="presence-stats-exploration">
            <h4>Cómo se explora</h4>
            <dl>
              <div>
                <dt>Con el mapa</dt>
                <dd>{number.format(data.visitsWithMap)}</dd>
              </div>
              <div>
                <dt>Con el dron</dt>
                <dd>{number.format(data.visitsWithDrone)}</dd>
              </div>
              <div>
                <dt>Con el coche</dt>
                <dd>{number.format(data.visitsWithCar)}</dd>
              </div>
            </dl>
          </div>
          {data.dailyActivity.length > 0 && (
            <div className="presence-stats-history">
              <h4>Actividad reciente</h4>
              <Activity days={data.dailyActivity} />
            </div>
          )}
        </>
      )}
    </section>
  );
}
