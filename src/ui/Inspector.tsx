import { useMemo, useState } from 'react';
import type { Datos } from '../datos';
import { ESTADOS, etiquetas, estado, type Estado, type Ficha, type Inventario } from '../inventario';
import { compararGeometria, modoGeometria } from '../modelos/modo';
import './inspector.css';

const TODOS = Object.keys(ESTADOS) as Estado[];
type Props = {
  datos: Datos;
  inventario?: Inventario;
  fichas: Map<string, Ficha>;
  aplicados: ReadonlyMap<string, string[]>;
};
const camino = (p: number[]) => p.reduce((d, x, i) => (i % 2 ? d : `${d}${i ? 'L' : 'M'}${x},${p[i + 1]} `), '') + 'Z';
const valor = (v: string | number | null) =>
  v === null ? 'sin dato' : typeof v === 'number' ? v.toLocaleString('es') : v;

export default function Inspector({ datos, inventario, fichas, aplicados }: Props) {
  const [mostrar, setMostrar] = useState(false);
  const [filtro, setFiltro] = useState<Estado | ''>('');
  const [seleccion, setSeleccion] = useState('');
  const partes = useMemo(
    () =>
      datos.edificios.map((e) => ({
        e,
        estilo: estado(fichas.get(e.id), !!datos.partesLidar?.has(e.id), inventario),
        d: [e.p, ...(e.huecos ?? [])].map(camino).join(' '),
      })),
    [datos, fichas, inventario],
  );
  const e = datos.edificios.find((b) => b.id === seleccion),
    f = fichas.get(seleccion);
  const zona = datos.casco;
  const url = new URL(location.href);
  url.searchParams.set('go', '1');
  const p = url.searchParams;
  const enVista = aplicados.get(seleccion) ?? [];
  const documentados = Object.values(f?.atributos ?? {}).filter((a) => a.estado !== 'desconocido').length;
  const enriquecida = modoGeometria(p) === 'personalizado' && p.get('enriquecimiento') !== '0';
  const w = (zona.nx - 1) * zona.paso,
    h = (zona.nz - 1) * zona.paso;
  const vistas = partes.filter((p) => !filtro || p.estilo === filtro);
  const conteos = partes.reduce(
    (acc, p) => {
      acc[p.estilo]++;
      return acc;
    },
    { original: 0, lidar: 0, ortofoto: 0, foto: 0, documentado: 0, revisado: 0 },
  );
  return (
    <aside className="inspector" aria-label="Inspector de edificios" onPointerDown={(ev) => ev.stopPropagation()}>
      <button type="button" className="inspector-toggle" aria-expanded={mostrar} onClick={() => setMostrar(!mostrar)}>
        {mostrar ? 'Cerrar inspector' : 'Inspector de edificios'}
      </button>
      {mostrar && (
        <div className="inspector-panel">
          <h2>Edificios · {datos.origen.nombre}</h2>
          {(!inventario || !fichas.size) && (
            <p role="status">No hay fichas compatibles disponibles. Se muestra la escena base.</p>
          )}
          <p>Partes por fuente · {enriquecida ? 'Vista enriquecida' : 'Comparación con escena previa'}</p>
          <p>Partes con atributos aplicados en esta vista: {aplicados.size}.</p>
          <nav className="inspector-comparar" aria-label="Comparar escenas">
            <a href={compararGeometria(url, 'personalizado', true)}>Después</a>
            <a href={compararGeometria(url, 'personalizado', false)}>Antes</a>
            <a href={compararGeometria(url, 'lidar')}>LiDAR previo</a>
            <a href={compararGeometria(url, 'original')}>Original</a>
          </nav>
          <div className="inspector-leyenda" aria-label="Filtrar por estado">
            <button
              type="button"
              aria-pressed={filtro === ''}
              onClick={() => {
                setFiltro('');
                setSeleccion('');
              }}
            >
              Todas
            </button>
            {TODOS.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={filtro === k}
                onClick={() => {
                  setFiltro(filtro === k ? '' : k);
                  setSeleccion('');
                }}
              >
                <span className="inspector-muestra" style={{ background: ESTADOS[k].color }} />
                {ESTADOS[k].etiqueta} {conteos[k]}
              </button>
            ))}
          </div>
          <svg
            className="inspector-plano"
            viewBox={`${zona.x0} ${zona.z0} ${w} ${h}`}
            role="group"
            aria-label="Plano de partes de edificios. Los originales en gris indican zonas con evidencia pendiente"
          >
            {datos.calles.map((c, i) => (
              <polyline
                key={i}
                points={c.p.filter((_, k) => k % 3 !== 1).join(' ')}
                fill="none"
                stroke="#dad0be"
                strokeWidth={Math.max(1, c.ancho)}
              />
            ))}
            {vistas.map((p) => (
              <path
                key={p.e.id}
                d={p.d}
                fill={ESTADOS[p.estilo].color}
                fillRule="evenodd"
                stroke={p.e.id === seleccion ? '#2d2521' : '#60584d'}
                strokeWidth={p.e.id === seleccion ? 2 : 0.35}
                onClick={() => setSeleccion(p.e.id)}
              >
                <title>
                  {p.e.id} · {ESTADOS[p.estilo].etiqueta}
                </title>
              </path>
            ))}
          </svg>
          <label className="inspector-select">
            Parte catastral o geometría
            <select value={seleccion} onChange={(ev) => setSeleccion(ev.target.value)}>
              <option value="">Selecciona en el plano o en la lista</option>
              {vistas.map((p) => (
                <option key={p.e.id} value={p.e.id}>
                  {p.e.id}
                </option>
              ))}
            </select>
          </label>
          {e && (
            <section className="inspector-ficha" aria-live="polite">
              <h3>{f?.referencia ?? e.id.split('_part')[0]}</h3>
              <p>
                {e.id} · {ESTADOS[estado(f, !!datos.partesLidar?.has(e.id), inventario)].etiqueta}
              </p>
              <p>
                Plantas en escena: {f?.original.plantas ?? e.plantas ?? 'sin dato'}
                {e.color && ` · Color previo ${e.color}`}
              </p>
              {f?.validacion === 'validado' && <p>Parte validada.</p>}
              {f && (
                <p>
                  Atributos documentados: {documentados}. Aplicados en esta vista: {enVista.length}.
                </p>
              )}
              {f &&
                Object.entries(f.atributos).map(([k, a]) => (
                  <div key={k} className="inspector-atributo">
                    <strong>
                      {etiquetas[k] ?? k} · {valor(a.valor)}
                      {k === 'altura' ? ' m' : ''}
                    </strong>
                    <p>
                      {a.estado === 'desconocido'
                        ? 'Sin documentar'
                        : enVista.includes(k)
                          ? 'Documentado y aplicado'
                          : 'Documentado · sin aplicar en esta vista'}
                    </p>
                    <p>
                      {a.estado} · confianza {a.confianza}
                      {a.fecha ? ` · ${a.fecha}` : ''}
                    </p>
                    <p>{a.detalle}</p>
                    {f.original[k] != null && (
                      <p>
                        Antes: {valor(f.original[k])}
                        {k === 'altura' ? ' m' : ''}.
                      </p>
                    )}
                    <ul>
                      {a.fuentes.map((s) => {
                        const fuente = inventario?.fuentes[s];
                        const url = fuente?.url?.startsWith('https://') ? fuente.url : undefined;
                        return (
                          <li key={s}>
                            {s === a.principal && <strong>Fuente principal · </strong>}
                            {url ? <a href={url}>{fuente?.nombre}</a> : (fuente?.nombre ?? s)}
                            {fuente?.fecha && ` · ${fuente.fecha}${fuente.fechaTipo ? ` (${fuente.fechaTipo})` : ''}`}
                          </li>
                        );
                      })}
                    </ul>
                    {a.fotos?.length ? <p>Fotos: {a.fotos.join(', ')}</p> : null}
                  </div>
                ))}
              {!!f?.historial.length && (
                <details>
                  <summary>Historial de correcciones</summary>
                  {f.historial.toReversed().map((h, i) => (
                    <div key={i} className="inspector-atributo">
                      <strong>
                        {h.lote}
                        {h.fecha ? ` · ${h.fecha}` : ''}
                      </strong>
                      <ul>
                        {Object.entries(h.cambios).map(([k, c]) => (
                          <li key={k}>
                            {etiquetas[k] ?? k} · {valor(c.antes)} → {valor(c.después)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </details>
              )}
              {f?.pendientes.length ? <p>Pendiente: {f.pendientes.map((k) => etiquetas[k] ?? k).join(', ')}.</p> : null}
              {!f && <p>Faltan observaciones fiables por atributo. Busca tomas de cubierta y fachadas en esta zona.</p>}
            </section>
          )}
        </div>
      )}
    </aside>
  );
}
