import { alturaTerreno, dentro, pares, type Datos, type Edificio } from '../../datos';
import { transformarEscena } from '../../geografia';
import type { Malla, V3 } from '../../mundo/malla';
import { segmentosDePlanta } from '../geometria';

type Punto = [number, number];
type Cuatro = [Punto, Punto, Punto, Punto];

export const AUXILIAR_PISCINA = '4718001VK3241N_part1';
export const NAVE_ESTE = '4818602VK3241N_part1';

const REFERENCIA = { lat: 39.945842, lon: -2.598374, alt: 884.5 };
const PABELLON: Cuatro = [[285.95, 170.41], [314.36, 170.14], [313.95, 216.35], [285.74, 216.02]];
const PADEL: Cuatro = [[366.82, 249.01], [377.42, 248.85], [377.93, 269.26], [367.33, 269.82]];
const FRONTON: Cuatro = [[380.06, 240.26], [392.67, 239.72], [393.72, 273.94], [380.31, 274.88]];
const VASO: Cuatro = [[364.32, 182.17], [372.11, 185.4], [370.1, 188.6], [362.51, 185.36]];
const ANDEN_VASO: Cuatro = [[363.53, 180.16], [373.72, 184.41], [371.29, 190.2], [360.9, 185.95]];
const ANDEN_PRINCIPAL: Cuatro = [[349.21, 205.11], [377.37, 216.84], [386.05, 199.47], [358.7, 187.14]];
const ACERA_NORTE: Cuatro = [[315.61, 203.15], [328, 205.81], [335.97, 214.05], [322.32, 221.03]];
const ACERA_ESTE: Cuatro = [[366.52, 226.19], [375.33, 224.83], [378.63, 246.86], [365.62, 247.8]];
const ARRIBA: V3 = [0, 1, 0];
const cota = (y: number) => y - REFERENCIA.alt;

function contexto(datos: Datos) {
  const aReferencia = transformarEscena(datos.origen, REFERENCIA);
  const aEscena = transformarEscena(REFERENCIA, datos.origen);
  const trasladar = (p: Punto): Punto => {
    const [x, , z] = aReferencia([p[0], 0, p[1]]);
    return [x, z];
  };
  const vertice = ([x, z]: Punto, y: number): V3 => aEscena([x, y, z]);
  const suelo = (p: Punto) => {
    const [x, y, z] = vertice(p, 0);
    return alturaTerreno(datos, x, z) - y;
  };
  return { trasladar, vertice, suelo };
}
type Contexto = ReturnType<typeof contexto>;

const lerp = ([x,z]: Punto, [a,b]: Punto, t: number): Punto => [x + (a - x)*t, z + (b - z)*t];
const longitud = ([x,z]: Punto, [a,b]: Punto) => Math.hypot(a-x, b-z);
const centro = (p: Cuatro) => lerp(lerp(p[0],p[2],.5), lerp(p[1],p[3],.5), .5);

function sueloPavimentado(m: Malla, c: Contexto, [a,b,d,e]: Cuatro, color: string,
  altura = (p: Punto) => c.suelo(p) + .09) {
  const nx = Math.max(1, Math.ceil(longitud(a,b) / 3));
  const nz = Math.max(1, Math.ceil(longitud(a,e) / 3));
  const punto = (x: number,z: number) => {
    const p = lerp(lerp(a,b,x/nx), lerp(e,d,x/nx), z/nz);
    return c.vertice(p, altura(p));
  };
  for (let x=0; x<nx; x++) for (let z=0; z<nz; z++) {
    m.quad(punto(x,z),punto(x+1,z),punto(x+1,z+1),punto(x,z+1),color,ARRIBA);
  }
}

function edificio(m: Malla, c: Contexto, p: Cuatro, alero: number, pico: number,
  pared: string, cubierta: string, hip = false) {
  const [a,b,d,e] = p;
  const n = lerp(a,b,.5), s = lerp(e,d,.5);
  const v = (p: Punto) => c.vertice(p,alero);
  const altoN = c.vertice(lerp(n,s,hip ? .29 : 0),pico);
  const altoS = c.vertice(lerp(s,n,hip ? .29 : 0),pico);
  const [cx,cz] = centro(p);
  for (let i=0; i<4; i++) {
    const a = p[i], b = p[(i+1)%4], [x,z] = lerp(a,b,.5);
    m.quad(c.vertice(a,c.suelo(a)-.3),c.vertice(b,c.suelo(b)-.3),v(b),v(a),pared,[x-cx,0,z-cz]);
  }
  m.quad(v(a),v(e),altoS,altoN,cubierta,ARRIBA);
  m.quad(v(d),v(b),altoN,altoS,cubierta,ARRIBA);
  m.tri(v(a),v(b),altoN,hip?cubierta:pared,hip?ARRIBA:[n[0]-cx,0,n[1]-cz]);
  m.tri(v(d),v(e),altoS,hip?cubierta:pared,hip?ARRIBA:[s[0]-cx,0,s[1]-cz]);
}

