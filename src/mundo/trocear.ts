import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';

/**
 * Adaptado de la versión 2 de Pueblo 3D, © noentiendox.
 *
 * Parte una geometría sin índices en cuadros de `lado` metros para descartar los que quedan fuera de la
 * vista o del mapa de sombras. Los triángulos se ordenan por cuadro y cada trozo es una ventana sobre
 * los mismos búferes: no ocupa más memoria.
 */
export function trocear(g: BufferGeometry, lado = 90): BufferGeometry[] {
  if (g.index) throw new Error('trocear espera una geometría sin índices');
  const pos = g.getAttribute('position').array,
    nt = pos.length / 9;
  const cuadro = new Int32Array(nt),
    indice = new Map<number, number>(),
    cuantos: number[] = [];
  for (let t = 0; t < nt; t++) {
    const p = t * 9;
    const k =
      Math.floor((pos[p] + pos[p + 3] + pos[p + 6]) / 3 / lado) * 4096 +
      Math.floor((pos[p + 2] + pos[p + 5] + pos[p + 8]) / 3 / lado);
    let q = indice.get(k);
    if (q === undefined) {
      q = cuantos.length;
      indice.set(k, q);
      cuantos.push(0);
    }
    cuadro[t] = q;
    cuantos[q]++;
  }
  if (cuantos.length < 2) return [g];

  const inicio: number[] = [];
  let suma = 0;
  for (const c of cuantos) {
    inicio.push(suma);
    suma += c;
  }
  const siguiente = [...inicio],
    destino = cuadro.map((q) => siguiente[q]++);
  const atributos = Object.entries(g.attributes).map(([nombre, a]) => {
    const w = 3 * a.itemSize,
      origen = a.array,
      orden = origen.slice();
    for (let t = 0; t < nt; t++) for (let e = 0; e < w; e++) orden[destino[t] * w + e] = origen[t * w + e];
    return [nombre, new BufferAttribute(orden, a.itemSize, a.normalized)] as const;
  });
  const p = atributos.find(([nombre]) => nombre === 'position')![1].array;
  return cuantos.map((c, q) => {
    const trozo = new BufferGeometry();
    for (const [nombre, a] of atributos) trozo.setAttribute(nombre, a);
    trozo.setDrawRange(inicio[q] * 3, c * 3);
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    for (let k = inicio[q] * 9; k < (inicio[q] + c) * 9; k++) {
      const e = k % 3;
      if (p[k] < min[e]) min[e] = p[k];
      if (p[k] > max[e]) max[e] = p[k];
    }
    const a = new Vector3(...min),
      b = new Vector3(...max);
    trozo.boundingSphere = new Sphere(a.clone().add(b).multiplyScalar(0.5), a.distanceTo(b) / 2);
    return trozo;
  });
}
