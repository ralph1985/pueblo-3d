export const REFERENCIA = { lat: 39.821712, lon: -2.345188, alt: 850.1 };
export const cota = (ortometrica: number) => ortometrica - REFERENCIA.alt;
