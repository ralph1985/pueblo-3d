"""Genera una volumetría para un edificio catastral a partir de PNOA-LiDAR."""
import argparse
from hashlib import file_digest
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image
from pyproj import CRS, Transformer
from scipy.spatial import cKDTree
from shapely import (MultiPoint, Polygon, box, constrained_delaunay_triangles,
                     contains_xy, get_parts, unary_union, voronoi_polygons)

from build import Proy, anillos, campo, leer_gml
from atomic_write import escribir_atomico
from pueblo import carpeta_pueblo


def suelo_visor(escena, terreno, x, z):
    r = escena['terreno']['casco']
    u, v = (x - r['x0']) / r['paso'], (z - r['z0']) / r['paso']
    if not (0 <= u < r['nx'] - 1 and 0 <= v < r['nz'] - 1):
        raise ValueError('El inmueble queda fuera del terreno del casco')
    i, j = int(u), int(v)
    fx, fz = u - i, v - j
    n = r['offset'] + 2 * (j * r['nx'] + i)
    a, b = struct.unpack_from('<hh', terreno, n)
    c, d = struct.unpack_from('<hh', terreno, n + 2 * r['nx'])
    h = a + (b - a) * fx + (c - a) * fz if fx + fz <= 1 else d + (c - d) * (1 - fx) + (b - d) * (1 - fz)
    return h / 10 + escena['origen']['alt']


def comprobar_norte_arriba(im):
    """Rechaza un GeoTIFF girado, invertido o sin escala, que quedaría mal situado."""
    escala = im.tag_v2.get(33550)
    if 34264 in im.tag_v2 or not escala or not (escala[0] > 0 and escala[1] > 0):
        raise ValueError('Se requiere un GeoTIFF norte arriba, con escala positiva y sin matriz de transformación')


def leer_raster(ruta):
    """GeoTIFF WCS de alturas normalizadas de edificación en metros."""
    with Image.open(ruta) as im:
        comprobar_norte_arriba(im)
        dx, dy, _ = im.tag_v2[33550]
        i0, j0, _, x0, y0, _ = im.tag_v2[33922]
        geo = im.tag_v2[34735]
        claves = {geo[i]: tuple(geo[i+1:i+4]) for i in range(4, len(geo), 4)}
        if claves.get(1025) != (0, 1, 1) or claves.get(3072, (None,))[0] != 0:
            raise ValueError('Se requiere un GeoTIFF proyectado con píxeles de área')
        crs = CRS.from_epsg(claves[3072][-1])
        raster = np.asarray(im, dtype=float)
    crs = proyeccion_metrica(crs)
    j, i = np.where(np.isfinite(raster) & (raster > 0))
    return np.column_stack((x0 + (i + 0.5 - i0) * dx, y0 - (j + 0.5 - j0) * dy, raster[j, i])), crs, max(dx, dy)


def proyeccion_metrica(crs):
    crs = crs.to_2d()
    if not crs.is_projected or any(eje.unit_conversion_factor != 1 for eje in crs.axis_info):
        raise ValueError(f'Se requiere una proyección horizontal en metros: {crs.name}')
    return crs


def crs_laz(ruta, declarado):
    import laspy

    with laspy.open(ruta) as archivo:
        crs = archivo.header.parse_crs()
    if crs is None and declarado is None:
        raise ValueError(f'El LAZ carece de CRS. Indica --crs según sus metadatos: {ruta}')
    if crs is not None and declarado is not None and not crs.to_2d().equals(declarado, ignore_axis_order=True):
        raise ValueError(f'El CRS declarado contradice la cabecera de {ruta}')
    return proyeccion_metrica(crs if crs is not None else declarado)


