import { useEffect, useMemo, useRef } from 'react';
import type { Datos } from '../datos';
import { abrirPanel, alternarAereo, cerrarPanel, entrada, getUi, setUi, volverALaCalle, useUi } from '../entrada';
import { TACTIL } from '../parametros';
import Icono, { type NombreIcono } from './Icono';
import { colocarRotulos, type Rotulo } from './rotulos';

const ZONAS: Record<string, string> = {
  verde: '#9bb36e', bosque: '#7d9460', piscina: '#6cc3e3', deporte: '#c4cede', plaza: '#f6f8fc',
  aparcamiento: '#cdd6e4', cementerio: '#b9c4d6', cultivo: '#dfe6d2',
};

function dibujarPlano(d: Datos) {
  const c = d.casco, W = (c.nx - 1) * c.paso, H = (c.nz - 1) * c.paso;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  const X = (x: number) => x - c.x0, Z = (z: number) => z - c.z0;
  const poli = (p: number[]) => { g.beginPath(); for (let k = 0; k < p.length; k += 2) g[k ? 'lineTo' : 'moveTo'](X(p[k]), Z(p[k + 1])); g.closePath(); };
  g.fillStyle = '#e6edf8'; g.fillRect(0, 0, W, H);
  for (const z of d.zonas) { const col = ZONAS[z.tipo]; if (!col) continue; g.fillStyle = col; poli(z.p); g.fill(); }
  g.fillStyle = '#86a35a';
  for (const [x, z, r] of d.arboles ?? []) { g.beginPath(); g.arc(X(x), Z(z), r * 0.8, 0, 7); g.fill(); }
  g.strokeStyle = '#9fc3d8'; g.lineWidth = 2;
  for (const cau of d.cauces) { g.beginPath(); for (let k = 0; k < cau.p.length; k += 3) g[k ? 'lineTo' : 'moveTo'](X(cau.p[k]), Z(cau.p[k + 2])); g.stroke(); }
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const cl of d.calles) {
    g.strokeStyle = cl.tipo === 'track' || cl.tipo === 'path' || cl.tipo === 'footway' ? '#c3d0e6' : '#ffffff';
    g.lineWidth = cl.ancho;
    g.beginPath(); for (let k = 0; k < cl.p.length; k += 3) g[k ? 'lineTo' : 'moveTo'](X(cl.p[k]), Z(cl.p[k + 2])); g.stroke();
  }
  for (const e of d.edificios) {
    g.fillStyle = e.uso === 'industrial' || e.uso === 'agricola' ? '#9fb0cf' : '#5b7cc0';
    poli(e.p); g.fill();
  }
  return cv;
}

export function Mapa({ datos }: { datos: Datos }) {
  const grande = useUi((u) => u.mapa), dentro = useUi((u) => u.dentro), aereo = useUi((u) => u.aereo), dron = useUi((u) => u.dron);
  // El panel lateral los tapa: mientras está abierto, fuera del recorrido del teclado.
  const panel = useUi((u) => u.panel);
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
        g.fillStyle = '#14264f'; g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,0.92)';
        for (const p of puntos) { g.beginPath(); g.arc(p.x, p.y, 3.5, 0, 7); g.fill(); }
        rotulos.forEach((r, i) => {
          g.strokeText(pois[i].nombre, r.x, r.y, anchoMaximo);
          g.fillText(pois[i].nombre, r.x, r.y, anchoMaximo);
        });
      }
      if (entrada.marcadas) {
        g.fillStyle = '#e8890c'; g.strokeStyle = '#14264f'; g.lineWidth = 1;
        for (const p of entrada.marcadas) {
          g.beginPath();
          for (let k = 0; k < p.length; k += 2) g[k ? 'lineTo' : 'moveTo'](ox + (p[k] - c.x0) * esc, oz + (p[k + 1] - c.z0) * esc);
          g.closePath(); g.fill(); g.stroke();
          // Con el pueblo entero en pantalla una casa mide dos píxeles: se le añade un punto.
          if (grande) { g.beginPath(); g.arc(ox + (p[0] - c.x0) * esc, oz + (p[1] - c.z0) * esc, 4, 0, 7); g.fill(); g.stroke(); }
        }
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
  const atajo = (tecla: string) => TACTIL ? '' : ` (${tecla})`;
  const boton = (icono: NombreIcono, texto: string, accion: (e: React.MouseEvent<HTMLButtonElement>) => void, clase = '') => (
    <button type="button" tabIndex={panel ? -1 : undefined} className={`boton-mando ${clase}`.trim()} onPointerDown={parar} onClick={(e) => { e.stopPropagation(); accion(e); }}>
      <Icono nombre={icono} /><span>{texto}</span>
    </button>
  );
  return (
    <>
      <div className={grande ? 'mapa grande' : 'mapa'} role="button" tabIndex={panel ? -1 : 0}
        aria-label={grande ? 'Cerrar plano' : 'Abrir plano'} aria-expanded={grande}
        onPointerDown={parar} onClick={(e) => {
          // `detail` es 0 con el teclado, que solo abre y cierra.
          if (grande && e.detail && entrada.alTocarPlano) {
            const r = ref.current!.getBoundingClientRect(), esc = Math.min(r.width / plano.width, r.height / plano.height);
            entrada.alTocarPlano((e.clientX - r.left - (r.width - plano.width * esc) / 2) / esc + datos.casco.x0,
              (e.clientY - r.top - (r.height - plano.height * esc) / 2) / esc + datos.casco.z0);
          }
          setUi({ mapa: !grande });
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setUi({ mapa: !grande }); }
        }}>
        <canvas ref={ref} />
        {!grande && <span className="norte">N</span>}
        {grande && <span className="cerrar">{entrada.alTocarPlano ? TACTIL ? 'Toca tu casa' : 'Haz clic en tu casa' : TACTIL ? 'Toca para cerrar' : 'Clic o M para cerrar'}</span>}
      </div>
      <div className={dron ? 'botones en-dron' : 'botones'}>
        {boton(aereo || dron ? 'andar' : 'aerea', aereo || dron ? `Bajar a la calle${atajo(dron ? 'F' : 'V')}` : `Vista aérea${atajo('V')}`,
          () => { if (aereo || dron) volverALaCalle(); else alternarAereo(); })}
        {boton('ajustes', `Ajustes${atajo('O')}`, () => { if (getUi().panel) cerrarPanel(); else abrirPanel(); }, 'boton-ajustes')}
        {dron && boton('reiniciar', `Reiniciar${atajo('R')}`, (e) => { entrada.reiniciar = true; if (e.detail) e.currentTarget.blur(); })}
      </div>
    </>
  );
}
