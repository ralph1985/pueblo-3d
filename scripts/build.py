"""Genera public/data/pueblo.json y terreno.bin a partir de data/raw.

Este módulo ordena los pasos. La geometría, los lectores y cada capa viven en los módulos
vecinos; sus nombres se siguen pudiendo importar desde `build`.
"""
import json
import math
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(RAIZ, 'data', 'raw')
OUT = os.path.join(RAIZ, 'public', 'data')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fetch import S, N, W, E, MS, MN, MW, ME, CONFIG, verificar_descargas
from terreno_binario import empaquetar_cotas
from atomic_write import escribir_atomico
from geometria import (r1, area, centroide, dentro, dist_seg, recortar_linea, simplificar,
                       limpiar_anillo, orientar, plano, se_solapan)
from proyeccion import Proy
from rejillas import PASO_CASCO, PASO_ENTORNO, Rejilla, suavizar, rejilla_local, muestrear, en_rejilla
from catastro import leer_gml, anillos, campo, USOS, ESTADOS, edificios_catastro
from lectura_osm import unir_anillos, geom_osm, zona_de, edificios_osm
from calles import ANCHOS, CALLES_URBANAS, IndiceAristas, ancho_fachadas
from ortofoto import color_suelo, Orto
from vegetacion import arboles, cauces_cerca
from fichas_fachada import (FICHAS, CALLE, gps_foto, en_edificio, frente_foto, a_la_calle, ZOCALOS, rasgos,
                            fachadas)
from muros import CERRAMIENTOS, TAPIA_CALLES, SIN_TAPIA, cerramientos, retocar_cerramientos, tapias
from capas import clasificar_osm, completar_pois
from documento import MOBILIARIO, montar_documento, imprimir_resumen


def anillo(z_):
    return list(zip(z_['p'][0::2], z_['p'][1::2]))


def cargar_entrada():
    """Verifica las descargas, lee OSM y fija el origen de la proyección."""
    verificar_descargas()
    osm = json.load(open(os.path.join(RAW, 'osm.json')))['elements']

    lat0 = round(CONFIG.get('origen', {}).get('lat', (S + N) / 2), 6)
    lon0 = round(CONFIG.get('origen', {}).get('lon', (W + E) / 2), 6)
    proy = Proy(lat0, lon0)
    return osm, proy, lat0, lon0


def preparar_relieve(proy):
    """Rejillas del casco y del entorno relativas a la cota del origen."""
    mdt5 = Rejilla(os.path.join(RAW, 'mdt5.asc'))
    mdt25 = Rejilla(os.path.join(RAW, 'mdt25.asc'))
    casco = rejilla_local(proy, mdt5, (S, N, W, E), PASO_CASCO, 2)
    entorno = rejilla_local(proy, mdt25, (MS, MN, MW, ME), PASO_ENTORNO, 1)
    alt0 = round(muestrear(casco, 0, 0), 1)
    for gr in (casco, entorno):
        gr['v'] = [v - alt0 for v in gr['v']]

    def altura(x, z):
        return muestrear(casco, x, z) if en_rejilla(casco, x, z) else muestrear(entorno, x, z)
    return casco, entorno, alt0, altura


def preparar_partes(proy, osm):
    """Partes del Catastro, desfase de la ortofoto y edificios que solo están en OSM."""
    partes = edificios_catastro(proy)
    orto = Orto(os.path.join(RAW, 'orto.jpg'), proy)
    odx, odz, mejora = orto.estimar_desfase([p['rings'][0] for p in partes])
    print(f'Desfase ortofoto→Catastro: dx={odx} m, dz={odz} m (contraste ×{mejora:.2f})')
    partes += edificios_osm(osm, proy, partes)
    return orto, partes, odx, odz


