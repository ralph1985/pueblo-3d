/** Corrección a mano de la posición del GPS en el modo campo, sin React ni Three. */
export type Punto = [number, number];

/** La corrección nunca pasa de aquí, en metros, por mala que sea la lectura. */
export const TOPE = 15;
/** Metros por segundo con la palanca a fondo: despacio, es un ajuste. */
export const VELOCIDAD = 1.5;

/** Hasta dónde se puede corregir: lo que el GPS dice que puede estar equivocado, con tope. */
export const limite = (precision: number) => Math.min(TOPE, Math.max(0, precision));

export function recortar([x, z]: Punto, max: number): Punto {
  const l = Math.hypot(x, z);
  return l > max ? [(x * max) / l, (z * max) / l] : [x, z];
}

/** Lo que avanza la palanca en un fotograma, relativo a la vista: arriba (y negativa) es adelante. */
export function paso(ejeX: number, ejeY: number, yaw: number, dt: number): Punto {
  const l = Math.hypot(ejeX, ejeY),
    k = (VELOCIDAD * dt) / Math.max(1, l);
  const s = Math.sin(yaw),
    c = Math.cos(yaw),
    frente = -ejeY * k,
    lado = ejeX * k;
  return [-s * frente + c * lado, -c * frente - s * lado];
}

type Escena = {
  /** Desplaza sin atravesar paredes. */
  mover: (x: number, z: number, dx: number, dz: number) => Punto;
  /** El punto libre más cercano, fuera de los edificios. */
  libre: (x: number, z: number) => Punto;
};

export type Mando = { tocando: boolean; ejeX: number; ejeY: number; yaw: number; dt: number; precision: number };

/**
 * Suma a cada lectura del GPS un desplazamiento que se conserva al andar. Mientras se toca la palanca, la
 * lectura queda congelada para que no se mueva el suelo bajo el dedo.
 */
export function crearCorrector({ mover, libre }: Escena) {
  let desvio: Punto = [0, 0],
    congelada: Punto | null = null;
  let entrada = '',
    salida: Punto = [0, 0];
  const colocar = (base: Punto): Punto => {
    if (!desvio[0] && !desvio[1]) return base;
    const x = base[0] + desvio[0],
      z = base[1] + desvio[1],
      clave = `${x},${z}`;
    if (clave !== entrada) {
      entrada = clave;
      salida = libre(x, z);
    }
    return salida;
  };
  return {
    desvio: () => desvio,
    centrar() {
      desvio = [0, 0];
      congelada = null;
    },
    corregir(gps: Punto, m: Mando): Punto {
      congelada = m.tocando ? (congelada ?? [gps[0], gps[1]]) : null;
      const base = congelada ?? gps;
      if (m.tocando && (m.ejeX || m.ejeY)) {
        const desde = colocar(base),
          [dx, dz] = paso(m.ejeX, m.ejeY, m.yaw, m.dt);
        const [x, z] = mover(desde[0], desde[1], dx, dz);
        // Si la precisión ha mejorado y ya se pasaba, no se recoge de golpe: solo deja de crecer.
        desvio = recortar([x - base[0], z - base[1]], Math.max(limite(m.precision), Math.hypot(...desvio)));
      }
      return colocar(base);
    },
  };
}

/** Rumbo en grados desde el norte y en sentido horario, a partir del giro de la cámara en radianes. */
export const rumbo = (yaw: number) => (((Math.round((-yaw * 1800) / Math.PI) / 10) % 360) + 360) % 360;
