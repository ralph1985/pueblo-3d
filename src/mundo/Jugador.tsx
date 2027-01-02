import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3, type DirectionalLight, type PerspectiveCamera } from 'three';
import { dentro, type Datos } from '../datos';
import { ANDAR as ANDAR_JOY, ayudaPulgar } from '../ui/joystick';
import { aplicarGiro, entrada, EYE_HEIGHT as OJOS, getUi, setUi } from '../entrada';
import { MEDIR, TACTIL, URL_ } from '../parametros';
import { camaraPortada } from './portada';
import { sombrasDe, vigilarSombras } from './sombras';
import type { Paredes } from './colision';
import { situar, type Lectura } from '../gps/posicion';
import { crearVuelo, type Vuelo } from '../dron/vuelo';
import { createDriving, type Driving } from '../rc-car/driving';

const { casilla, refresco } = sombrasDe(TACTIL);
const RADIO = 0.35,
  ANDAR = 4.5,
  CORRER = 8.5,
  RAPIDO = 18,
  VUELO = 85;

function inicio(d: Datos) {
  if (d.inicio) {
    const { x, z, rumbo } = d.inicio;
    return { x, z, yaw: (-rumbo * Math.PI) / 180 };
  }
  let mejor = { x: 0, z: 0, yaw: 0, dist: Infinity };
  for (const c of d.calles) {
    if (c.tipo === 'footway' || c.tipo === 'track' || c.tipo === 'path') continue;
    for (let k = 0; k + 3 < c.p.length; k += 3) {
      const x = c.p[k],
        z = c.p[k + 2],
        dist = Math.hypot(x, z);
      if (dist < mejor.dist) mejor = { x, z, yaw: Math.atan2(-(c.p[k + 3] - x), -(c.p[k + 5] - z)), dist };
    }
  }
  return mejor;
}

const EDIFICIO_DE: Record<string, string> = {
  'amenity=place_of_worship': 'iglesia',
  'amenity=townhall': 'ayuntamiento',
  'amenity=school': 'escuelas',
  'tourism=museum': 'museo',
};
function distEdificio(d: Datos, especial: string, x: number, z: number) {
  let m = Infinity;
  for (const e of d.edificios) {
    if (e.especial !== especial) continue;
    const p = e.p;
    for (let k = 0; k < p.length; k += 2) {
      const ax = p[k],
        az = p[k + 1],
        bx = p[(k + 2) % p.length],
        bz = p[(k + 3) % p.length];
      const ux = bx - ax,
        uz = bz - az,
        l2 = ux * ux + uz * uz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / l2));
      m = Math.min(m, Math.hypot(x - ax - ux * t, z - az - uz * t));
    }
  }
  return m;
}

function lugar(d: Datos, x: number, z: number): string {
  const poi = (radio: number) => {
    let n = '',
      dmin = radio;
    for (const p of d.pois) {
      if (p.tipo === 'place=village' || p.tipo === 'place=square') continue;
      const esp = p.tipo && EDIFICIO_DE[p.tipo];
      const r = esp ? distEdificio(d, esp, x, z) : Math.hypot(p.x - x, p.z - z);
      if (r < dmin) {
        dmin = r;
        n = p.nombre;
      }
    }
    return n;
  };
  let mejor = poi(12);
  if (mejor) return mejor;
  for (const z0 of d.zonas) if (z0.nombre && z0.tipo === 'plaza' && dentro(x, z, z0.p)) return z0.nombre;
  mejor = poi(28);
  if (mejor) return mejor;
  let dcalle = Infinity;
  for (const c of d.calles) {
    if (!c.nombre) continue;
    for (let k = 0; k + 3 < c.p.length; k += 3) {
      const ax = c.p[k],
        az = c.p[k + 2],
        bx = c.p[k + 3],
        bz = c.p[k + 5];
      const ux = bx - ax,
        uz = bz - az,
        l2 = ux * ux + uz * uz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / l2));
      const r = Math.hypot(x - ax - ux * t, z - az - uz * t);
      if (r < c.ancho / 2 + 2.5 && r < dcalle) {
        dcalle = r;
        mejor = c.nombre;
      }
    }
  }
  return mejor;
}

