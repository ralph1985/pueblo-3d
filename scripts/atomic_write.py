"""Escritura atómica de un único archivo dentro de su directorio destino."""
import os
from pathlib import Path
from uuid import uuid4


def escribir_atomico(ruta, contenido):
    destino = Path(ruta)
    temporal = destino.with_name(f'.{destino.name}.{uuid4().hex}.part')
    creado = False
    try:
        with temporal.open('xb') as archivo:
            creado = True
            archivo.write(contenido)
        os.replace(temporal, destino)
    finally:
        if creado:
            temporal.unlink(missing_ok=True)
