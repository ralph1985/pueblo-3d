import { useEffect, useMemo, useRef } from 'react';
import type { Datos } from '../datos';
import { alternarAereo, alternarBrujula, alternarDron, alternarGps, alternarRapido, entrada, setUi, useUi } from '../entrada';
import { TACTIL } from '../parametros';
import { colocarRotulos, type Rotulo } from './rotulos';

const ZONAS: Record<string, string> = {
  verde: '#9bb36e', bosque: '#7d9460', piscina: '#6cc3e3', deporte: '#c9c2b0', plaza: '#e3d6b8',
  aparcamiento: '#c8c1b4', cementerio: '#bfb39c', cultivo: '#e2d2a4',
};

function dibujarPlano(d: Datos) {
  const c = d.casco, W = (c.nx - 1) * c.paso, H = (c.nz - 1) * c.paso;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  const X = (x: number) => x - c.x0, Z = (z: number) => z - c.z0;
  const poli = (p: number[]) => { g.beginPath(); for (let k = 0; k < p.length; k += 2) g[k ? 'lineTo' : 'moveTo'](X(p[k]), Z(p[k + 1])); g.closePath(); };
  g.fillStyle = '#efe4cc'; g.fillRect(0, 0, W, H);
  for (const z of d.zonas) { const col = ZONAS[z.tipo]; if (!col) continue; g.fillStyle = col; poli(z.p); g.fill(); }
  g.fillStyle = '#86a35a';
  for (const [x, z, r] of d.arboles ?? []) { g.beginPath(); g.arc(X(x), Z(z), r * 0.8, 0, 7); g.fill(); }
  g.strokeStyle = '#9fc3d8'; g.lineWidth = 2;
  for (const cau of d.cauces) { g.beginPath(); for (let k = 0; k < cau.p.length; k += 3) g[k ? 'lineTo' : 'moveTo'](X(cau.p[k]), Z(cau.p[k + 2])); g.stroke(); }
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const cl of d.calles) {
    g.strokeStyle = cl.tipo === 'track' || cl.tipo === 'path' || cl.tipo === 'footway' ? '#d8c8a6' : '#ffffff';
    g.lineWidth = cl.ancho;
    g.beginPath(); for (let k = 0; k < cl.p.length; k += 3) g[k ? 'lineTo' : 'moveTo'](X(cl.p[k]), Z(cl.p[k + 2])); g.stroke();
  }
  for (const e of d.edificios) {
    g.fillStyle = e.uso === 'industrial' || e.uso === 'agricola' ? '#b9ad99' : '#c79a7a';
    poli(e.p); g.fill();
  }
  return cv;
}