def nube(area, rutas):
    """Lee en bloques y conserva solo la clase edificio y el suelo cercano."""
    import laspy

    x0, y0, x1, y1 = area.buffer(20).bounds
    acumulado = {2: [], 6: []}
    for ruta in rutas:
        with laspy.open(ruta) as archivo:
            xmin, ymin = archivo.header.mins[:2]
            xmax, ymax = archivo.header.maxs[:2]
            if xmax < x0 or xmin > x1 or ymax < y0 or ymin > y1:
                continue
            for lote in archivo.chunk_iterator(500_000):
                x, y = np.asarray(lote.x), np.asarray(lote.y)
                cerca = (x >= x0) & (x <= x1) & (y >= y0) & (y <= y1) & ~np.asarray(lote.withheld, dtype=bool)
                for clase, partes in acumulado.items():
                    usar = cerca & (lote.classification == clase)
                    if usar.any():
                        partes.append(np.column_stack((x[usar], y[usar], np.asarray(lote.z)[usar])))
    if not all(acumulado.values()):
        raise ValueError('Faltan retornos de suelo o edificio cerca de la huella')
    terreno = np.concatenate(acumulado[2])
    fuera = ~contains_xy(area.buffer(0.5), terreno[:, 0], terreno[:, 1])
    puntos = np.concatenate(acumulado[6])
    banda = terreno[fuera]
    if len(banda) < 20:
        raise ValueError('Suelo insuficiente para medir alturas')
    centro = np.asarray(area.centroid.coords[0])
    # El plano se usa para medir alturas relativas, nunca para alterar las cotas LiDAR.
    xy = banda[:, :2] - centro
    matriz = np.column_stack((xy, np.ones(len(xy))))
    plano, _, rango, _ = np.linalg.lstsq(matriz, banda[:, 2], rcond=None)
    if rango != 3:
        raise ValueError('El suelo cercano no tiene distribución suficiente para estimar la altura')
    residuo = banda[:, 2] - matriz @ plano
    mediana = np.median(residuo)
    mad = np.median(np.abs(residuo - mediana))
    nucleo = np.abs(residuo - mediana) <= max(.25, 4 * mad)
    if nucleo.sum() >= 20:
        ajuste, _, rango, _ = np.linalg.lstsq(matriz[nucleo], banda[nucleo, 2], rcond=None)
        if rango == 3:
            plano = ajuste
    suelo = (puntos[:, :2] - centro) @ plano[:2] + plano[2]
    return np.column_stack((puntos, puntos[:, 2] - suelo))


def partes_catastro(ruta, ids, crs):
    transformar = Transformer.from_crs(4326, crs, always_xy=True).transform
    partes = {}
    for miembro in leer_gml(ruta):
        ref = campo(miembro, 'localId')
        if ref not in ids:
            continue
        poligonos = []
        for grupo in anillos(miembro):
            exterior, *huecos = [
                [transformar(lon, lat) for lat, lon in anillo] for anillo in grupo
            ]
            poligonos.append(Polygon(exterior, huecos))
        partes[ref] = unary_union(poligonos)
    if set(partes) != set(ids) or any(p.is_empty or not p.is_valid for p in partes.values()):
        raise ValueError('No se pudieron leer todas las huellas catastrales solicitadas')
    return partes


def cubiertas(huella, puntos, corte, paso):
    """Separa el volumen alto por proximidad a retornos a cada lado del corte."""
    if corte is None:
        return [(huella, puntos, False)]
    es_alto = puntos[:, 3] >= corte
    if min(np.count_nonzero(es_alto), np.count_nonzero(~es_alto)) < 4:
        raise ValueError('El corte altimétrico no tiene apoyo suficiente en ambos niveles')
    celdas = voronoi_polygons(MultiPoint(puntos[:, :2]), extend_to=huella, ordered=True)
    alto = unary_union([celda for celda, usar in zip(celdas.geoms, es_alto, strict=True) if usar])
    alto = huella.intersection(alto.simplify(paso / 3))
    return [(huella.difference(alto), puntos[~es_alto], False), (alto, puntos[es_alto], True)]


