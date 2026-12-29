/** Fotos del modo campo en IndexedDB. Las imágenes van aparte para listar sin cargarlas. */
import type { Ficha } from './lote.ts';
import type { Respuesta } from './respuestas.ts';

let abierta: Promise<IDBDatabase> | null = null;

function base() {
  return (abierta ??= new Promise<IDBDatabase>((bien, mal) => {
    const p = indexedDB.open('pueblo-campo', 2);
    p.onupgradeneeded = (e) => {
      // Lo guardado con la primera versión se queda como está: la segunda solo añade las respuestas.
      if (e.oldVersion < 1) {
        p.result.createObjectStore('fichas', { keyPath: 'id' }).createIndex('municipio', 'municipio');
        p.result.createObjectStore('imagenes');
      }
      p.result.createObjectStore('respuestas', { keyPath: 'id' }).createIndex('municipio', 'municipio');
    };
    p.onblocked = () => mal(new Error('Cierra las otras pestañas de la maqueta y recarga'));
    p.onsuccess = () => {
      // Safari cierra la base al volver de segundo plano: la siguiente operación la abre otra vez.
      p.result.onclose = () => {
        abierta = null;
      };
      p.result.onversionchange = () => {
        p.result.close();
        abierta = null;
      };
      bien(p.result);
    };
    p.onerror = () => mal(p.error);
  }).catch((e) => {
    abierta = null;
    throw e;
  }));
}

/** Ejecuta `f` en una transacción y resuelve cuando está escrita de verdad. */
async function transaccion<R>(modo: IDBTransactionMode, f: (t: IDBTransaction) => IDBRequest<R> | void): Promise<R> {
  const db = await base();
  return new Promise((bien, mal) => {
    const t = db.transaction(['fichas', 'imagenes', 'respuestas'], modo);
    let r: IDBRequest<R> | void;
    t.oncomplete = () => bien(r ? r.result : (undefined as R));
    t.onabort = t.onerror = () => mal(t.error ?? new Error('No se ha podido guardar'));
    try {
      r = f(t);
    } catch (e) {
      t.abort();
      mal(e);
    }
  });
}

/** Ficha e imagen juntas: o se guardan las dos o ninguna. */
export const guardarFoto = (ficha: Ficha, jpeg: ArrayBuffer) =>
  transaccion('readwrite', (t) => {
    t.objectStore('imagenes').put(jpeg, ficha.id);
    t.objectStore('fichas').put(ficha);
  });

export const borrarFotos = (ids: string[]) =>
  transaccion('readwrite', (t) => {
    for (const id of ids) {
      t.objectStore('imagenes').delete(id);
      t.objectStore('fichas').delete(id);
    }
  });

/** Un campo más en la ficha o la respuesta: las anteriores no lo tienen. */
export const marcarCompartidas = (ids: string[], fecha: string, respuestas: string[] = []) =>
  transaccion('readwrite', (t) => {
    for (const [nombre, lista] of [
      ['fichas', ids],
      ['respuestas', respuestas],
    ] as const) {
      const almacen = t.objectStore(nombre);
      for (const id of lista) {
        const p = almacen.get(id);
        p.onsuccess = () => {
          if (p.result) almacen.put({ ...p.result, compartida: fecha });
        };
      }
    }
  });

export const guardarRespuesta = (r: Respuesta) =>
  transaccion('readwrite', (t) => {
    t.objectStore('respuestas').put(r);
  });

export const borrarRespuestas = (ids: string[]) =>
  transaccion('readwrite', (t) => {
    for (const id of ids) t.objectStore('respuestas').delete(id);
  });

export const listarRespuestas = async (municipio: string) =>
  (
    await transaccion<Respuesta[]>('readonly', (t) => t.objectStore('respuestas').index('municipio').getAll(municipio))
  ).sort((a, b) => a.id.localeCompare(b.id));

export const listarFotos = async (municipio: string) =>
  (await transaccion<Ficha[]>('readonly', (t) => t.objectStore('fichas').index('municipio').getAll(municipio))).sort(
    (a, b) => a.id.localeCompare(b.id),
  );

export async function leerImagen(id: string): Promise<Uint8Array<ArrayBuffer>> {
  const b = await transaccion<ArrayBuffer | undefined>('readonly', (t) => t.objectStore('imagenes').get(id));
  if (!b) throw new Error(`Falta la imagen de la foto ${id}`);
  return new Uint8Array(b);
}
