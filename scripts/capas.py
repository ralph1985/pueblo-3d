"""Calles, cauces, zonas y puntos de interés de la escena."""
import math

from calles import ANCHOS, CALLES_URBANAS, IndiceAristas, ancho_fachadas
from fetch import S, N, W, E, CONFIG
from geometria import centroide, orientar, plano, r1, recortar_linea, simplificar
from lectura_osm import geom_osm, zona_de


def clasificar_osm(osm, proy, partes, altura):
    """Reparte los elementos de OSM en calles, cauces, zonas y puntos de interés."""
    idx = IndiceAristas([p['rings'][0] for p in partes])
    calles, cauces, zonas, pois = [], [], [], []
    limites_casco = (*proy.xz(N, W), *proy.xz(S, E))
    nombres_osm = CONFIG.get('nombresOsm', {})
    for e in osm:
        t = e.get('tags', {})
        tipo, geo = geom_osm(e, proy)
        if tipo is None:
            continue
        hw = t.get('highway')
        if hw and tipo == 'linea' and hw in ANCHOS:
            tramos = recortar_linea(geo, limites_casco)
            if not tramos:
                continue
            defecto = ANCHOS[hw]
            if 'width' in t:
                try:
                    ancho, fuente = float(t['width'].replace(',', '.').split()[0]), 'osm'
                except ValueError:
                    ancho, fuente = defecto, 'tipo'
            elif hw in CALLES_URBANAS:
                ancho, fuente = ancho_fachadas(max(tramos, key=len), idx, defecto)
            else:
                ancho, fuente = defecto, 'tipo'
            c = {'id': e['id'], 'tipo': hw, 'ancho': r1(ancho), 'anchoFuente': fuente}
            if t.get('name'):
                c['nombre'] = t['name']
            if t.get('ref'):
                c['ref'] = t['ref']
            if t.get('surface'):
                c['firme'] = t['surface']
            for tramo in tramos:
                pts = simplificar(tramo, 0.3, False)
                calles.append({**c, 'p': [r1(v) for q in pts for v in (q[0], altura(*q), q[1])]})
            continue
        if 'waterway' in t and tipo == 'linea':
            c = {'id': e['id'], 'tipo': t['waterway']}
            if t.get('intermittent') == 'yes':
                c['intermitente'] = True
            if t.get('name'):
                c['nombre'] = t['name']
            for tramo in recortar_linea(geo, limites_casco):
                pts = simplificar(tramo, 0.5, False)
                cauces.append({**c, 'p': [r1(v) for q in pts for v in (q[0], altura(*q), q[1])]})
            continue
        z = zona_de(t)
        if z and tipo == 'area':
            for poli in geo:
                ext = orientar(simplificar(poli[0], 0.5, True), True)
                if len(ext) < 3:
                    continue
                zz = {'id': e['id'], 'tipo': z, 'p': plano(ext)}
                hs = [plano(orientar(simplificar(h, 0.5, True), False)) for h in poli[1:]]
                if hs:
                    zz['huecos'] = hs
                if t.get('name'):
                    zz['nombre'] = t['name']
                zonas.append(zz)
        referencia_osm = f"{e['type']}/{e['id']}"
        nombre = nombres_osm.get(referencia_osm, t.get('name'))
        if nombre and not hw:
            if tipo == 'punto':
                pos = geo
            elif tipo == 'area':
                pos = centroide(geo[0][0])
            else:
                pos = geo[len(geo) // 2]
            clase = next((f'{k}={t[k]}' for k in ('amenity', 'tourism', 'historic', 'place',
                                                   'natural', 'leisure', 'waterway', 'building')
                          if k in t), None)
            if clase == 'building=church':
                clase = 'amenity=place_of_worship'
            if not clase or clase.startswith('waterway'):
                continue
            pois.append({'nombre': nombre, 'tipo': clase, 'x': r1(pos[0]),
                         'y': r1(altura(*pos)), 'z': r1(pos[1]), 'osm': referencia_osm})
    return calles, cauces, zonas, pois


def completar_pois(proy, altura, pois, zonas):
    """Quita edificios repetidos de los POI y añade los de config.json; las piscinas con contorno entran en `zonas`."""
    servicios = [p for p in pois if p['tipo'].startswith('amenity=')]
    pois = [p for p in pois if not (p['tipo'].startswith('building=') and
            any(p['nombre'] == s['nombre'] and math.hypot(p['x'] - s['x'], p['z'] - s['z']) < 60 for s in servicios))]
    for punto in CONFIG.get('puntosInteres', []):
        x, z = proy.xz(punto['lat'], punto['lon'])
        if not (S <= punto['lat'] <= N and W <= punto['lon'] <= E):
            raise ValueError(f'Punto de interés fuera del casco: {punto["nombre"]}')
        pois.append({'nombre': punto['nombre'], 'tipo': punto['tipo'],
                     'x': r1(x), 'y': r1(altura(x, z)), 'z': r1(z)})
        if punto['tipo'] == 'leisure=swimming_pool' and 'contorno' in punto:
            contorno = orientar([proy.xz(*q) for q in punto['contorno']], True)
            zonas.append({'nombre': punto['nombre'], 'tipo': 'piscina', 'p': plano(contorno)})
    return pois