def construir_edificios(osm, proy, partes, altura, orto):
    especiales = []
    for e in osm:
        tags = e.get('tags', {})
        tipo_esp = {'place_of_worship': 'iglesia', 'townhall': 'ayuntamiento'}.get(tags.get('amenity'))
        if tags.get('building') == 'church':
            tipo_esp = 'iglesia'
        if tipo_esp and e['type'] != 'node':
            tg, geo = geom_osm(e, proy)
            if tg == 'area':
                especiales.append((geo[0][0], tipo_esp))
    edificios = []
    for p in partes:
        ext = p['rings'][0]
        if len(ext) < 3 or abs(area(ext)) < 1:
            continue
        cen = centroide(ext)
        if not dentro(cen, ext):
            cen = next((q for q in ((a[0] * .5 + b[0] * .5, a[1] * .5 + b[1] * .5)
                                    for a in ext for b in ext) if dentro(q, ext)), ext[0])
        especial = next((k for r, k in especiales if dentro(cen, r)), None)
        muestras = [altura(*q) for q in ext]
        xs, zs = [q[0] for q in ext], [q[1] for q in ext]
        x = min(xs)
        while x < max(xs):
            z = min(zs)
            while z < max(zs):
                if dentro((x, z), ext):
                    muestras.append(altura(x, z))
                z += 2
            x += 2
        ext_s = orientar(simplificar(ext, 0.25, True), True)
        huecos = [orientar(simplificar(h, 0.25, True), False) for h in p['rings'][1:] if len(h) >= 3]
        ed = {
            'id': p['id'],
            'p': plano(ext_s),
            'plantas': p['plantas'],
            'h0': r1(min(muestras)),
            'h1': r1(max(muestras)),
            'color': orto.color(p['rings']),
        }
        if huecos:
            ed['huecos'] = [plano(h) for h in huecos]
        if p.get('sotanos'):
            ed['sotanos'] = p['sotanos']
        for k in ('uso', 'estado', 'ano', 'fuente', 'tipoOsm'):
            if p.get(k):
                ed[k] = p[k]
        if especial:
            ed['especial'] = especial
        edificios.append(ed)
    return edificios


def plantar_arboles(orto, casco, partes, zonas, cauces):
    """Devuelve los árboles y las piscinas, que respeta allanar_pistas()."""
    bosques = [list(zip(z_['p'][0::2], z_['p'][1::2])) for z_ in zonas if z_['tipo'] == 'bosque']
    piscinas = [anillo(z_) for z_ in zonas if z_['tipo'] == 'piscina']
    recintos = [anillo(z_) for z_ in zonas if z_['tipo'] == 'deporte'
                and any(dentro((sum(q[0] for q in pz) / len(pz), sum(q[1] for q in pz) / len(pz)), anillo(z_)) for pz in piscinas)]
    cespedes = [anillo(z_) for z_ in zonas if z_['tipo'] == 'verde'] + recintos
    cipresales = [anillo(z_) for z_ in zonas if z_['tipo'] == 'cementerio']
    arbs = arboles(orto, casco, [p['rings'][0] for p in partes], bosques, cauces, cespedes, recintos, cipresales)
    print(f"Árboles: {len(arbs)} ({sum(a[3] == 3 for a in arbs)} cipreses)")
    return arbs, piscinas


def levantar_tapias(proy, calles, edificios, zonas):
    tap = tapias(calles, edificios, zonas)
    cer_tapias, cer_mallas = cerramientos(proy, edificios, tap, zonas)
    print(f"Cerramientos: {len(cer_tapias)} tapias ({sum(math.dist(t[k:k + 2], t[k + 2:k + 4]) for t in cer_tapias for k in range(0, len(t) - 2, 2)):.0f} m), "
          f"{len(cer_mallas)} vallas de malla ({sum(math.dist(t[k:k + 2], t[k + 2:k + 4]) for t in cer_mallas for k in range(0, len(t) - 2, 2)):.0f} m)")
    tap += cer_tapias
    tap, tipos_tapia = retocar_cerramientos(tap, cer_mallas)
    print(f"Tapias: {len(tap)} tramos, {sum(math.dist(t[k:k + 2], t[k + 2:k + 4]) for t in tap for k in range(0, len(t) - 2, 2)):.0f} m")
    return tap, tipos_tapia


