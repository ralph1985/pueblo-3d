/**
 * Pasa los muros marcados «No existe» en el modo campo a polígonos para `sinTapias`.
 *
 *   node scripts/aplicar-muros.mjs <lote.json> <pueblo.json> <config.json>                 solo informa
 *   node scripts/aplicar-muros.mjs <lote.json> <pueblo.json> <config.json> <zonas.json>    añade las zonas al archivo
 *
 * Los cabos de menos de 2,5 m que quedan de un muro tocado también se quitan: el generador no crea muros tan cortos.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { enEscena, largoDe, muroEn, zonasSinTapias } from '../src/campo/muros.ts';
import { despejarTapias } from '../src/modelos/tapias.ts';

const CABO = 2.5;
const [rutaLote, rutaEscena, rutaConfig, salida] = process.argv.slice(2);
if (!rutaConfig) {
  console.error('Uso: aplicar-muros.mjs <lote.json> <pueblo.json> <config.json> [zonas.json]');
  process.exit(2);
}
const leer = (r) => JSON.parse(readFileSync(r, 'utf8'));
const metros = (n) => `${n.toFixed(1).replace('.', ',')} m`;
try {
  const lote = leer(rutaLote),
    escena = leer(rutaEscena),
    { id } = leer(rutaConfig);
  if (lote.tipo !== 'pueblo-3d/lote-campo' || lote.version !== 1 || lote.formatoRespuestas !== 1)
    throw new Error('No es un lote del modo campo con respuestas');
  if (lote.municipio !== id) throw new Error(`El lote es de ${lote.municipio}, no de ${id}`);
  const valida = (r) =>
    Array.isArray(r.geo) &&
    r.geo.length > 1 &&
    r.geo.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));
  const muros = lote.respuestas.filter((r) => r.tipo === 'muro');
  const no = muros.filter((r) => r.respuesta === 'no-existe' && r.clase === 'tapia');
  const { tapias } = escena,
    tocados = new Set(),
    zonas = [];
  for (const r of no) {
    if (!valida(r)) throw new Error(`Respuesta ${r.id} sin línea válida`);
    const linea = enEscena(escena.origen, r.geo);
    // El muro se identifica por el medio de cada segmento, no por los extremos, que comparte con sus vecinos.
    const votos = new Map();
    for (let k = 0; k + 3 < linea.length; k += 2) {
      const m = muroEn(tapias, (linea[k] + linea[k + 2]) / 2, (linea[k + 1] + linea[k + 3]) / 2, 0.35);
      if (m)
        votos.set(m.muro, (votos.get(m.muro) ?? 0) + Math.hypot(linea[k + 2] - linea[k], linea[k + 3] - linea[k + 1]));
    }
    if (!votos.size) {
      console.warn(`Sin muro en la escena: ${r.id} (${r.punto.x}, ${r.punto.z})`);
      continue;
    }
    tocados.add([...votos].sort((a, b) => b[1] - a[1])[0][0]);
    zonas.push(...zonasSinTapias(linea));
  }
  const tras = (t) => despejarTapias({ tapias: [t] }, zonas).tapias;
  for (const n of tocados)
    for (const cabo of tras(tapias[n])) if (largoDe(cabo) < CABO) zonas.push(...zonasSinTapias(cabo));
  let total = 0;
  tapias.forEach((t, n) => {
    const largo = largoDe(t),
      quedan = tras(t).reduce((a, q) => a + largoDe(q), 0);
    if (largo - quedan < 0.01) return;
    total += largo - quedan;
    console.log(
      `${tocados.has(n) ? 'Marcado' : 'VECINO '} (${t[0]}, ${t[1]}) → (${t.at(-2)}, ${t.at(-1)}): se quitan ${metros(largo - quedan)} de ${metros(largo)}`,
    );
  });
  console.log(
    `${no.length} respuestas «No existe», ${tocados.size} muros, ${metros(total)}. Otras respuestas sobre muros, sin aplicar: ${muros.length - no.length}.`,
  );
  if (salida) {
    const antes = existsSync(salida) ? leer(salida) : [],
      vistas = new Set(antes.map(String));
    const nuevas = zonas.filter((z) => !vistas.has(String(z)) && vistas.add(String(z)));
    writeFileSync(salida, `[\n${[...antes, ...nuevas].map((z) => ` ${JSON.stringify(z)}`).join(',\n')}\n]\n`);
    console.log(`${nuevas.length} zonas nuevas en ${salida}.`);
  }
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
