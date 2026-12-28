import { useSyncExternalStore } from 'react';

/** Estado compartido fuera de React: se lee en el bucle 3D y los componentes se suscriben a lo que usan. */
export function crearAlmacen<T extends object>(inicial: T) {
  let actual = inicial;
  const oyentes = new Set<() => void>();
  const suscribir = (f: () => void) => { oyentes.add(f); return () => { oyentes.delete(f); }; };
  return {
    leer: () => actual,
    /** Cambia solo lo indicado. Si queda igual, no avisa. */
    poner(p: Partial<T>) {
      if ((Object.keys(p) as (keyof T)[]).every((k) => p[k] === actual[k])) return;
      actual = { ...actual, ...p };
      oyentes.forEach((f) => f());
    },
    usar: <R>(elegir: (e: T) => R): R => useSyncExternalStore(suscribir, () => elegir(actual)),
  };
}