function muroFronton(m: Malla, c: Contexto, a: Punto, b: Punto, ancho: number, alto: number): Cuatro {
  const l = longitud(a,b), dx = (b[1]-a[1])*ancho/l, dz = (a[0]-b[0])*ancho/l;
  const p: Cuatro = [a,b,[b[0]+dx,b[1]+dz],[a[0]+dx,a[1]+dz]];
  const [cx,cz] = centro(p);
  const y = Math.max(...p.map(c.suelo)) + alto;
  for (let i=0; i<4; i++) {
    const a = p[i], b = p[(i+1)%4], [x,z] = lerp(a,b,.5);
    m.quad(c.vertice(a,c.suelo(a)-.2),c.vertice(b,c.suelo(b)-.2),
      c.vertice(b,y),c.vertice(a,y),i === 0 ? '#99b48b' : '#bcafa0',[x-cx,0,z-cz]);
  }
  m.quad(...p.map(q=>c.vertice(q,y)) as [V3,V3,V3,V3],'#e1d6c6',ARRIBA);
  return p;
}

function pavimentoFronton(m: Malla, c: Contexto) {
  sueloPavimentado(m, c, FRONTON, '#c5c2b5');
  const [a,b,d,e] = FRONTON;
  const punto = (x: number, z: number) => lerp(lerp(a,b,x), lerp(e,d,x), z);
  const linea = (x0: number, z0: number, x1: number, z1: number, color: string) => {
    sueloPavimentado(m, c, [punto(x0,z0), punto(x1,z0), punto(x1,z1), punto(x0,z1)],
      color, p => c.suelo(p) + .13);
  };

  // Trazos visibles en la foto, situados proporcionalmente sobre la planta.
  const blanco = '#dedbd1';
  linea(.16, .19, .167, .88, blanco);
  linea(.24, .19, .247, .88, blanco);
  linea(.84, .19, .847, .88, blanco);
  linea(.16, .19, .847, .193, blanco);
  linea(.16, .88, .847, .883, blanco);
  linea(.32, .03, .327, .96, '#b6a45f');
  for (const z of [.35, .57, .76]) linea(.327, z, .90, z + .003, '#b6a45f');
}

function pistaPadel(m: Malla, c: Contexto) {
  sueloPavimentado(m, c, PADEL, '#8e9b77');

  // La ortofoto permite leer el perímetro y la separación transversal.
  const [a, b, d, e] = PADEL;
  const interior = [lerp(a,d,.025), lerp(b,e,.025), lerp(d,a,.025), lerp(e,b,.025)] as Cuatro;
  PADEL.forEach((p,i) => {
    const j = (i+1)%4;
    sueloPavimentado(m,c,[p,PADEL[j],interior[j],interior[i]],'#cbd0af',q=>c.suelo(q)+.105);
  });

  const inicio = lerp(a,e,.5), fin = lerp(b,d,.5);
  const cerca = lerp(inicio,fin,.008), lejos = lerp(fin,inicio,.008);
  const pie = (p: Punto) => c.suelo(p) + .09;
  const alto = Math.max(pie(inicio),pie(fin)) + .9;
  const tejer = (q: Punto, r: Punto, y0: number, y1: number, tope: number, color: string) => {
    const a = c.vertice(q,y0), b = c.vertice(r,y1);
    const d = c.vertice(r,tope), e = c.vertice(q,tope);
    m.quad(a,b,d,e,color,[0,0,-1]);
    m.quad(a,b,d,e,color,[0,0,1]);
  };
  for (const [q,r] of [[inicio,cerca],[lejos,fin]]) {
    tejer(q,r,pie(q),pie(r),alto,'#535d50');
  }
  tejer(inicio,fin,alto-.025,alto-.025,alto,'#e1ddc8');
  for (let i=1; i<28; i++) {
    const q = lerp(inicio,fin,i/28-.001), r = lerp(inicio,fin,i/28+.001);
    tejer(q,r,pie(q),pie(r),alto-.025,'#5f6b57');
  }
  const [x,,z] = c.vertice(inicio,0), [u,,v] = c.vertice(fin,0);
  return [x,z,u,v] as [number,number,number,number];
}

