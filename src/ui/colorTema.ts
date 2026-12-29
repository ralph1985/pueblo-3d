/** Color en vigor de una variable CSS, para los lienzos 2D: se lee al prepararlos, no en cada fotograma. */
export const colorTema = (variable: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