export function Mapa({ datos }: { datos: Datos }) {
  const grande = useUi((u) => u.mapa), dentro = useUi((u) => u.dentro), aereo = useUi((u) => u.aereo), rapido = useUi((u) => u.rapido), dron = useUi((u) => u.dron);
  const brujula = useUi((u) => u.brujula);
  const conBrujula = brujula === 'buscando' || brujula === 'activa' || brujula === 'sin-norte';
  const gps = useUi((u) => u.gps?.estado), guiado = useUi((u) => u.guiado);
  const conGps = gps === 'buscando' || gps === 'activo' || gps === 'debil' || gps === 'fuera';
  const plano = useMemo(() => dibujarPlano(datos), [datos]);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!dentro) return;
    let f = 0;
    const c = datos.casco;
    const pois = datos.pois.filter((p) => p.tipo !== 'place=village' && p.tipo !== 'tourism=attraction');
    let rotulos: Rotulo[] = [], medidas = [0, 0];
    const pintar = () => {
      f = requestAnimationFrame(pintar);
      const cv = ref.current;
      if (!cv) return;
      const g = cv.getContext('2d')!, dpr = devicePixelRatio || 1;
      const w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const px = entrada.x - c.x0, pz = entrada.z - c.z0;
      let esc: number, ox: number, oz: number;
      if (grande) {
        esc = Math.min(w / plano.width, h / plano.height);
        ox = (w - plano.width * esc) / 2; oz = (h - plano.height * esc) / 2;
      } else {
        esc = w / 220;
        ox = w / 2 - px * esc; oz = h / 2 - pz * esc;
      }
      g.imageSmoothingEnabled = true;
      g.drawImage(plano, ox, oz, plano.width * esc, plano.height * esc);
      if (grande && w > 8) {
        g.font = '600 13px system-ui, sans-serif'; g.textAlign = 'center';
        const anchoMaximo = w - 8;
        const puntos = pois.map((p) => ({ x: ox + (p.x - c.x0) * esc, y: oz + (p.z - c.z0) * esc }));
        if (w !== medidas[0] || h !== medidas[1]) {
          medidas = [w, h];
          rotulos = colocarRotulos(puntos.map((p, i) => ({
            ...p, ancho: Math.min(g.measureText(pois[i].nombre).width, anchoMaximo),
          })), w, h);
        }
        g.fillStyle = '#2e261d'; g.lineWidth = 3; g.strokeStyle = 'rgba(255,250,240,0.9)';
        for (const p of puntos) { g.beginPath(); g.arc(p.x, p.y, 3.5, 0, 7); g.fill(); }
        rotulos.forEach((r, i) => {
          g.strokeText(pois[i].nombre, r.x, r.y, anchoMaximo);
          g.fillText(pois[i].nombre, r.x, r.y, anchoMaximo);
        });
      }
      const x = ox + px * esc, y = oz + pz * esc;
      g.save(); g.translate(x, y); g.rotate(-entrada.yaw);
      g.fillStyle = '#d2452f'; g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath(); g.fill(); g.stroke();
      g.restore();
    };
    pintar();
    return () => cancelAnimationFrame(f);
  }, [datos, plano, grande, dentro]);
  if (!dentro) return null;
  const parar = (e: React.PointerEvent) => e.stopPropagation();
  return (
    <>
      <div className={grande ? 'mapa grande' : 'mapa'} role="button" tabIndex={0}
        aria-label={grande ? 'Cerrar plano' : 'Abrir plano'} aria-expanded={grande}
        onPointerDown={parar} onClick={() => setUi({ mapa: !grande })}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setUi({ mapa: !grande }); }
        }}>
        <canvas ref={ref} />
        {!grande && <span className="norte">N</span>}
        {grande && <span className="cerrar">{TACTIL ? 'Toca para cerrar' : 'M o clic para cerrar'}</span>}
      </div>
      {!dron && (
        <>
          <button className="aereo" onPointerDown={parar} onClick={(e) => { e.stopPropagation(); alternarAereo(); }}>
            {aereo ? 'Bajar a la calle' : 'Vista aérea'}{TACTIL ? '' : ' (V)'}
          </button>
          <button className={rapido ? 'aereo rapido activo' : 'aereo rapido'} disabled={guiado} onPointerDown={parar} onClick={(e) => { e.stopPropagation(); alternarRapido(); }}>
            {rapido ? 'Ir andando' : 'Ir rápido'}{TACTIL ? '' : ' (R)'}
          </button>
          <button className="aereo vuelo-dron" onPointerDown={parar} onClick={(e) => { e.stopPropagation(); alternarDron(); if (e.detail) e.currentTarget.blur(); }}>
            Modo dron{TACTIL ? '' : ' (F)'}
          </button>
          <button className={conGps ? 'aereo modo-gps activo' : 'aereo modo-gps'} aria-pressed={conGps} onPointerDown={parar} onClick={(e) => { e.stopPropagation(); alternarGps(); if (e.detail) e.currentTarget.blur(); }}>
            Modo GPS{TACTIL ? '' : ' (G)'}
          </button>
          {TACTIL && (
            <button className={conBrujula ? 'aereo brujula activo' : 'aereo brujula'} aria-pressed={conBrujula} onPointerDown={parar} onClick={(e) => { e.stopPropagation(); alternarBrujula(); }}>
              Brújula
            </button>
          )}
        </>
      )}
    </>
  );
}