function anden(m: Malla, c: Contexto, interior: Cuatro, exterior: Cuatro, pintarVaso: boolean) {
  const agua = Math.max(...interior.map(c.suelo)) + .07;
  const altura = (p: Punto) => Math.max(agua-.025,c.suelo(p)+.07);
  for (let i=0; i<4; i++) {
    const j = (i+1)%4;
    sueloPavimentado(m,c,[interior[i],interior[j],exterior[j],exterior[i]],'#e4dbcd',altura);
  }
  if (pintarVaso) {
    const [a,b,d,e] = interior.map(p=>c.vertice(p,agua));
    m.quad(a,b,d,e,'#67b4cd',ARRIBA);
  }
}

export function entornoPlaza(m: Malla, datos: Datos) {
  const c = contexto(datos);
  const plantas: number[][] = [], segmentos = [];
  const pisable = (p: Cuatro) => p.flatMap(q=> {
    const [x,,z] = c.vertice(q,0);
    return [x,z];
  });
  const ocupa = (p: Cuatro) => {
    const [x,,z] = c.vertice(centro(p),0);
    const huella = pisable(p);
    return datos.edificios.some(e => dentro(x,z,e.p) ||
      pares(e.p).some(([x,z])=>dentro(x,z,huella)) || pares(huella).some(([x,z])=>dentro(x,z,e.p)));
  };
  if (!ocupa(PABELLON)) {
    edificio(m,c,PABELLON,cota(899.9),cota(902.6),'#c4b5a1','#a8624c');
    plantas.push(pisable(PABELLON));
  }
  segmentos.push(pistaPadel(m,c));
  pavimentoFronton(m,c);
  // Alturas estimadas por perspectiva: ambos paños superan claramente la escala inicial.
  plantas.push(pisable(muroFronton(m,c,FRONTON[2],FRONTON[3],.32,7.2)));
  plantas.push(pisable(muroFronton(m,c,FRONTON[1],FRONTON[2],.27,5.8)));

  sueloPavimentado(m,c,ACERA_NORTE,'#d1c5b3');
  sueloPavimentado(m,c,ACERA_ESTE,'#d1c5b3');
  const grande = datos.zonas.find(z=>z.tipo==='piscina' && z.nombre==='Piscina municipal');
  const contorno = grande && pares(grande.p).map(c.trasladar);
  if (contorno?.length===4 && longitud(centro(contorno as Cuatro),centro(ANDEN_PRINCIPAL))<3) {
    anden(m,c,contorno as Cuatro,ANDEN_PRINCIPAL,false);
  }
  const [vx,,vz] = c.vertice(centro(VASO),0);
  if (!datos.zonas.some(z=>z.tipo==='piscina' && dentro(vx,vz,z.p))) {
    anden(m,c,VASO,ANDEN_VASO,true);
    segmentos.push(...segmentosDePlanta(pisable(VASO)));
  }
  segmentos.push(...plantas.flatMap(segmentosDePlanta));
  return { plantas, segmentos };
}

function ajustarCubierta(m: Malla, datos: Datos, parte: Edificio,
  anclaje: Punto, alero: number, pico: number, pared: string, cubierta: string, hip = false) {
  const c = contexto(datos);
  const p = pares(parte.p).map(c.trasladar) as Cuatro;
  if (p.length !== 4 || parte.huecos?.length || longitud(centro(p),anclaje)>2) return false as const;
  const [a,b,d,e] = p;
  edificio(m,c,longitud(a,b)<longitud(b,d)?p:[b,d,e,a],cota(alero),cota(pico),pared,cubierta,hip);
}

export const auxiliarPiscina = (m: Malla, d: Datos, e: Edificio) =>
  ajustarCubierta(m,d,e,[336.6,187.7],898,900,'#d3c3a9','#ad785f',true);
export const naveEste = (m: Malla, d: Datos, e: Edificio) =>
  ajustarCubierta(m,d,e,[420.45,213.6],899.9,902.4,'#aaa59a','#a7acac');
