import type { Datos, Edificio } from './datos';
import type { OrigenEscena } from './geografia';
import { conPlazoOpcional } from './recursos-opcionales.ts';

export type RasgosEdificio = {
  alero?: number;
  cubierta?: string;
  fachada?: string;
  cuatroAguas?: boolean;
  mamposteria?: boolean;
};

type Atributo = {
  valor: string | number | null;
  principal: string;
  estado: string;
  confianza: string;
  detalle: string;
  fecha: string | null;
  fuentes: string[];
  fotos?: string[];
};

export type Ficha = {
  referencia: string;
  huella: { p: number[]; huecos: number[][] };
  atributos: Record<string, Atributo>;
  original: Record<string, number | string | null>;
  fotos: string[];
  pendientes: string[];
  bloqueada?: string;
  validacion: string;
  historial: {
    lote: string;
    fecha: string | null;
    cambios: Record<
      string,
      {
        antes: Atributo['valor'];
        después: Atributo['valor'];
        principal: string;
        fuentes: string[];
        confianza: string;
      }
    >;
  }[];
};

export type Inventario = {
  version: 1;
  municipio: string;
  origen: OrigenEscena;
  partes: Record<string, Ficha>;
  fuentes: Record<
    string,
    { nombre: string; tipo: TipoFuente; url?: string; licencia?: string; fecha?: string | null; fechaTipo?: string }
  >;
  lotes: Record<string, { fotos: string[] }>;
  protegidas: string[];
};

type EscenaInventario = Pick<Datos, 'origen' | 'edificios'>;

export const ESTADOS = {
  original: { etiqueta: 'Original', color: '#b7abab' },
  lidar: { etiqueta: 'LiDAR', color: '#75a9c7' },
  ortofoto: { etiqueta: 'Ortofoto', color: '#bc9bd7' },
  foto: { etiqueta: 'Fotografía', color: '#dca459' },
  documentado: { etiqueta: 'Otras fuentes', color: '#b5b58c' },
  revisado: { etiqueta: 'Validado', color: '#77af93' },
} as const;
export type Estado = keyof typeof ESTADOS;
export const etiquetas: Record<string, string> = {
  altura: 'Cota de alero',
  plantas: 'Plantas',
  colorCubierta: 'Color de cubierta',
  formaCubierta: 'Forma de cubierta',
  pendienteCubierta: 'Pendiente',
  colorFachada: 'Color de fachada',
  materialFachada: 'Material de fachada',
  puertas: 'Puertas',
  ventanas: 'Ventanas',
  patio: 'Patio',
  cerramientos: 'Cerramientos',
};
const esObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const textos = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
const valor = (v: unknown) => v === null || typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v));
const fecha = (v: unknown) => v === null || (typeof v === 'string' && /^\d{4}(-\d{2}){0,2}$/.test(v));
const confianza = (v: unknown) => v === 'baja' || v === 'media' || v === 'alta';
const referencia = /^[A-Z0-9]{14}$/i;
const parte = /^([A-Z0-9]{14})(?:_part\d+)?$/i;
const foto = /^[a-f0-9]{16}$/;
const anillo = (v: unknown) => Array.isArray(v) && v.length >= 6 && v.length % 2 === 0 && v.every(Number.isFinite);
const TIPOS = ['cartografia', 'lidar', 'ortofoto', 'fotografia', 'modelo', 'otro'] as const;
type TipoFuente = (typeof TIPOS)[number];
const color = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : undefined);
export const MAX_BYTES_INVENTARIO = 2 * 1024 * 1024;

export function nombreInventario(v: unknown): v is string {
  return typeof v === 'string' && /^[a-z0-9-]+\.json$/.test(v);
}

function validarCabecera(v: unknown, escena: EscenaInventario, municipio: string) {
  if (
    !esObj(v) ||
    v.version !== 1 ||
    v.municipio !== municipio ||
    !esObj(v.partes) ||
    !esObj(v.fuentes) ||
    !esObj(v.lotes) ||
    !textos(v.protegidas) ||
    v.protegidas.some((ref) => !referencia.test(ref))
  ) {
    throw new Error('Formato o municipio del inventario incompatible');
  }
  const o = v.origen;
  if (!esObj(o) || (['lat', 'lon', 'alt', 'nombre'] as const).some((k) => o[k] !== escena.origen[k])) {
    throw new Error('El origen del inventario ha cambiado');
  }
  for (const [id, f] of Object.entries(v.fuentes)) {
    if (
      !esObj(f) ||
      typeof f.nombre !== 'string' ||
      !f.nombre.trim() ||
      !TIPOS.includes(f.tipo as TipoFuente) ||
      (f.url !== undefined &&
        (typeof f.url !== 'string' || !URL.canParse(f.url) || new URL(f.url).protocol !== 'https:')) ||
      (f.fecha !== undefined && !fecha(f.fecha)) ||
      (f.licencia !== undefined && (typeof f.licencia !== 'string' || !f.licencia.trim()))
    ) {
      throw new Error(`Fuente inválida en el inventario: ${id}`);
    }
  }
  const fotos = new Set<string>();
  for (const [id, lote] of Object.entries(v.lotes)) {
    if (
      !esObj(lote) ||
      !fecha(lote.fecha) ||
      !textos(lote.fotos) ||
      lote.fotos.some((f) => !foto.test(f) || fotos.has(f)) ||
      (lote.ajustadas !== undefined &&
        (!textos(lote.ajustadas) || lote.ajustadas.some((f) => !(lote.fotos as string[]).includes(f))))
    ) {
      throw new Error(`Lote inválido en el inventario: ${id}`);
    }
    for (const id of lote.fotos) fotos.add(id);
  }
  return { inventario: v as unknown as Inventario, fotos };
}

