/** Lo que el visor puede recortar sobre la marcha. */
export type Recorte = { dpr: number; sombras: boolean; oclusion: boolean; hierba: boolean; precipitacion: boolean };

/** FPS medios por debajo de los que se recorta. */
const MINIMO = 40;
/** Lo que debe mejorar un recorte para conservarlo. Si los FPS los limita otra cosa, como el modo de bajo consumo, no mejora. */
const MEJORA = 1.08;
/** Segundos que dura cada medición, los de margen al entrar y los que se dejan tras cada cambio. */
const TRAMO = 4,
  ENTRADA = 3,
  REPOSO = 1.5;

/** FPS medios sin los tirones sueltos: los de la carga no deben parecer falta de potencia. */
function fpsHabituales(tramo: number[]) {
  const mediana = [...tramo].sort((a, b) => a - b)[tramo.length >> 1];
  const habituales = tramo.filter((dt) => dt <= mediana * 2.5);
  return habituales.length / habituales.reduce((s, v) => s + v, 0);
}

/** Recortes que se prueban, del que menos se nota al que más. Se omite lo que ya está quitado y las resoluciones que no bajan la actual. */
export function pasosDeRecorte(tactil: boolean, inicial: Recorte, hayPrecipitacion = true): Partial<Recorte>[] {
  const pasos: Partial<Recorte>[] = [
    ...(hayPrecipitacion ? [{ precipitacion: false }] : []),
    { dpr: tactil ? 1.15 : 1.25 },
    { hierba: false },
    { sombras: false },
    ...(tactil ? [{ oclusion: false }, { dpr: 1 }] : [{ dpr: 1 }, { oclusion: false }]),
  ];
  return pasos.filter((p) => (p.dpr === undefined ? inicial[Object.keys(p)[0] as keyof Recorte] : p.dpr < inicial.dpr));
}

/** Resumen legible de lo recortado respecto a `inicial`. */
export function describirRecorte(inicial: Recorte, actual: Recorte): string[] {
  return [
    ...(actual.dpr < inicial.dpr ? [`resolución ${actual.dpr}`] : []),
    ...(actual.precipitacion !== inicial.precipitacion ? ['sin precipitación'] : []),
    ...(actual.hierba !== inicial.hierba ? ['sin hierba'] : []),
    ...(actual.sombras !== inicial.sombras ? ['sin sombras'] : []),
    ...(actual.oclusion !== inicial.oclusion ? ['sin oclusión'] : []),
  ];
}

/**
 * Mide los FPS y, si van justos, prueba los recortes de uno en uno: conserva los que mejoran y deshace
 * los demás. Lo recortado se mantiene el resto de la visita, para que la imagen no cambie sin parar.
 */
export class AjusteCalidad {
  private espera = ENTRADA;
  private t = 0;
  private tramo: number[] = [];
  private avisado = false;
  private prueba: { fps: number; antes: Recorte; paso: Partial<Recorte> } | null = null;
  private actual: Recorte;
  private pasos: Partial<Recorte>[];
  private precipitacionActiva: boolean;
  private precipitacionProbada = false;

  constructor(inicial: Recorte, pasos: Partial<Recorte>[]) {
    this.actual = inicial;
    this.pasos = [...pasos];
    this.precipitacionActiva = pasos.some((p) => p.precipitacion === false);
  }

  /** Prueba la precipitación solo mientras está activa, sin reiniciar los recortes ya aplicados. */
  considerarPrecipitacion(activa: boolean): Recorte | null {
    if (activa === this.precipitacionActiva) return null;
    this.precipitacionActiva = activa;
    if (activa) {
      if (!this.precipitacionProbada && this.actual.precipitacion) this.pasos.unshift({ precipitacion: false });
      return null;
    }
    this.pasos = this.pasos.filter((p) => p.precipitacion === undefined);
    if (this.prueba?.paso.precipitacion !== false) return null;
    // Si dejó de llover durante la prueba, la comparación de FPS ya no sirve.
    this.actual = this.prueba.antes;
    this.prueba = null;
    this.precipitacionProbada = false;
    this.avisado = false;
    this.vaciar();
    this.espera = REPOSO;
    return this.actual;
  }

  /** Anota un fotograma de `dt` segundos. Devuelve el recorte que hay que aplicar, o null si nada cambia. */
  fotograma(dt: number): Recorte | null {
    if (!this.prueba && !this.pasos.length) return null;
    if (dt > 0.5) {
      // la pestaña estaba oculta o hubo un tirón puntual
      this.vaciar();
      this.espera = Math.max(this.espera, REPOSO);
      return null;
    }
    if (this.espera > 0) {
      this.espera -= dt;
      return null;
    }
    this.t += dt;
    this.tramo.push(dt);
    if (this.t < TRAMO) return null;
    const fps = fpsHabituales(this.tramo),
      prueba = this.prueba;
    this.vaciar();
    if (!prueba) {
      // Hacen falta dos tramos seguidos: el primero puede coincidir con una carga o una vista pesada.
      const confirmado = this.avisado && fps < MINIMO;
      this.avisado = fps < MINIMO;
      return confirmado ? this.probar(fps) : null;
    }
    this.prueba = null;
    if (fps >= prueba.fps * MEJORA) return fps < MINIMO ? this.probar(fps) : null;
    // No ha servido: se deshace, y con él se descartan los recortes del mismo tipo.
    this.actual = prueba.antes;
    this.pasos = this.pasos.filter((p) => Object.keys(p)[0] !== Object.keys(prueba.paso)[0]);
    return this.probar(prueba.fps) ?? this.actual;
  }

  private vaciar() {
    this.t = 0;
    this.tramo = [];
  }

  private probar(fps: number): Recorte | null {
    const paso = this.pasos.shift();
    if (!paso) return null;
    if (paso.precipitacion === false) this.precipitacionProbada = true;
    this.prueba = { fps, antes: this.actual, paso };
    this.actual = { ...this.actual, ...paso };
    this.espera = REPOSO;
    return this.actual;
  }
}
