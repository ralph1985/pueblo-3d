/** Fotos del modo campo en IndexedDB. Las imágenes van aparte para listar sin cargarlas. */
import type { Ficha } from './lote.ts';

let abierta: Promise<IDBDatabase> | null = null;

function base() {
  return abierta ??= new Promise<IDBDatabase>((bien, mal) => {
    const p = indexedDB.open('pueblo-campo', 1);
    p.onupgradeneeded = () => {
      p.result.createObjectStore('fichas', { keyPath: 'id' }).createIndex('municipio', 'municipio');
      p.result.createObjectStore('imagenes');
    };
    p.onsuccess = () => {
      // Safari cierra la base al volver de segundo plano: la siguiente operación la abre otra vez.
      p.result.onclose = () => { abierta = null; };
      bien(p.result);
    };
    p.onerror = () => mal(p.error);
  }).catch((e) => { abierta = null; throw e; });
}

/** Ejecuta `f` en una transacción y resuelve cuando está escrita de verdad. */
async function transaccion<R>(modo: IDBTransactionMode, f: (t: IDBTransaction) => IDBRequest<R> | void): Promise<R> {
  const db = await base();
  return new Promise((bien, mal) => {
    const t = db.transaction(['fichas', 'imagenes'], modo);
    let r: IDBRequest<R> | void;
    t.oncomplete = () => bien(r ? r.result : undefined as R);
    t.onabort = t.onerror = () => mal(t.error ?? new Error('No se ha podido guardar'));
    try { r = f(t); } catch (e) { t.abort(); mal(e); }
  });
}

/** Ficha e imagen juntas: o se guardan las dos o ninguna. */
export const guardarFoto = (ficha: Ficha, jpeg: ArrayBuffer) => transaccion('readwrite', (t) => {
  t.objectStore('imagenes').put(jpeg, ficha.id);
  t.objectStore('fichas').put(ficha);
});

export const borrarFoto = (id: string) => transaccion('readwrite', (t) => {
  t.objectStore('imagenes').delete(id);
  t.objectStore('fichas').delete(id);
});

export const listarFotos = async (municipio: string) =>
  (await transaccion<Ficha[]>('readonly', (t) => t.objectStore('fichas').index('municipio').getAll(municipio)))
    .sort((a, b) => a.id.localeCompare(b.id));

export async function leerImagen(id: string): Promise<Uint8Array<ArrayBuffer>> {
  const b = await transaccion<ArrayBuffer | undefined>('readonly', (t) => t.objectStore('imagenes').get(id));
  if (!b) throw new Error(`Falta la imagen de la foto ${id}`);
  return new Uint8Array(b);
}