function validarFicha(id: string, f: unknown, i: Inventario, fotos: Set<string>, e?: Edificio): Ficha {
  const fallar = (causa: string): never => {
    throw new Error(`Parte ${id}: ${causa}`);
  };
  if (
    !esObj(f) ||
    !parte.test(id) ||
    id.match(parte)?.[1] !== f.referencia ||
    typeof f.referencia !== 'string' ||
    !esObj(f.huella) ||
    !anillo(f.huella.p) ||
    !Array.isArray(f.huella.huecos) ||
    !f.huella.huecos.every(anillo) ||
    !esObj(f.original) ||
    !Object.values(f.original).every(valor) ||
    !esObj(f.atributos) ||
    !textos(f.pendientes) ||
    (f.validacion !== 'pendiente' && f.validacion !== 'validado') ||
    !textos(f.fotos) ||
    f.fotos.some((k) => !fotos.has(k)) ||
    !Array.isArray(f.historial) ||
    (f.bloqueada !== undefined && (typeof f.bloqueada !== 'string' || !f.bloqueada.trim()))
  ) {
    return fallar('ficha inválida');
  }
  const ficha = f as unknown as Ficha;
  const fuentes = (refs: unknown, principal: unknown) =>
    textos(refs) &&
    typeof principal === 'string' &&
    refs.includes(principal) &&
    refs.every((k) => Object.hasOwn(i.fuentes, k));
  for (const [clave, a] of Object.entries(f.atributos)) {
    if (
      !esObj(a) ||
      !valor(a.valor) ||
      !confianza(a.confianza) ||
      !fecha(a.fecha) ||
      typeof a.detalle !== 'string' ||
      !fuentes(a.fuentes, a.principal) ||
      !['estimado', 'verificado', 'desconocido'].includes(String(a.estado)) ||
      (a.estado === 'desconocido' ? a.valor !== null : a.valor === null) ||
      (a.fotos !== undefined && (!textos(a.fotos) || a.fotos.some((k) => !ficha.fotos.includes(k)))) ||
      (i.fuentes[String(a.principal)].tipo === 'fotografia' && (!textos(a.fotos) || !a.fotos.length))
    ) {
      return fallar(`observación inválida para ${clave}`);
    }
    if (a.estado === 'desconocido') continue;
    if (
      (clave === 'altura' && typeof a.valor !== 'number') ||
      (['colorCubierta', 'colorFachada'].includes(clave) && !color(a.valor)) ||
      (clave === 'plantas' && (!Number.isSafeInteger(a.valor) || Number(a.valor) < 0))
    ) {
      return fallar(`valor inválido para ${clave}`);
    }
  }
  for (const evento of f.historial) {
    if (
      !esObj(evento) ||
      typeof evento.lote !== 'string' ||
      !Object.hasOwn(i.lotes, evento.lote) ||
      !fecha(evento.fecha) ||
      !esObj(evento.cambios) ||
      Object.values(evento.cambios).some(
        (c) =>
          !esObj(c) ||
          !valor(c.antes) ||
          !valor(c.después) ||
          !confianza(c.confianza) ||
          !fuentes(c.fuentes, c.principal),
      )
    ) {
      return fallar('historial inválido');
    }
  }
  if (
    !ficha.bloqueada &&
    (!e ||
      JSON.stringify(ficha.huella.p) !== JSON.stringify(e.p) ||
      JSON.stringify(ficha.huella.huecos) !== JSON.stringify(e.huecos ?? []) ||
      ficha.original.h1 !== e.h1 ||
      ficha.original.plantas !== e.plantas ||
      ficha.original.colorCubierta !== e.color ||
      (ficha.original.colorFachada ?? null) !== (e.fachada?.c ?? null))
  ) {
    return fallar('cambió la referencia, huella o atributos de partida');
  }
  return ficha;
}

