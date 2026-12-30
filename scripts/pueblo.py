"""Carpeta del pueblo con el que se trabaja: `municipios/$PUEBLO/` o, sin la variable, la raíz.

`scripts/pueblo.ts` hace lo mismo para el build y los validadores de Node.
"""
import json
import os
import re

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def carpeta_pueblo(raiz=RAIZ, pueblo=None):
    pueblo = os.environ.get('PUEBLO', '') if pueblo is None else pueblo
    if not pueblo:
        return raiz
    if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', pueblo):
        raise ValueError(f'PUEBLO="{pueblo}" no es un identificador válido')
    carpeta = os.path.join(raiz, 'municipios', pueblo)
    ruta = os.path.join(carpeta, 'config.json')
    if not os.path.isfile(ruta):
        raise ValueError(f'PUEBLO="{pueblo}": falta municipios/{pueblo}/config.json')
    with open(ruta, encoding='utf-8') as f:
        identidad = json.load(f).get('id')
    if identidad != pueblo:
        raise ValueError(f'municipios/{pueblo}/config.json lleva el id "{identidad}"')
    return carpeta


def ruta_retoque(nombre):
    """Fichas y retoques de un pueblo (`fachadas.json`, `cerramientos.json`...): en su carpeta o, sin `PUEBLO`, en `scripts/`."""
    carpeta = carpeta_pueblo()
    return os.path.join(os.path.dirname(os.path.abspath(__file__)) if carpeta == RAIZ else carpeta, nombre)
