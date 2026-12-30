const WAIT = 700;

/**
 * El clic de un toque llega después de soltar el dedo y va a lo que haya debajo en ese momento. Si el toque acaba de
 * sacar un botón ahí, lo pulsaría: con esto, ese clic se descarta. Un toque nuevo o el teclado no se ven afectados.
 */
export function discardTapClick() {
  const discard = (e: MouseEvent) => {
    if (e.detail === 0) return; // teclado o lector de pantalla
    e.stopPropagation();
    e.preventDefault();
    stop();
  };
  const stop = () => {
    clearTimeout(timer);
    removeEventListener('click', discard, true);
    removeEventListener('pointerdown', stop, true);
  };
  const timer = setTimeout(stop, WAIT);
  addEventListener('click', discard, true);
  addEventListener('pointerdown', stop, true);
}