export function validarInventario(
  v: unknown,
  escena: EscenaInventario,
  municipio: string,
  omitirParte?: (id: string, error: unknown) => void,
) {
  const { inventario, fotos } = validarCabecera(v, escena, municipio);
  const edificios = new Map(escena.edificios.map((e) => [e.id, e]));
  const fichas = new Map<string, Ficha>();
  for (const [id, ficha] of Object.entries(inventario.partes)) {
    try {
      const f = validarFicha(id, ficha, inventario, fotos, edificios.get(id));
      if (!f.bloqueada) fichas.set(id, f);
    } catch (error) {
      if (!omitirParte) throw error;
      omitirParte(id, error);
    }
  }
  return { inventario, fichas };
}

export async function cargarInventario(archivo?: string) {
  if (!archivo) return;
  try {
    if (!nombreInventario(archivo)) throw new Error('Nombre de archivo inválido');
    return await conPlazoOpcional(async (signal) => {
      const r = await fetch(`${import.meta.env.BASE_URL}data/${archivo}`, { signal });
      if (!r.ok || Number(r.headers.get('Content-Length')) > MAX_BYTES_INVENTARIO)
        throw new Error('Inventario no disponible');
      const buf = await r.arrayBuffer();
      if (buf.byteLength > MAX_BYTES_INVENTARIO) throw new Error('Inventario demasiado grande');
      return JSON.parse(new TextDecoder().decode(buf)) as unknown;
    });
  } catch (error) {
    console.warn('Inventario de edificios omitido', error);
  }
}

export function estado(f: Ficha | undefined, lidar: boolean, i?: Inventario): Estado {
  if (f?.validacion === 'validado') return 'revisado';
  const tipos = new Set(
    Object.values(f?.atributos ?? {})
      .filter((a) => a.estado !== 'desconocido')
      .map((a) => i?.fuentes[a.principal]?.tipo),
  );
  if (tipos.has('fotografia')) return 'foto';
  if (tipos.has('lidar') || lidar) return 'lidar';
  if (tipos.has('ortofoto')) return 'ortofoto';
  if (tipos.size) return 'documentado';
  return 'original';
}

type Aplicacion = { rasgos: RasgosEdificio; atributos: string[] };

export function seleccionarAplicaciones(
  escena: EscenaInventario,
  inventario: Inventario,
  fichas: ReadonlyMap<string, Ficha>,
  reservadas: ReadonlySet<string>,
) {
  const protegidas = new Set(inventario.protegidas);
  const aplicaciones = new Map<string, Aplicacion>();
  for (const e of escena.edificios) {
    const f = fichas.get(e.id);
    // Las mallas especiales tienen prioridad sobre la geometría procedural.
    if (!f || reservadas.has(e.id) || protegidas.has(f.referencia) || e.fachada || e.especial || e.estado) continue;
    const util = (k: string) => {
      const a = f.atributos[k];
      return a && a.estado !== 'desconocido' && (a.estado === 'verificado' || a.confianza !== 'baja')
        ? a.valor
        : undefined;
    };
    const alt = util('altura');
    const alero = typeof alt === 'number' ? alt - escena.origen.alt : undefined;
    const rasgos: RasgosEdificio = {
      alero: alero !== undefined && alero - e.h1 >= 0.9 && alero - e.h1 <= 18 ? alero : undefined,
      cubierta: color(util('colorCubierta')),
      fachada: color(util('colorFachada')),
      cuatroAguas: util('formaCubierta') === 'cuatro aguas',
      mamposteria: util('materialFachada') === 'mampostería',
    };
    const correspondencias = [
      ['altura', rasgos.alero !== undefined],
      ['colorCubierta', rasgos.cubierta],
      ['colorFachada', rasgos.fachada],
      ['formaCubierta', rasgos.cuatroAguas],
      ['materialFachada', rasgos.mamposteria],
    ] as const;
    const atributos = correspondencias.filter(([, aplica]) => aplica).map(([clave]) => clave);
    if (atributos.length) aplicaciones.set(e.id, { rasgos, atributos });
  }
  return aplicaciones;
}

export function aplicarInventario(
  d: Datos,
  i: Inventario,
  fichas: ReadonlyMap<string, Ficha>,
  aplicaciones: ReadonlyMap<string, Aplicacion>,
): Datos {
  const creditos = new Map(d.attribution.fuentes.map((f) => [f.nombre + f.url, f]));
  const edificios = d.edificios.map((e): Edificio => {
    const aplicacion = aplicaciones.get(e.id),
      f = fichas.get(e.id);
    if (!aplicacion || !f) return e;
    for (const clave of aplicacion.atributos) {
      for (const id of f.atributos[clave].fuentes) {
        const { nombre, licencia, url } = i.fuentes[id];
        if (url && licencia) creditos.set(nombre + url, { nombre, licencia, url });
      }
    }
    return { ...e, rasgos: aplicacion.rasgos };
  });
  return { ...d, edificios, attribution: { ...d.attribution, fuentes: [...creditos.values()] } };
}
