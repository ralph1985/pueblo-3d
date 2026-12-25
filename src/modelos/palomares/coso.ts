import { alturaTerreno } from '../../datos';
import { transformarEscena } from '../../geografia';
import type { Malla, V3 } from '../../mundo/malla';

// Representación esquemática de la fuente central observada en las fotos.
export function plazaCoso(m: Malla, datos: Parameters<typeof alturaTerreno>[0]) {
  const referencia = { lat: 39.946244, lon: -2.598720, alt: datos.origen.alt };
  const [cx, , cz] = transformarEscena(referencia, datos.origen)([0, 0, 0]);
  const base = alturaTerreno(datos, cx, cz) + 0.18;
  const punto = (radio: number, angulo: number, y: number): V3 =>
    [cx + radio * Math.cos(angulo), y, cz + radio * Math.sin(angulo)];
  const n = 32;
  const anillo = (rInterior: number, rExterior: number, y: number, color: string) => {
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n, b = (i + 1) * Math.PI * 2 / n;
      m.quad(punto(rInterior, a, y), punto(rExterior, a, y),
        punto(rExterior, b, y), punto(rInterior, b, y), color, [0, 1, 0]);
    }
  };
  const pared = (radio: number, y0: number, y1: number, color: string) => {
    for (let i = 0; i < n; i++) {
      const a = i * Math.PI * 2 / n, b = (i + 1) * Math.PI * 2 / n;
      m.quad(punto(radio, a, y0), punto(radio, b, y0),
        punto(radio, b, y1), punto(radio, a, y1), color, [Math.cos(a), 0, Math.sin(a)]);
    }
  };
  anillo(1.45, 1.8, base, '#c2b9a7');
  pared(1.8, base - 0.1, base + 0.35, '#b7ad9b');
  anillo(1.45, 1.8, base + 0.35, '#d4ccbb');
  // La fotografía aérea muestra un dibujo claro en forma de estrella.
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    m.tri(punto(.38,a - .22,base + .39), punto(1.25,a,base + .39),
      punto(.38,a + .22,base + .39), '#e6e1d5', [0,1,0]);
  }
  anillo(0.35, 0.7, base + 0.4, '#c8c0af');
  pared(0.42, base + 0.35, base + 1.05, '#bdb4a3');
  anillo(0.24, 0.42, base + 1.05, '#d4ccbb');
}

// Alzado simplificado hacia la plaza, situado sobre la arista catastral.
export function fachadaAyuntamiento(m: Malla, datos: Parameters<typeof alturaTerreno>[0]) {
  const edificio = datos.edificios.find(e => e.id === '4321010VK3242S_part3');
  if (!edificio) return;
  const origen = { lat: 39.945842, lon: -2.598374, alt: 884.5 };
  const trasladar = transformarEscena(origen, datos.origen);
  const a = trasladar([-45.8, 0, -56.7]);
  const b = trasladar([-20.8, 0, -69.0]);
  const dx = b[0] - a[0], dz = b[2] - a[2], longitud = Math.hypot(dx, dz);
  const nx = -dz / longitud, nz = dx / longitud;
  const base = edificio.h1;
  const p = (t: number, y: number, profundidad = .08): V3 =>
    [a[0] + dx * t + nx * profundidad, base + y, a[2] + dz * t + nz * profundidad];
  const plano = (t0: number, t1: number, y0: number, y1: number, color: string, profundidad = .08) =>
    m.quad(p(t0,y0,profundidad), p(t1,y0,profundidad), p(t1,y1,profundidad), p(t0,y1,profundidad), color, [nx,0,nz]);
  plano(0,1,0,6.1,'#eeeae1');
  plano(0,1,0,.7,'#c7b9a7',.1);
  for (const t of [.09,.23,.37,.53,.68,.83,.94]) {
    plano(t-.022,t+.022,1.05,2.4,'#844d51',.12);
    plano(t-.022,t+.022,3.8,5.55,'#93545a',.12);
    plano(t-.025,t+.025,3.8,3.88,'#504b46',.14);
    plano(t-.025,t+.025,4.55,4.62,'#504b46',.14);
    for (const d of [-.02,0,.02]) plano(t+d-.002,t+d+.002,3.8,4.62,'#504b46',.15);
  }
  // Torre del reloj, proporciones aproximadas a partir de las vistas de calle.
  const t0 = .78, t1 = .99;
  const atras = -4.5;
  plano(t0,t1,6.1,9.7,'#eeeae1',.1);
  m.quad(p(t0,6.1,atras),p(t0,6.1,.1),p(t0,9.7,.1),p(t0,9.7,atras),'#e2ded5',[-dx,0,-dz]);
  m.quad(p(t1,6.1,.1),p(t1,6.1,atras),p(t1,9.7,atras),p(t1,9.7,.1),'#e2ded5',[dx,0,dz]);
  m.quad(p(t0,9.7,.1),p(t1,9.7,.1),p((t0+t1)/2,10.15,-2.2),p(t0,9.7,atras),'#a77b60',[0,1,0]);
  m.tri(p(t1,9.7,.1),p(t1,9.7,atras),p((t0+t1)/2,10.15,-2.2),'#a77b60',[0,1,0]);
  plano(.84,.93,7.8,9.2,'#f8f6ef',.13);
  plano(.883,.887,8.05,9.0,'#4e4b46',.15);
  plano(.885,.914,8.47,8.52,'#4e4b46',.16);
  // Mástil y dos altavoces visibles sobre el tejado.
  const mastil = (t: number, y: number, profundidad: number) => p(t,y,profundidad);
  m.quad(mastil(.883,10.05,-2.2),mastil(.887,10.05,-2.2),
    mastil(.887,11.6,-2.2),mastil(.883,11.6,-2.2),'#575754',[nx,0,nz]);
  m.quad(mastil(.83,10.8,-2.2),mastil(.885,10.8,-2.2),
    mastil(.885,11.12,-2.2),mastil(.83,11.12,-2.2),'#676966',[nx,0,nz]);
  m.quad(mastil(.885,10.8,-2.2),mastil(.94,10.8,-2.2),
    mastil(.94,11.12,-2.2),mastil(.885,11.12,-2.2),'#676966',[nx,0,nz]);

}
