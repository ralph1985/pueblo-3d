const PLAZO_OPCIONAL_MS = 5_000;

export async function conPlazoOpcional<T>(
  cargar: (signal: AbortSignal) => Promise<T>,
  ms = PLAZO_OPCIONAL_MS,
): Promise<T> {
  const controlador = new AbortController();
  const error = new Error(`Tiempo de espera agotado (${ms} ms)`);
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const plazo = new Promise<never>((_, rechazar) => {
    temporizador = setTimeout(() => {
      rechazar(error);
      controlador.abort(error);
    }, ms);
  });
  try {
    return await Promise.race([cargar(controlador.signal), plazo]);
  } finally {
    clearTimeout(temporizador);
  }
}