def aplicar_fachadas(edificios, proy):
    """Añade las fachadas a `edificios` y guarda las cámaras en data/raw."""
    camaras = fachadas(edificios, proy)
    with open(os.path.join(RAW, 'fachadas-camaras.json'), 'w') as f:
        json.dump(camaras, f)
    return camaras


def allanar_pistas(casco, zonas, piscinas):
    """Aplana en `casco` las pistas deportivas rectangulares sin piscina dentro."""
    for z_ in zonas:
        if z_['tipo'] != 'deporte' or len(z_['p']) != 8:
            continue
        r = anillo(z_)
        if any(dentro((sum(q[0] for q in pz) / len(pz), sum(q[1] for q in pz) / len(pz)), r) for pz in piscinas):
            continue
        cx, cz = sum(q[0] for q in r) / 4, sum(q[1] for q in r) / 4
        nivel = sum(muestrear(casco, *q) for q in r + [(cx, cz)]) / 5
        g = casco
        for j in range(g['nz']):
            for i in range(g['nx']):
                x, z = g['x0'] + i * g['paso'], g['z0'] + j * g['paso']
                if abs(x - cx) > 40 or abs(z - cz) > 40:
                    continue
                dd = 0 if dentro((x, z), r) else min(dist_seg((x, z), r[k], r[(k + 1) % 4]) for k in range(4))
                if dd < 5:
                    w = 1 if dd <= 1 else 1 - (dd - 1) / 4
                    g['v'][j * g['nx'] + i] += (nivel - g['v'][j * g['nx'] + i]) * w


def escribir_terreno(orto, casco, entorno, partes):
    """Escribe terreno.bin y devuelve sus metadatos y contenido."""
    os.makedirs(OUT, exist_ok=True)
    bin_ = bytearray()
    meta = {}
    for nombre, gr in (('casco', casco), ('entorno', entorno)):
        meta[nombre] = {'x0': r1(gr['x0']), 'z0': r1(gr['z0']), 'paso': gr['paso'],
                        'nx': gr['nx'], 'nz': gr['nz'], 'offset': len(bin_)}
        bin_ += empaquetar_cotas(nombre, gr['v'])
    meta['colorCasco'] = len(bin_)
    bin_ += color_suelo(orto, casco, [p['rings'][0] for p in partes])
    escribir_atomico(os.path.join(OUT, 'terreno.bin'), bin_)
    return meta, bin_


def escribir_escena(doc):
    ruta = os.path.join(OUT, 'pueblo.json')
    escribir_atomico(ruta, json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode('utf-8'))
    return ruta


def main():
    osm, proy, lat0, lon0 = cargar_entrada()
    casco, entorno, alt0, altura = preparar_relieve(proy)
    orto, partes, odx, odz = preparar_partes(proy, osm)
    edificios = construir_edificios(osm, proy, partes, altura, orto)
    calles, cauces, zonas, pois = clasificar_osm(osm, proy, partes, altura)
    pois = completar_pois(proy, altura, pois, zonas)
    arbs, piscinas = plantar_arboles(orto, casco, partes, zonas, cauces)
    tap, tipos_tapia = levantar_tapias(proy, calles, edificios, zonas)
    camaras = aplicar_fachadas(edificios, proy)
    allanar_pistas(casco, zonas, piscinas)
    meta, bin_ = escribir_terreno(orto, casco, entorno, partes)
    doc = montar_documento(lat0=lat0, lon0=lon0, alt0=alt0, proy=proy, casco=casco, meta=meta, odx=odx, odz=odz,
                           edificios=edificios, calles=calles, cauces=cauces, zonas=zonas, pois=pois,
                           arbs=arbs, tap=tap, tipos_tapia=tipos_tapia)
    ruta = escribir_escena(doc)
    imprimir_resumen(lat0=lat0, lon0=lon0, alt0=alt0, casco=casco, entorno=entorno, edificios=edificios,
                     camaras=camaras, calles=calles, cauces=cauces, zonas=zonas, pois=pois, ruta=ruta, bin_=bin_)


if __name__ == '__main__':
    main()
