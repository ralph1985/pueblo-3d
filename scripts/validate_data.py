"""Comprueba la configuración y los resultados GIS sin acceder a la red."""
import argparse
import json
import math
import re
from pathlib import Path

from pueblo import carpeta_pueblo

RAIZ = Path(__file__).resolve().parents[1]
COORDENADAS = ('sur', 'norte', 'oeste', 'este')
CAMPOS_GEOGRAFICOS = ('casco', 'entorno', 'origen', 'inicio', 'puntosInteres', 'nombresOsm')


def exigir(condicion, mensaje):
    if not condicion:
        raise ValueError(mensaje)


def numero(valor):
    return isinstance(valor, (int, float)) and not isinstance(valor, bool) and math.isfinite(valor)


def contiene(zona, lat, lon):
    return (numero(lat) and numero(lon) and zona['sur'] <= lat <= zona['norte']
            and zona['oeste'] <= lon <= zona['este'])


def validar_configuracion(config):
    exigir(re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', config.get('id', '')), 'Identificador municipal inválido')
    for campo in ('nombre', 'descripcion'):
        exigir(isinstance(config.get(campo), str) and config[campo].strip(), f'Falta {campo}')
    exigir(config.get('estado') in ('pendiente', 'listo'), 'Estado municipal inválido')
    if config['estado'] == 'pendiente':
        exigir(not any(c in config for c in CAMPOS_GEOGRAFICOS), 'Una configuración pendiente no admite datos provisionales')
        return False

    exigir(config['id'] != 'common', 'El motor compartido no es un municipio')
    for nombre in ('casco', 'entorno'):
        zona = config[nombre]
        exigir(all(numero(zona.get(k)) for k in COORDENADAS), f'Coordenadas inválidas del {nombre}')
        exigir(-90 <= zona['sur'] < zona['norte'] <= 90 and -180 <= zona['oeste'] < zona['este'] <= 180,
               f'Recuadro inválido del {nombre}')
    c, e = config['casco'], config['entorno']
    exigir(contiene(e, c['sur'], c['oeste']) and contiene(e, c['norte'], c['este']),
           'El entorno debe contener el casco')
    for campo in ('origen', 'inicio'):
        if campo in config:
            p = config[campo]
            exigir(contiene(c, p.get('lat'), p.get('lon')), f'{campo} fuera del casco')
    if 'inicio' in config:
        rumbo = config['inicio'].get('rumbo')
        exigir(numero(rumbo) and 0 <= rumbo < 360, 'Rumbo inicial inválido')
    for p in config.get('puntosInteres', []):
        exigir(contiene(c, p.get('lat'), p.get('lon')), f'Punto fuera del casco: {p.get("nombre")}')
        if 'contorno' in p:
            exigir(len(p['contorno']) == 4 and all(contiene(c, *q) for q in p['contorno']),
                   f'Contorno de piscina inválido: {p.get("nombre")}')
    return True


def validar_terreno(meta, datos):
    exigir(isinstance(meta, dict), 'Metadatos de terreno inválidos')
    offset = 0
    for nombre, paso in (('casco', 5), ('entorno', 25)):
        rejilla = meta[nombre]
        exigir(numero(rejilla['offset']) and rejilla['offset'] == offset and rejilla['paso'] == paso, f'Offset o paso inválido en {nombre}')
        exigir(all(type(rejilla.get(k)) is int and rejilla[k] >= 2 for k in ('nx', 'nz')),
               f'Dimensiones inválidas en {nombre}')
        exigir(nombre != 'entorno' or min(rejilla['nx'], rejilla['nz']) >= 3,
               'Dimensiones insuficientes para la rejilla de entorno con salto 2')
        exigir(all(numero(rejilla.get(k)) for k in ('x0', 'z0')), f'Origen de rejilla inválido en {nombre}')
        longitud = rejilla['nx'] * rejilla['nz'] * 2
        exigir(offset + longitud <= len(datos), f'Rejilla truncada en {nombre}')
        offset += longitud
    if 'colorCasco' in meta:
        exigir(meta['colorCasco'] == offset, 'Offset inválido de la rejilla de color')
        offset += meta['casco']['nx'] * meta['casco']['nz'] * 3
    exigir(len(datos) == offset, 'La longitud del terreno no coincide con sus rejillas')


def validar_escenario(config, doc, binario):
    exigir(isinstance(doc, dict), 'Documento de escena inválido')
    exigir('version' not in doc or (numero(doc['version']) and doc['version'] == 1),
           'Versión de escena no compatible')
    origen = doc['origen']
    exigir(origen['nombre'] == config['nombre'], 'El JSON corresponde a otro municipio')
    c = config['casco']
    punto = config.get('origen', {'lat': (c['sur'] + c['norte']) / 2, 'lon': (c['oeste'] + c['este']) / 2})
    for eje in ('lat', 'lon'):
        exigir(numero(origen.get(eje)) and origen[eje] == round(punto[eje], 6), 'El origen del JSON difiere de la configuración')
    exigir(numero(origen.get('alt')), 'Altitud de origen inválida')
    metros = doc['metrosPorGrado']
    exigir(all(numero(metros.get(eje)) and metros[eje] > 0 for eje in ('lat', 'lon')), 'Escala inválida')

    def dentro_casco(x, z):
        return (numero(x) and numero(z)
                and (c['oeste'] - origen['lon']) * metros['lon'] - 0.1 <= x <= (c['este'] - origen['lon']) * metros['lon'] + 0.1
                and (origen['lat'] - c['norte']) * metros['lat'] - 0.1 <= z <= (origen['lat'] - c['sur']) * metros['lat'] + 0.1)

    for clave, longitud, paso in (('edificios', 6, 2), ('calles', 6, 3), ('cauces', 6, 3), ('zonas', 6, 2)):
        exigir(isinstance(doc[clave], list), f'Colección inválida: {clave}')
        for elemento in doc[clave]:
            pts = elemento['p']
            exigir(len(pts) >= longitud and len(pts) % paso == 0 and all(numero(v) for v in pts),
                   f'Geometría inválida en {clave}')
            if clave in ('calles', 'cauces'):
                exigir(all(dentro_casco(x, z) for x, z in zip(pts[::3], pts[2::3])),
                       f'Tramo fuera del casco en {clave}')
            if clave in ('edificios', 'zonas'):
                huecos = elemento.get('huecos', [])
                exigir(isinstance(huecos, list) and all(
                    isinstance(h, list) and len(h) >= 6 and len(h) % 2 == 0 and all(numero(v) for v in h)
                    for h in huecos), f'Huecos inválidos en {clave}')
            if clave == 'edificios':
                exigir(isinstance(elemento.get('id'), str), 'Identificador de edificio inválido')
                exigir(numero(elemento.get('h0')) and numero(elemento.get('h1')),
                       'Alturas inválidas en edificios')
    exigir(doc['edificios'] and doc['calles'], 'Faltan edificios o calles')
    exigir(isinstance(doc['pois'], list), 'Puntos de interés inválidos')
    for poi in doc['pois']:
        exigir(isinstance(poi, dict) and isinstance(poi.get('nombre'), str) and numero(poi.get('y')),
               'Punto de interés inválido')
        exigir(dentro_casco(poi.get('x'), poi.get('z')), f'Punto de interés fuera del casco: {poi.get("nombre")}')
    if 'inicio' in config:
        inicio = doc['inicio']
        exigir(dentro_casco(inicio.get('x'), inicio.get('z')) and inicio.get('rumbo') == config['inicio']['rumbo'],
               'La aparición difiere de la configuración')
    atribucion = doc['attribution']
    fuentes = atribucion['fuentes']
    exigir(isinstance(atribucion.get('texto'), str) and isinstance(fuentes, list) and all(
        isinstance(f, dict) and all(isinstance(f.get(k), str) for k in ('nombre', 'licencia', 'url'))
        for f in fuentes), 'Atribuciones inválidas')
    exigir(all(any(nombre in f['nombre'] for f in fuentes) for nombre in ('Catastro', 'IGN', 'OpenStreetMap')),
           'Faltan atribuciones cartográficas')
    validar_terreno(doc['terreno'], binario)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--require-ready', action='store_true', help='Requiere un escenario completo')
    args = parser.parse_args()
    try:
        carpeta = Path(carpeta_pueblo(str(RAIZ)))
        config = json.loads((carpeta / 'config.json').read_text(encoding='utf-8'))
        listo = validar_configuracion(config)
        json_path = carpeta / 'public/data/pueblo.json'
        bin_path = carpeta / 'public/data/terreno.bin'
        if listo:
            validar_escenario(config, json.loads(json_path.read_text(encoding='utf-8')), bin_path.read_bytes())
        else:
            exigir(not args.require_ready, 'El escenario aún no está listo')
            exigir(not json_path.exists() and not bin_path.exists(), 'Un municipio pendiente no puede contener datos de escena')
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, f'Datos inválidos: {error}\n')
    print(f'{config["nombre"]}: ' + ('datos verificados' if listo else 'pendiente, sin datos de escena'))


if __name__ == '__main__':
    main()