export function Jugador({
  datos,
  suelo,
  paredes,
  libre,
  sol,
  haciaLuz,
  obstaculos,
  rodadura,
}: {
  datos: Datos;
  suelo: (x: number, z: number) => number;
  paredes: Paredes;
  libre: (x: number, z: number) => [number, number];
  sol: React.RefObject<DirectionalLight | null>;
  haciaLuz: Vector3;
  obstaculos: () => (centro: Vector3, radio: number) => Vector3 | null;
  /** Calles y aceras como se dibujan, para las ruedas del coche radiocontrol. */
  rodadura: ArrayLike<number>[];
}) {
  const { camera, scene } = useThree();
  const coche = useRef<Driving | null>(null);
  const pos = useRef({ x: 0, z: 0, y: 0, vuelo: 0, v: 0 });
  const aterrizar = useRef(false);
  const reloj = useRef(0);
  const portada = useRef<ReturnType<typeof camaraPortada> | null>(null);
  const ayuda = useRef(ayudaPulgar());
  const cambianSombras = useRef(vigilarSombras(refresco));
  const vuelo = useRef<Vuelo | null>(null);
  const gps = useRef<{ lectura: Lectura | null; destino: [number, number] | null }>({ lectura: null, destino: null });
  const limites = useMemo(() => {
    const c = datos.casco;
    return {
      x0: c.x0 - 150,
      x1: c.x0 + (c.nx - 1) * c.paso + 150,
      z0: c.z0 - 150,
      z1: c.z0 + (c.nz - 1) * c.paso + 150,
    };
  }, [datos]);

  useEffect(() => {
    const p = URL_.get('pos')?.split(',').map(Number);
    const ini = inicio(datos);
    const [x, z] = libre(p?.[0] ?? ini.x, p?.[1] ?? ini.z);
    pos.current = { x, z, y: suelo(x, z) + OJOS + (p?.[2] ?? 0), vuelo: p?.[2] ?? 0, v: p?.[2] ?? 0 };
    entrada.yaw = URL_.has('yaw') ? (Number(URL_.get('yaw')) * Math.PI) / 180 : p ? 0 : ini.yaw;
    entrada.pitch = URL_.has('pitch') ? (Number(URL_.get('pitch')) * Math.PI) / 180 : p ? 0 : 0;
    camera.rotation.order = 'YXZ';
    // Los enlaces a un punto concreto y las mediciones van directos a la calle.
    portada.current =
      getUi().dentro || p || MEDIR
        ? null
        : camaraPortada(new Vector3(x, suelo(x, z), z), matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (URL_.has('go')) Object.assign(window, { __jugador: pos.current });
  }, [datos, suelo, libre, camera]);

  useEffect(
    () => () => {
      vuelo.current?.salir();
      vuelo.current = null;
      coche.current?.exit();
      coche.current = null;
    },
    [camera],
  );

  useFrame((_, dtReal) => {
    const dt = Math.min(dtReal, 0.05);
    const p = pos.current,
      t = entrada.teclas;
    aplicarGiro(dt);
    // El dron y la brújula mandan sobre la cámara: la bajada se da por hecha.
    if (getUi().dron || getUi().coche || entrada.orientacion) portada.current = null;
    if (coche.current && !getUi().coche) {
      // Al dejarlo se sigue a pie donde ha quedado, fuera de cualquier casa.
      const { x, z } = coche.current.car;
      coche.current.exit();
      coche.current = null;
      [p.x, p.z] = libre(x, z);
      p.v = 0;
      p.y = camera.position.y;
    }
    if (getUi().coche) {
      gps.current = { lectura: null, destino: null };
      if (vuelo.current) {
        vuelo.current.salir();
        vuelo.current = null;
      }
      aterrizar.current = false;
      coche.current ??= createDriving(
        camera as PerspectiveCamera,
        scene,
        {
          streets: datos.calles,
          ground: suelo,
          drivable: rodadura,
          move: paredes.mover.bind(paredes),
          free: libre,
          obstruct: obstaculos(),
          limits: limites,
          // Los límites dan 150 m de margen alrededor del casco.
          town: { x0: datos.casco.x0, x1: limites.x1 - 150, z0: datos.casco.z0, z1: limites.z1 - 150 },
        },
        p,
      );
      coche.current.frame(dt);
      const c = coche.current.car;
      p.x = c.x;
      p.y = c.y;
      p.z = c.z;
      p.v = 0;
      entrada.x = p.x;
      entrada.z = p.z;
      entrada.altura = 0;
    } else if (getUi().dron) {
      gps.current = { lectura: null, destino: null };
      vuelo.current ??= crearVuelo(camera as PerspectiveCamera, {
        suelo,
        expulsar: obstaculos(),
        limites,
        escena: scene,
      });
      vuelo.current.frame(dt);
      const d = vuelo.current.d.pos;
      p.x = d.x;
      p.y = d.y;
      p.z = d.z;
      p.v = d.y - suelo(d.x, d.z) - OJOS;
      entrada.x = p.x;
      entrada.z = p.z;
      entrada.altura = p.v;
    } else {
      if (vuelo.current) {
        // Al salir se baja desde la altura a la que estaba el dron.
        vuelo.current.salir();
        vuelo.current = null;
        aterrizar.current = true;
      }
      const lectura = entrada.lecturaGps,
        g = gps.current;
      if (lectura !== g.lectura) {
        g.lectura = lectura;
        if (!lectura) g.destino = null;
        else {
          const s = situar(lectura, datos.origen, limites);
          // Con señal débil se conserva el último destino bueno.
          if (s.estado === 'activo') {
            const primero = !g.destino;
            g.destino = libre(s.x, s.z);
            // Los saltos grandes no se recorren: se va directamente.
            if (primero || Math.hypot(g.destino[0] - p.x, g.destino[1] - p.z) > 40) [p.x, p.z] = g.destino;
          } else if (s.estado === 'fuera') g.destino = null;
          setUi({ gps: s, guiado: !!g.destino });
        }
      }
      if (g.destino) {
        // Con GPS la posición la manda el dispositivo; la mirada sigue siendo libre.
        const [dx, dz] = entrada.corregir?.(g.destino, dt) ?? g.destino;
        const k = Math.min(1, dt * 1.5);
        p.x += (dx - p.x) * k;
        p.z += (dz - p.z) * k;
      } else if (getUi().dentro) {
        let fwd = (t.has('KeyW') || t.has('ArrowUp') ? 1 : 0) - (t.has('KeyS') || t.has('ArrowDown') ? 1 : 0);
        let lado = (t.has('KeyD') || t.has('ArrowRight') ? 1 : 0) - (t.has('KeyA') || t.has('ArrowLeft') ? 1 : 0);
        const joy = Math.hypot(entrada.joyX, entrada.joyY),
          k = joy > 0 ? Math.min(1, joy / ANDAR_JOY) / joy : 0;
        const pulgar = entrada.orientacion || entrada.mirando ? 0 : ayuda.current(dt, joy, entrada.sabeMirar);
        entrada.yaw -= pulgar * entrada.joyX * Math.abs(entrada.joyX) * 1.7 * dt;
        fwd -= entrada.joyY * k;
        lado += entrada.joyX * k * (1 - 0.45 * pulgar);
        const n = Math.hypot(fwd, lado);
        if (n > 1) {
          fwd /= n;
          lado /= n;
        }
        const prisa = t.has('ShiftLeft') || t.has('ShiftRight') || joy > ANDAR_JOY + 0.1;
        const v = (entrada.rapido ? RAPIDO * (prisa ? 1.6 : 1) : prisa ? CORRER : ANDAR) * (entrada.aereo ? 5 : 1);
        if (n > 0.01) {
          const s = Math.sin(entrada.yaw),
            c = Math.cos(entrada.yaw);
          const dx = (-s * fwd + c * lado) * v * dt,
            dz = (-c * fwd - s * lado) * v * dt;
          const xAnterior = p.x,
            zAnterior = p.z;
          if (entrada.aereo) {
            p.x += dx;
            p.z += dz;
          } else {
            const k = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.2));
            for (let i = 0; i < k; i++) [p.x, p.z] = paredes.mover(p.x, p.z, dx / k, dz / k, RADIO);
          }
          p.x = Math.max(limites.x0, Math.min(limites.x1, p.x));
          p.z = Math.max(limites.z0, Math.min(limites.z1, p.z));
          if (entrada.medirPaseo && !entrada.aereo && !getUi().gps && !document.hidden) {
            entrada.metrosEstadisticas += Math.hypot(p.x - xAnterior, p.z - zAnterior);
          }
        }
      }
      const vueloObj = entrada.aereo ? VUELO : URL_.has('pos') ? p.vuelo : 0;
      if (!entrada.aereo && aterrizar.current) {
        [p.x, p.z] = libre(p.x, p.z);
        aterrizar.current = false;
      }
      if (entrada.aereo) aterrizar.current = true;
      p.v += (vueloObj - p.v) * Math.min(1, dt * 2.5);
      entrada.x = p.x;
      entrada.z = p.z;
      entrada.altura = p.v;
      const objetivo = suelo(p.x, p.z) + OJOS + p.v;
      p.y += (objetivo - p.y) * Math.min(1, dt * (p.v > 2 ? 30 : 12));
      camera.position.set(p.x, p.y, p.z);
      if (entrada.orientacion) {
        // Suavizado contra el temblor del sensor.
        camera.quaternion.slerp(entrada.orientacion, Math.min(1, dt * 12));
        entrada.yaw = camera.rotation.y;
        entrada.pitch = camera.rotation.x;
      } else camera.rotation.set(entrada.pitch, entrada.yaw, 0);
      if (portada.current && !portada.current(camera, dt, getUi().dentro)) portada.current = null;
    }

    const l = sol.current;
    if (l) {
      const gx = Math.round(p.x / casilla) * casilla,
        gz = Math.round(p.z / casilla) * casilla,
        gy = Math.round(p.y);
      l.position.set(gx, gy, gz).addScaledVector(haciaLuz, 220);
      l.target.position.set(gx, gy, gz);
      l.target.updateMatrixWorld();
      if (cambianSombras.current(gx, gy, gz, haciaLuz, performance.now() / 1000)) l.shadow.needsUpdate = true;
    }

    reloj.current += dt;
    if (reloj.current > 0.4) {
      reloj.current = 0;
      setUi({ lugar: lugar(datos, p.x, p.z) });
    }
  });
  return null;
}
