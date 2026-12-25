"""Catalogar DNG privados y extraer su previsualización, sin copiar GPS al catálogo."""
import argparse
from hashlib import file_digest
from io import BytesIO
import json
from pathlib import Path
import re
from PIL import Image

def registrar(origen, privado, catalogo, lote):
    privado.mkdir(mode=0o700, parents=True, exist_ok=True)
    anteriores = json.loads(catalogo.read_text()) if catalogo.exists() else {"version": 1, "fotos": {}}
    fotos = anteriores["fotos"]
    nuevas, duplicadas = 0, []
    for ruta in sorted(origen.rglob("*")):
        if ruta.suffix.lower() != ".dng":
            continue
        with ruta.open("rb") as f:
            sha = file_digest(f, "sha256").hexdigest()
        id_ = sha[:16]
        if id_ in fotos and fotos[id_]["sha256"] != sha:
            raise ValueError(f"Colisión de identificador: {id_}")
        if id_ in fotos:
            duplicadas.append(id_)
        datos = privado / (id_ + ".json")
        if not datos.exists():
            bruto = ruta.read_bytes()
            with Image.open(ruta) as dng:
                exif = dng.getexif()
                gps = exif.get_ifd(34853)
                instante = exif.get_ifd(34665).get(36867) or exif.get(306)
            fecha = instante[:10].replace(":", "-") if instante else None
            xmp = re.search(rb"<x:xmpmeta[\s\S]+?</x:xmpmeta>", bruto)
            camara = {}
            if xmp:
                for k, v in re.findall(rb'drone-dji:(\w+)="([^"]+)"', xmp[0]):
                    try:
                        camara[k.decode()] = float(v)
                    except ValueError:
                        continue
            def grados(clave):
                return (-1 if gps[clave-1] in ("S", "W") else 1) * sum(
                    float(a) / 60**i for i, a in enumerate(gps[clave]))
            previews = []
            for m in re.finditer(rb'\xff\xd8\xff[\xe0\xe1\xdb]', bruto):
                try:
                    im = Image.open(BytesIO(bruto[m.start():]))
                    if im.width >= 400:
                        im.load()
                        previews.append(im)
                except OSError:
                    continue
            if not previews:
                raise ValueError(f"No se encontró previsualización JPEG: {id_}")
            im = max(previews, key=lambda a: a.width * a.height)
            im.convert("RGB").save(privado / (id_ + ".jpg"), quality=95)
            datos.write_text(json.dumps({"id": id_, "fecha": fecha, "ruta": str(ruta),
                "gps": [grados(4), grados(2)] if 4 in gps and 2 in gps else None, "camara": camara}))
        if id_ not in fotos:
            extraido = json.loads(datos.read_text())
            fotos[id_] = {"sha256": sha, "fecha": extraido["fecha"], "lote": lote}
            nuevas += 1
    catalogo.parent.mkdir(parents=True, exist_ok=True)
    catalogo.write_text(json.dumps(anteriores, indent=2, ensure_ascii=False) + "\n")
    print(f"{nuevas} nuevas, {len(duplicadas)} ya catalogadas, {len(fotos)} únicas")

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    for clave in ["origen", "privado", "catalogo"]:
        p.add_argument(clave, type=Path)
    p.add_argument("--lote", required=True)
    a = p.parse_args()
    registrar(a.origen, a.privado, a.catalogo, a.lote)
