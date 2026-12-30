import { CALIDAD, medidas } from './envio.ts';
import type { Ficha } from './lote.ts';

/** La copia ligera de una foto. Si ya es pequeña se manda la original, sin recomprimir. */
export async function reducir(ficha: Ficha, original: Uint8Array<ArrayBuffer>) {
  const imagen = await createImageBitmap(new Blob([original], { type: 'image/jpeg' }));
  const [ancho, alto] = medidas(imagen.width, imagen.height);
  const entera = { ficha, datos: original, bytes: original.length };
  if (ancho === imagen.width) {
    imagen.close();
    return entera;
  }
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  lienzo.getContext('2d')!.drawImage(imagen, 0, 0, ancho, alto);
  imagen.close();
  const blob = await new Promise<Blob | null>((bien) => lienzo.toBlob(bien, 'image/jpeg', CALIDAD));
  // Safari retiene la memoria del lienzo si no se vacía.
  lienzo.width = lienzo.height = 0;
  if (!blob) throw new Error('No se ha podido reducir la foto');
  const datos = new Uint8Array(await blob.arrayBuffer());
  return {
    ficha: { ...ficha, ancho, alto, original: { ancho: ficha.ancho, alto: ficha.alto, bytes: original.length } },
    datos,
    bytes: datos.length,
  };
}
