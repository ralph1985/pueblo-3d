import type { TemaPagina } from '../tema';

/** El tema que el build dejó en la página (ya validado), o nada si el municipio no declara ninguno. */
export const TEMA: TemaPagina | null = JSON.parse(document.getElementById('tema')?.textContent ?? 'null');
