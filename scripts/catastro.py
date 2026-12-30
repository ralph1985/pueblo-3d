"""Lectura de los GML INSPIRE del Catastro."""
import os
import re

from fetch import RAW
from geometria import limpiar_anillo



def leer_gml(ruta):
    txt = open(ruta, encoding='iso-8859-1').read()
    return re.findall(r'<gml:featureMember>(.*?)</gml:featureMember>', txt, re.S)


def anillos(trozo):
    polis = []
    for patch in re.findall(r'<gml:PolygonPatch>(.*?)</gml:PolygonPatch>', trozo, re.S):
        ext = re.search(r'<gml:exterior>.*?<gml:posList[^>]*>([^<]*)<', patch, re.S).group(1)
        ints = re.findall(r'<gml:interior>.*?<gml:posList[^>]*>([^<]*)<', patch, re.S)
        poli = []
        for pl in [ext] + ints:
            n = [float(v) for v in pl.split()]
            poli.append(list(zip(n[0::2], n[1::2])))
        polis.append(poli)
    return polis


def campo(trozo, nombre):
    m = re.search(rf'<[\w-]+:{nombre}>([^<]*)<', trozo)
    return m.group(1).strip() if m else None


USOS = {'1_residential': 'residencial', '2_agriculture': 'agricola', '3_industrial': 'industrial',
        '4_1_office': 'oficinas', '4_2_retail': 'comercial', '4_3_publicServices': 'publico'}
ESTADOS = {'ruin': 'ruina', 'declined': 'deteriorado'}


def edificios_catastro(proy):
    info = {}
    for t in leer_gml(os.path.join(RAW, 'catastro_edificios.gml')):
        ref = campo(t, 'localId')
        fin = re.search(r'<bu-core2d:end>(\d{4})', t)
        info[ref] = {
            'uso': USOS.get(campo(t, 'currentUse') or '', None),
            'estado': ESTADOS.get(campo(t, 'conditionOfConstruction') or '', None),
            'ano': int(fin.group(1)) if fin else None,
        }
    partes = []
    for t in leer_gml(os.path.join(RAW, 'catastro_partes.gml')):
        lid = campo(t, 'localId')
        ref = lid.split('_')[0]
        pl = campo(t, 'numberOfFloorsAboveGround')
        bajo = campo(t, 'numberOfFloorsBelowGround')
        for k, poli in enumerate(anillos(t)):
            rings = [limpiar_anillo([proy.xz(la, lo) for la, lo in ring]) for ring in poli]
            partes.append({
                'id': lid if k == 0 else f'{lid}.{k}',
                'ref': ref,
                'plantas': int(pl) if pl and pl.isdigit() else None,
                'sotanos': int(bajo) if bajo and bajo.isdigit() else 0,
                'rings': rings,
                **info.get(ref, {}),
            })
    return partes