def malla(poligono, puntos, plano, paso, local, cota_base):
    """Interpola la cubierta y cierra su contorno con caras verticales."""
    if len(puntos) < 4:
        raise ValueError('Cubierta con menos de cuatro muestras')
    arbol = cKDTree(puntos[:, :2])

    def vertice(x, y):
        dist, ii = arbol.query((x, y), k=min(6, len(puntos)))
        if dist[0] > paso * 2.6:
            raise ValueError('La cubierta contiene un hueco sin apoyo de muestras cercanas')
        cota = plano
        if cota is None:
            pesos = 1 / np.maximum(dist, paso / 5) ** 2
            cota = np.average(puntos[ii, 2], weights=pesos)
        return tuple(round(v, 3) for v in local(x, y, cota))

    tejado, muros = [], []
    for parte in get_parts(poligono):
        if parte.area < 0.02 or parte.geom_type != 'Polygon':
            continue
        limites = parte.bounds
        aristas = {}
        for x in np.arange(np.floor(limites[0] / paso) * paso, limites[2], paso):
            for y in np.arange(np.floor(limites[1] / paso) * paso, limites[3], paso):
                recorte = parte.intersection(box(x, y, x + paso, y + paso))
                for tri in get_parts(constrained_delaunay_triangles(recorte)):
                    a, b, c = [vertice(*xy) for xy in list(tri.exterior.coords)[:3]]
                    if len({a, b, c}) < 3:
                        continue
                    if (b[0] - a[0]) * (c[2] - a[2]) > (b[2] - a[2]) * (c[0] - a[0]):
                        b, c = c, b
                    tejado.extend((a, b, c))
                    for p, q in ((a, b), (b, c), (c, a)):
                        if (q, p) in aristas:
                            del aristas[q, p]
                        else:
                            aristas[p, q] = None
        for a, b in aristas:
            a0, b0 = (a[0], cota_base, a[2]), (b[0], cota_base, b[2])
            muros.extend((b, a, a0, b, a0, b0))
    return {'cubierta': tejado, 'muros': muros}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--escena', type=Path, default=Path(carpeta_pueblo(), 'public/data/pueblo.json'))
    parser.add_argument('--catastro', type=Path, required=True)
    parser.add_argument('--ref', required=True, help='Referencia catastral visible en pueblo.json')
    parser.add_argument('--salida', type=Path, required=True)
    parser.add_argument('--fuente', required=True, help='URL HTTPS pública del producto utilizado')
    parser.add_argument('--atribucion', help='Crédito requerido por la fuente para una obra derivada')
    parser.add_argument('--crs', help='CRS horizontal documentado cuando la cabecera LAZ no lo incluye')
    parser.add_argument('--paso-laz', type=float, default=1.0, help='Paso de malla en metros para una nube LAZ')
    parser.add_argument('--dividir', help='ID de la parte cuya cubierta tiene un salto comprobado')
    parser.add_argument('--corte', type=float, help='Altura que separa ambos niveles, en metros sobre suelo')
    fuente = parser.add_mutually_exclusive_group(required=True)
    fuente.add_argument('--laz', type=Path, nargs='+')
    fuente.add_argument('--raster', type=Path)
    args = parser.parse_args()
    if not args.fuente.startswith('https://'):
        parser.error('--fuente debe ser una URL HTTPS')
    if not np.isfinite(args.paso_laz) or not .25 <= args.paso_laz <= 5:
        parser.error('--paso-laz debe estar entre 0,25 y 5 m')
    if (args.dividir is None) != (args.corte is None):
        parser.error('--dividir y --corte se usan juntos')

    escena = json.loads(args.escena.read_text())
    origen = escena['origen']
    proy = Proy(origen['lat'], origen['lon'])
    edificios = {b['id']: b for b in escena['edificios']
                 if b['id'] == args.ref or b['id'].startswith(args.ref + '_part')}
    if not edificios or (args.dividir and args.dividir not in edificios):
        parser.error('La referencia o la parte indicada no aparecen en la escena')

    if args.raster:
        raster, crs, paso = leer_raster(args.raster)
    else:
        declarado = proyeccion_metrica(CRS.from_user_input(args.crs)) if args.crs else None
        crs = crs_laz(args.laz[0], declarado)
        for ruta in args.laz[1:]:
            if not crs_laz(ruta, declarado).equals(crs, ignore_axis_order=True):
                raise ValueError('Los LAZ deben compartir el mismo CRS horizontal')
        paso = args.paso_laz
    partes = partes_catastro(args.catastro, edificios, crs)
    geograficas = Transformer.from_crs(crs, 4326, always_xy=True).transform

    def xz(x, y):
        lon, lat = geograficas(x, y)
        return proy.xz(lat, lon)

    def local(x, y, cota):
        x, z = xz(x, y)
        return x, cota - origen['alt'], z

    if args.raster:
        terreno = args.escena.with_name('terreno.bin').read_bytes()
        contorno = unary_union(list(partes.values()))
        raster = raster[contains_xy(contorno, raster[:, 0], raster[:, 1])]
        cotas = [suelo_visor(escena, terreno, *xz(x, y)) + h for x, y, h in raster]
        puntos = np.column_stack((raster[:, :2], cotas, raster[:, 2]))
    else:
        puntos = nube(unary_union(list(partes.values())), args.laz)

    resultado, resumen = {}, {}
    for id_, huella in partes.items():
        dentro = contains_xy(huella, puntos[:, 0], puntos[:, 1])
        muestras = np.unique(puntos[dentro], axis=0)
        if len(muestras) < 4:
            raise ValueError(f'{id_}: muestras insuficientes')
        # La partición 2D necesita una sola altura por posición horizontal.
        _, indices = np.unique(muestras[::-1, :2], axis=0, return_index=True)
        muestras = muestras[::-1][indices]
        cortes = cubiertas(huella, muestras, args.corte if id_ == args.dividir else None, paso)
        edificio = edificios[id_]
        resultado[id_] = {'huella': {'p': edificio['p'], 'huecos': edificio.get('huecos', [])},
                          'cubierta': [], 'muros': []}
        resumen[id_] = []
        for poligono, grupo, superior in cortes:
            plano = None
            if args.raster and superior:
                # El ráster resuelve la altura, pero no la forma del remate.
                top = grupo[:, 3] >= np.max(grupo[:, 3]) - 1
                plano = float(np.median(grupo[top, 2]))
            geometria = malla(poligono, grupo, plano, paso, local, edificios[id_]['h0'] - 1.5)
            for clave in geometria:
                resultado[id_][clave].extend(geometria[clave])
            resumen[id_].append({
                'volumen': 'superior' if superior else 'principal',
                'muestras': len(grupo),
                'alturaMetros': [round(float(v), 1) for v in np.percentile(grupo[:, 3], [5, 50, 95, 100])],
                'cotaMetros': [round(float(v), 1) for v in np.percentile(grupo[:, 2], [5, 50, 95, 100])],
            })

    entradas = [args.catastro, *(args.laz or [args.raster])]
    metadatos = {}
    for ruta in entradas:
        with ruta.open('rb') as f:
            metadatos[ruta.name] = {'bytes': ruta.stat().st_size, 'sha256': file_digest(f, 'sha256').hexdigest()}
    salida = {
        'version': 1,
        'origen': origen,
        'fuente': {
            'nombre': args.atribucion or ('Alturas de edificación de PNOA-LiDAR (IGN/CNIG), modelo derivado'
                                         if args.raster else 'Obra derivada de PNOA-LiDAR (IGN/CNIG), CC BY 4.0, scne.es'),
            'licencia': 'CC BY 4.0',
            'url': args.fuente,
        },
        'procedencia': metadatos,
        'resumen': resumen,
        'partes': resultado,
    }
    serializado = (json.dumps(salida, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n').encode()
    vertices = sum(len(p['cubierta']) + len(p['muros']) for p in resultado.values())
    if vertices > 120_000 or len(serializado) > 4 * 1024 * 1024:
        raise ValueError('El modelo excede el presupuesto del visor. Divide el trabajo o aumenta el paso de malla.')
    escribir_atomico(args.salida, serializado)
    print(json.dumps(resumen, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
