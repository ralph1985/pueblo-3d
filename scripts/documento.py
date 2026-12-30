"""Contenido de pueblo.json y resumen por consola."""
import json
import os

from fetch import CONFIG
from geometria import r1
from muros import CERRAMIENTOS
from pueblo import ruta_retoque
from rejillas import PASO_CASCO, PASO_ENTORNO, en_rejilla

MOBILIARIO = ruta_retoque('mobiliario.json')


def montar_documento(*, lat0, lon0, alt0, proy, casco, meta, odx, odz, edificios, calles, cauces,
                     zonas, pois, arbs, tap, tipos_tapia):
    """Documento v1 de pueblo.json."""
    doc = {
        'version': 1,
        'convenio': ('x = metros al este, y = metros de altura, z = metros al sur (Three.js, '
                     'dextrógiro, y arriba). Origen en config.json (o el centro de la zona); alturas relativas a la cota del terreno en el origen '
                     '(altitud = y + origen.alt). Polígonos como [x0,z0,x1,z1,…] sin repetir el '
                     'primer punto; exterior antihorario visto desde arriba con el norte arriba, '
                     'huecos en sentido horario. Polilíneas de calles y cauces como '
                     '[x0,y0,z0,x1,y1,z1,…].'),
        'origen': {'lat': lat0, 'lon': lon0, 'alt': alt0,
                   'nombre': CONFIG.get('nombre', 'Pueblo')},
        'metrosPorGrado': {'lat': round(proy.mlat, 3), 'lon': round(proy.mlon, 3)},
        'terreno': {
            'archivo': 'terreno.bin',
            'formato': ('Int16 little-endian, decímetros relativos a origen.alt. Por rejilla, '
                        'nz filas de norte a sur (z creciente) con nx valores de oeste a este '
                        '(x creciente); el valor [j*nx+i] está en (x0+i*paso, z0+j*paso). '
                        'offset en bytes.'),
            **meta,
        },
        'orto': {'desfase': {'dx': odx, 'dz': odz},
                 'nota': ('Desplazamiento medio (m) de los tejados de la PNOA respecto a las '
                          'plantas del Catastro; sumarlo a x,z para caer sobre la foto.')},
        'edificios': edificios,
        'calles': calles,
        'cauces': cauces,
        'zonas': zonas,
        'pois': pois,
        'arboles': arbs,
        'tapias': tap,
        'tapiaTipos': tipos_tapia,
        'sinContencion': [r['en'] + [r.get('r', 5)] for r in (json.load(open(CERRAMIENTOS)) if os.path.exists(CERRAMIENTOS) else [])
                          if r.get('contencion') is False],
        'mobiliario': json.load(open(MOBILIARIO)) if os.path.exists(MOBILIARIO) else [],
        'attribution': {
            'texto': ('Edificios: © Dirección General del Catastro. Relieve (MDT05, MDT25) y '
                      'ortofoto PNOA: © Instituto Geográfico Nacional, CC BY 4.0 (scne.es). '
                      'Calles, nombres y usos del suelo: © colaboradores de OpenStreetMap, '
                      'ODbL (openstreetmap.org/copyright).'),
            'fuentes': [
                {'nombre': 'Dirección General del Catastro (INSPIRE BU)',
                 'licencia': 'Uso libre citando la fuente', 'url': 'https://www.catastro.hacienda.gob.es'},
                {'nombre': 'IGN · MDT05 / MDT25 y PNOA máxima actualidad',
                 'licencia': 'CC BY 4.0', 'url': 'https://www.scne.es'},
                {'nombre': 'OpenStreetMap', 'licencia': 'ODbL 1.0',
                 'url': 'https://www.openstreetmap.org/copyright'},
                *CONFIG.get('creditos', []),
            ],
        },
    }
    if inicio := CONFIG.get('inicio'):
        x, z = proy.xz(inicio['lat'], inicio['lon'])
        if not en_rejilla(casco, x, z):
            raise ValueError('El punto de aparición debe estar dentro de la rejilla del casco')
        doc['inicio'] = {'x': r1(x), 'z': r1(z), 'rumbo': inicio['rumbo']}
    return doc


def imprimir_resumen(*, lat0, lon0, alt0, casco, entorno, edificios, camaras, calles, cauces, zonas, pois,
                     ruta, bin_):
    from collections import Counter
    pl = Counter(ed['plantas'] for ed in edificios)
    print(f'Origen: {lat0}, {lon0} a {alt0} m')
    print(f'Edificios (partes): {len(edificios)}  plantas: {dict(sorted(pl.items(), key=str))}')
    print(f"Fachadas: {sum(1 for e in edificios if e.get('fachada'))} edificios con ficha, "
          f"{sum(1 for c in camaras if c['frente'])}/{len(camaras)} fotos con pared")
    print(f"Especiales: {Counter(ed.get('especial') for ed in edificios if ed.get('especial'))}")
    print(f"Sin color: {sum(1 for ed in edificios if not ed['color'])}  "
          f"de OSM: {sum(1 for ed in edificios if ed.get('fuente') == 'osm')}")
    vc = casco['v']
    print(f'Casco: {casco["nx"]}×{casco["nz"]} a {PASO_CASCO} m, cotas {min(vc)+alt0:.1f}–{max(vc)+alt0:.1f} m')
    ve = entorno['v']
    print(f'Entorno: {entorno["nx"]}×{entorno["nz"]} a {PASO_ENTORNO} m, cotas {min(ve)+alt0:.1f}–{max(ve)+alt0:.1f} m')
    print(f"Calles: {len(calles)} ({Counter(c['anchoFuente'] for c in calles)})  cauces: {len(cauces)}  "
          f"zonas: {len(zonas)} {dict(Counter(z['tipo'] for z in zonas))}  pois: {len(pois)}")
    print(f'JSON: {os.path.getsize(ruta)/1024:.0f} KB  binario: {len(bin_)/1024:.0f} KB')
