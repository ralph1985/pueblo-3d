import { pares, type Datos } from './datos.ts';
import {
  aplicarInventario,
  seleccionarAplicaciones,
  validarInventario,
  type Ficha,
  type Inventario,
} from './inventario.ts';
import { elementosDe, evaluarPieza, resolverPieza, type PiezasEvaluadas } from './modelos/geometria.ts';
import { despejarTapias, resolverZonas } from './modelos/tapias.ts';
import type { ModeloMunicipal } from './modelos/contrato.ts';
import { modoGeometria } from './modelos/modo.ts';

export type ConfiguracionEscena = {
  id: string;
  nombre: string;
  estado: 'listo' | 'pendiente';
  modeloLidar?: string;
  modeloEdificio?: string;
  inventarioEdificios?: string;
  estadoCampo?: string;
};

export type EscenaPreparada = {
  datos: Datos;
  modelo?: ModeloMunicipal;
  inventario?: Inventario;
  fichas: Map<string, Ficha>;
  aplicados: Map<string, string[]>;
};

export type CargadoresEscena = {
  datos: (nombre: string, archivoLidar?: string) => Promise<Datos>;
  modelo: (id?: string) => Promise<ModeloMunicipal | undefined>;
  inventario: (archivo?: string) => Promise<unknown>;
};

/** Decide las fuentes municipales y prepara una escena degradable para el montaje. */
export async function prepararEscena(
  municipio: ConfiguracionEscena,
  parametros: URLSearchParams,
  cargar: CargadoresEscena,
): Promise<EscenaPreparada> {
  const modo = modoGeometria(parametros);
  const archivoLidar = modo === 'original' ? undefined : municipio.modeloLidar;
  const modulo = modo === 'personalizado' ? municipio.modeloEdificio : undefined;
  const enriquecer = modo === 'personalizado' && parametros.get('enriquecimiento') !== '0';
  const archivo = enriquecer || parametros.get('inspector') === '1' ? municipio.inventarioEdificios : undefined;

  // Mantiene la carga concurrente; los adaptadores opcionales ya resuelven sus propios fallos.
  const [base, modelo, recurso] = await Promise.all([
    cargar.datos(municipio.nombre, archivoLidar),
    cargar.modelo(modulo),
    cargar.inventario(archivo),
  ]);

  // Cada pieza se ejecuta como mucho una vez, sobre la escena base; el montaje reutiliza el resultado.
  const piezas: PiezasEvaluadas = new Map();
  const aceptada = (nombre: string) => {
    if (!modelo) return false;
    if (modelo.edificios && Object.hasOwn(modelo.edificios, nombre)) {
      const dibujar = modelo.edificios[nombre];
      const e = base.edificios.find((e) => e.id === nombre);
      if (!e || pares(e.p).length < 3) return false;
      const pieza = resolverPieza(piezas, nombre, dibujar, e.p, () =>
        evaluarPieza(nombre, (m) => dibujar(m, { ...base }, e)),
      );
      piezas.set(nombre, { dibujar, p: e.p, pieza });
      return !!pieza;
    }
    const elemento =
      typeof modelo.elementos === 'object'
        ? elementosDe(modelo).find((x) => x.clave === `elementos.${nombre}`)
        : undefined;
    if (!elemento) return false;
    const { clave, id, dibujar } = elemento;
    const pieza = resolverPieza(piezas, clave, dibujar, undefined, () =>
      evaluarPieza(id, (m) => dibujar(m, { ...base })),
    );
    piezas.set(clave, { dibujar, pieza });
    return !!pieza;
  };

  let datos = base;
  let inventario: Inventario | undefined;
  let fichas = new Map<string, Ficha>();
  const aplicados = new Map<string, string[]>();
  if (recurso !== undefined) {
    try {
      ({ inventario, fichas } = validarInventario(recurso, base, municipio.id, (id, error) =>
        console.warn(`Ficha ${id} omitida`, error),
      ));
      if (enriquecer && fichas.size) {
        // Las piezas municipales y LiDAR preceden a la geometría del inventario.
        // Una pieza solo reserva su parte si se va a dibujar.
        const reservadas = new Set([
          ...Object.keys(modelo?.edificios ?? {}).filter((id) => fichas.has(id) && aceptada(id)),
          ...(base.partesLidar?.keys() ?? []),
        ]);
        const aplicaciones = seleccionarAplicaciones(base, inventario, fichas, reservadas);
        datos = aplicarInventario(base, inventario, fichas, aplicaciones);
        for (const [id, aplicacion] of aplicaciones) aplicados.set(id, aplicacion.atributos);
      }
    } catch (error) {
      console.warn('Inventario de edificios omitido', error);
    }
  }
  datos = despejarTapias(datos, resolverZonas(modelo?.sinTapias ?? [], base.origen, aceptada));
  if (piezas.size) datos = { ...datos, piezas };
  return { datos, modelo, inventario, fichas, aplicados };
}
