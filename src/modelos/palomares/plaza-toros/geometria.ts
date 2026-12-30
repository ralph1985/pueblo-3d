import { alturaTerreno, pares, type Datos, type Edificio } from '../../../datos';
import { transformarEscena } from '../../../geografia';
import type { Malla, V3 } from '../../../mundo/malla';
import { cota, REFERENCIA } from '../primitivas';
import { ficha } from './ficha';

const { medidas } = ficha;
// Centro de la huella INSPIRE y radio del borde interior leído en PNOA.
const CENTRO = [346.07, 237.12];
const RADIO_RUEDO = medidas.radioRuedo.valor;
const LIMITE = cota(medidas.cotaRemate.valor);
const COTA_RUEDO = cota(medidas.cotaRuedo.valor);
const GRADAS = medidas.gradas.valor;
const BORDE_BARRERA = 0.025;
const BORDE_CALLEJON = 0.16;
const ROJO_BARRERA = '#9b4036';
const METAL_BARANDILLA = '#605d55';

export function plazaToros(m: Malla, datos: Datos, edificio: Edificio) {
  const aReferencia = transformarEscena(datos.origen, REFERENCIA);
  const aEscena = transformarEscena(REFERENCIA, datos.origen);
  const contorno = pares(edificio.p).map(([x, z]) => aReferencia([x, 0, z]));
  if (
    contorno.length < 20 ||
    edificio.huecos?.length ||
    contorno.some(([x, , z]) => Math.abs(Math.hypot(x - CENTRO[0], z - CENTRO[1]) - medidas.radioExterior.valor) > 1.2)
  )
    return false as const;

  // Subdivide las cuerdas del Catastro. El borde exterior conserva su planta.
  const borde = contorno.flatMap(([x, , z], i) => {
    const [u, , v] = contorno[(i + 1) % contorno.length];
    const n = Math.max(1, Math.ceil(Math.hypot(u - x, v - z) / 2.2));
    return Array.from({ length: n }, (_, j): [number, number] => [x + ((u - x) * j) / n, z + ((v - z) * j) / n]);
  });
  const sectores = borde.map(([x, z]) => {
    const largo = Math.hypot(x - CENTRO[0], z - CENTRO[1]);
    return [x, z, (x - CENTRO[0]) / largo, (z - CENTRO[1]) / largo];
  });
  const medida = (i: number, salida: number) => {
    const [x, z, dx, dz] = sectores[i % sectores.length];
    const interior = [CENTRO[0] + dx * RADIO_RUEDO, CENTRO[1] + dz * RADIO_RUEDO];
    return [interior[0] + (x - interior[0]) * salida, interior[1] + (z - interior[1]) * salida];
  };
  const arriba: V3 = [0, 1, 0];
  const suelo = (x: number, z: number) => {
    const [ex, y, ez] = aEscena([x, 0, z]);
    return alturaTerreno(datos, ex, ez) - y;
  };
  const arena = (x: number, z: number) => Math.max(COTA_RUEDO, suelo(x, z) + 0.13);
  const grada = (i: number, ancho: number, y: number) => {
    const [x, z] = medida(i, ancho);
    return aEscena([x, y, z]);
  };
  const piso = (i: number, radio: number) => {
    const [, , dx, dz] = sectores[i % sectores.length];
    const [x, z] = [CENTRO[0] + dx * radio, CENTRO[1] + dz * radio];
    return aEscena([x, arena(x, z), z]);
  };

  const yGradaBaja =
    Math.max(
      ...sectores.map((_, i) => {
        const [x, z] = medida(i, 0);
        return arena(x, z);
      }),
    ) + 0.25;
  const yGradaAlta = LIMITE - 0.68;
  if (yGradaAlta - yGradaBaja < 1) return false as const;

  const yBarrera = yGradaBaja + 0.7;
  const centro = aEscena([CENTRO[0], arena(CENTRO[0], CENTRO[1]), CENTRO[1]]);
  for (let i = 0; i < sectores.length; i++) {
    const j = i + 1;
    const [, , dx, dz] = sectores[i];
    const haciaFuera: V3 = [dx, 0, dz],
      haciaDentro: V3 = [-dx, 0, -dz];
    const superficies = 9;
    m.tri(centro, piso(i, RADIO_RUEDO / superficies), piso(j, RADIO_RUEDO / superficies), '#c3af8d', arriba);
    for (let anillo = 1; anillo < superficies; anillo++) {
      const radio = (RADIO_RUEDO * anillo) / superficies,
        r = (RADIO_RUEDO * (anillo + 1)) / superficies;
      m.quad(piso(i, radio), piso(j, radio), piso(j, r), piso(i, r), '#c3af8d', arriba);
    }

    // La foto distingue la barrera, el paso de servicio y la barandilla al pie del graderío.
    m.quad(
      piso(i, RADIO_RUEDO),
      piso(j, RADIO_RUEDO),
      grada(j, 0, yBarrera - 0.075),
      grada(i, 0, yBarrera - 0.075),
      ROJO_BARRERA,
      haciaDentro,
    );
    m.quad(
      grada(i, 0, yBarrera - 0.075),
      grada(j, 0, yBarrera - 0.075),
      grada(j, 0, yBarrera),
      grada(i, 0, yBarrera),
      '#e1dcd1',
      haciaDentro,
    );
    m.quad(
      grada(i, 0, yBarrera),
      grada(j, 0, yBarrera),
      grada(j, BORDE_BARRERA, yBarrera),
      grada(i, BORDE_BARRERA, yBarrera),
      '#e1dcd1',
      arriba,
    );
    m.quad(
      grada(i, BORDE_BARRERA, yGradaBaja),
      grada(j, BORDE_BARRERA, yGradaBaja),
      grada(j, BORDE_BARRERA, yBarrera),
      grada(i, BORDE_BARRERA, yBarrera),
      ROJO_BARRERA,
      haciaFuera,
    );
    m.quad(
      grada(i, BORDE_BARRERA, yGradaBaja),
      grada(j, BORDE_BARRERA, yGradaBaja),
      grada(j, BORDE_CALLEJON, yGradaBaja),
      grada(i, BORDE_CALLEJON, yGradaBaja),
      '#969089',
      arriba,
    );

    for (const [bajo, alto] of [
      [0.45, 0.48],
      [0.84, 0.88],
    ]) {
      const a = grada(i, BORDE_CALLEJON, yGradaBaja + bajo);
      const b = grada(j, BORDE_CALLEJON, yGradaBaja + bajo);
      const c = grada(j, BORDE_CALLEJON, yGradaBaja + alto);
      const d = grada(i, BORDE_CALLEJON, yGradaBaja + alto);
      m.quad(a, b, c, d, METAL_BARANDILLA, haciaDentro);
      m.quad(a, b, c, d, METAL_BARANDILLA, haciaFuera);
    }
    const a = grada(i, BORDE_CALLEJON, yGradaBaja);
    const b = grada(i, BORDE_CALLEJON, yGradaBaja + 0.88);
    const c: V3 = [b[0] - dz * 0.045, b[1], b[2] + dx * 0.045];
    const d: V3 = [c[0], a[1], c[2]];
    m.quad(a, d, c, b, METAL_BARANDILLA, haciaDentro);
    m.quad(a, d, c, b, METAL_BARANDILLA, haciaFuera);

    for (let escalon = 0; escalon < GRADAS; escalon++) {
      const ancho = (0.94 - BORDE_CALLEJON) / GRADAS;
      const inicio = BORDE_CALLEJON + ancho * escalon,
        fin = inicio + ancho;
      const alto = yGradaBaja + ((yGradaAlta - yGradaBaja) * escalon) / GRADAS;
      const siguiente = yGradaBaja + ((yGradaAlta - yGradaBaja) * (escalon + 1)) / GRADAS;
      m.quad(
        grada(i, inicio, alto),
        grada(j, inicio, alto),
        grada(j, fin, alto),
        grada(i, fin, alto),
        escalon % 2 ? '#b2ada3' : '#b8b4ab',
        arriba,
      );
      m.quad(
        grada(i, fin, alto),
        grada(j, fin, alto),
        grada(j, fin, siguiente),
        grada(i, fin, siguiente),
        '#969089',
        haciaDentro,
      );
    }

    m.quad(
      grada(i, 0.94, yGradaAlta),
      grada(j, 0.94, yGradaAlta),
      grada(j, 0.94, LIMITE),
      grada(i, 0.94, LIMITE),
      '#ad9d88',
      haciaDentro,
    );
    m.quad(grada(i, 0.94, LIMITE), grada(j, 0.94, LIMITE), grada(j, 1, LIMITE), grada(i, 1, LIMITE), '#c7baa6', arriba);
    const [x, z] = medida(i, 1),
      [u, v] = medida(j, 1);
    m.quad(
      grada(i, 1, suelo(x, z) - 0.3),
      grada(j, 1, suelo(u, v) - 0.3),
      grada(j, 1, LIMITE),
      grada(i, 1, LIMITE),
      '#a39683',
      haciaFuera,
    );
  }
  // El motor conserva la colisión del perímetro catastral.
}
