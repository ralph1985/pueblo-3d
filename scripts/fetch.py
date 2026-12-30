import http.client
from hashlib import file_digest, sha256
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

from atomic_write import escribir_atomico
from pueblo import carpeta_pueblo

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARPETA = carpeta_pueblo(RAIZ)
RAW = os.path.join(CARPETA, 'data', 'raw')
UA = 'pueblo3d/0.1'

with open(os.path.join(CARPETA, 'config.json'), encoding='utf-8') as f:
    CONFIG = json.load(f)
S, N, W, E = (CONFIG.get('casco', {}).get(k) for k in ('sur', 'norte', 'oeste', 'este'))
MS, MN, MW, ME = (CONFIG.get('entorno', {}).get(k) for k in ('sur', 'norte', 'oeste', 'este'))
ZONA = {k: CONFIG.get(k) for k in ('nombre', 'casco', 'entorno')}
MANIFIESTO = os.path.join(RAW, 'descargas.json')
ARCHIVOS = ('catastro_partes.gml', 'catastro_edificios.gml', 'catastro_parcelas.gml',
            'mdt5.asc', 'mdt25.asc', 'orto.jpg', 'osm.json')
LIMITE_RESPUESTA = 24 * 1024 * 1024

OVERPASS = [
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
]


def pedir(url, validar, datos=None, intentos=4, espera=5, timeout=180):
    ultimo = None
    for i in range(intentos):
        pausa = espera * (i + 1)
        try:
            req = urllib.request.Request(url, data=datos, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=timeout) as r:
                contenido = r.read(LIMITE_RESPUESTA + 1)
            if len(contenido) > LIMITE_RESPUESTA:
                raise ValueError('respuesta mayor de 24 MiB')
            return validar(contenido)
        except urllib.error.HTTPError as ex:
            if ex.code not in (408, 425, 429) and not 500 <= ex.code <= 599:
                raise
            ultimo = ex
            retry_after = ex.headers.get('Retry-After')
            if retry_after:
                try:
                    segundos = (int(retry_after) if retry_after.isdecimal() else
                                (parsedate_to_datetime(retry_after) - datetime.now(timezone.utc)).total_seconds())
                    pausa = max(pausa, segundos)
                except (TypeError, ValueError, OverflowError):
                    pass
        except (OSError, http.client.HTTPException, ValueError, ET.ParseError) as ex:
            ultimo = ex
        if i + 1 == intentos or pausa > 60:
            break
        print(f'  fallo ({ultimo}); reintento en {pausa:.0f} s', file=sys.stderr)
        time.sleep(pausa)
    raise RuntimeError(f'No se pudo descargar {url[:120]}…: {ultimo}')


def escribir(ruta, contenido):
    escribir_atomico(ruta, contenido)


def leer_manifiesto():
    try:
        with open(MANIFIESTO, encoding='utf-8') as f:
            meta = json.load(f)
        if isinstance(meta, dict) and meta.get('zona') == ZONA and isinstance(meta.get('archivos'), dict):
            return meta['archivos']
    except (OSError, ValueError):
        pass
    return {}


def guardar_manifiesto(archivos):
    meta = {'zona': ZONA, 'archivos': archivos}
    escribir(MANIFIESTO, (json.dumps(meta, ensure_ascii=False, indent=2) + '\n').encode())


def comprobar_archivo(archivos, nombre):
    ruta = os.path.join(RAW, nombre)
    entrada = archivos.get(nombre)
    if not isinstance(entrada, dict) or not os.path.isfile(ruta):
        return False
    huella = entrada.get('sha256')
    if (not isinstance(huella, str) or re.fullmatch(r'[0-9a-f]{64}', huella) is None
            or type(entrada.get('bytes')) is not int):
        return False
    try:
        with open(ruta, 'rb') as archivo:
            return (os.fstat(archivo.fileno()).st_size == entrada['bytes']
                    and file_digest(archivo, 'sha256').hexdigest() == huella)
    except OSError:
        return False


def verificar_descargas():
    verificar_configuracion()
    archivos = leer_manifiesto()
    faltan = [nombre for nombre in ARCHIVOS if not comprobar_archivo(archivos, nombre)]
    if faltan:
        raise SystemExit('Ejecuta python3 scripts/fetch.py para preparar esta zona. Faltan: ' + ', '.join(faltan))


def guardar(nombre, contenido, fuente):
    escribir(os.path.join(RAW, nombre), contenido)
    archivos = leer_manifiesto()
    archivos[nombre] = {'fuente': fuente, 'descargaUtc': datetime.now(timezone.utc).isoformat(timespec='seconds'),
                        'bytes': len(contenido), 'sha256': sha256(contenido).hexdigest()}
    guardar_manifiesto(archivos)
    print(f'  → {nombre} ({len(contenido) / 1024:.0f} KB)')


def hace_falta(nombre, force):
    if not force and comprobar_archivo(leer_manifiesto(), nombre):
        print(f'{nombre}: ya existe para esta zona')
        return False
    print(f'{nombre}: descargando…')
    return True


def catastro(tipo, nombre, force, nx=2, ny=2, servicio='BU'):
    if not hace_falta(nombre, force):
        return
    miembros = {}
    fuente = f'https://ovc.catastro.meh.es/INSPIRE/wfs{servicio}.aspx'

    def validar(contenido):
        raiz = ET.fromstring(contenido)
        if raiz.tag.rsplit('}', 1)[-1] != 'FeatureCollection':
            raise ValueError(f'Catastro no devolvió una FeatureCollection: {contenido[:220]!r}')
        devueltos = raiz.get('numberReturned', '')
        encontrados = raiz.get('numberMatched', '')
        if devueltos.isdecimal() and encontrados.isdecimal() and int(devueltos) < int(encontrados):
            raise ValueError(f'Tesela truncada por Catastro: {devueltos}/{encontrados}')
        return contenido.decode('iso-8859-1')
    for j in range(ny):
        for i in range(nx):
            s = S + (N - S) * j / ny
            n = S + (N - S) * (j + 1) / ny
            w = W + (E - W) * i / nx
            e = W + (E - W) * (i + 1) / nx
            url = (f'{fuente}?service=WFS&version=2.0.0'
                   f'&request=GetFeature&typeNames={servicio}:{tipo}&srsName=EPSG::4326'
                   f'&bbox={s:.5f},{w:.5f},{n:.5f},{e:.5f}')
            txt = pedir(url, validar)
            trozos = re.findall(r'<gml:featureMember>.*?</gml:featureMember>|<member>.*?</member>', txt, re.S)
            for t in trozos:
                gid = re.search(r'gml:id="([^"]+)"', t).group(1)
                miembros[gid] = t
            print(f'  tesela {i},{j}: {len(trozos)} elementos')
    raiz = 'gml:FeatureCollection' if '<gml:FeatureCollection' in txt else 'FeatureCollection'
    cab = txt[:txt.find('>', txt.find('<' + raiz)) + 1]
    gml = cab + '\n' + '\n'.join(miembros.values()) + f'\n</{raiz}>\n'
    print(f'  {len(miembros)} elementos únicos')
    guardar(nombre, gml.encode('iso-8859-1'), fuente)


def mdt(cobertura, bbox, nombre, force):
    if not hace_falta(nombre, force):
        return
    s, n, w, e = bbox
    fuente = 'https://servicios.idee.es/wcs-inspire/mdt'
    url = (f'{fuente}?SERVICE=WCS&REQUEST=GetCoverage&VERSION=2.0.1'
           f'&COVERAGEID={cobertura}&SUBSET=Lat({s},{n})&SUBSET=Long({w},{e})&FORMAT=ArcGrid')

    def validar(contenido):
        _, marca, rejilla = contenido.partition(b'ncols')
        if not marca:
            raise ValueError(f'El WCS no devolvió ArcGrid: {contenido[:220]!r}')
        return (marca + rejilla.split(b'--wcs', 1)[0]).strip() + b'\n'

    guardar(nombre, pedir(url, validar), fuente)


def ortofoto(nombre, force, ancho=2800):
    if not hace_falta(nombre, force):
        return
    import math
    lat0 = (S + N) / 2
    alto = round(ancho * (N - S) * 110574 / ((E - W) * 111320 * math.cos(math.radians(lat0))))
    fuente = 'https://www.ign.es/wms-inspire/pnoa-ma'
    url = (f'{fuente}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap'
           '&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=EPSG:4326'
           f'&BBOX={S},{W},{N},{E}&WIDTH={ancho}&HEIGHT={alto}&FORMAT=image/jpeg')
    def validar(contenido):
        if not contenido.startswith(b'\xff\xd8') or not contenido.endswith(b'\xff\xd9'):
            raise ValueError(f'El WMS no devolvió un JPEG completo: {contenido[:220]!r}')
        return contenido

    guardar(nombre, pedir(url, validar, timeout=300), fuente)


def osm(nombre, force):
    if not hace_falta(nombre, force):
        return
    bb = f'{S},{W},{N},{E}'
    q = f"""[out:json][timeout:120];
(
  way["highway"]({bb});
  nwr["landuse"]({bb});
  nwr["natural"]({bb});
  nwr["leisure"]({bb});
  way["waterway"]({bb});
  nwr["amenity"]({bb});
  nwr["place"]({bb});
  nwr["tourism"]({bb});
  nwr["historic"]({bb});
  nwr["building"]({bb});
);
out geom;"""
    datos = urllib.parse.urlencode({'data': q}).encode()
    def validar(contenido):
        j = json.loads(contenido)
        if not isinstance(j, dict) or j.get('remark') or not j.get('elements'):
            raise ValueError('respuesta Overpass vacía o incompleta')
        return contenido

    ultimo = None
    for srv in OVERPASS:
        print(f'  Overpass: {srv}')
        try:
            r = pedir(srv, validar, datos, intentos=1, timeout=150)
        except (OSError, RuntimeError) as ex:
            ultimo = ex
            print(f'  fallo: {ex}', file=sys.stderr)
        else:
            guardar(nombre, r, srv)
            return
    raise RuntimeError(f'Ningún servidor Overpass respondió: {ultimo}')


def main():
    verificar_configuracion()
    force = '--force' in sys.argv
    os.makedirs(RAW, exist_ok=True)
    if force:
        guardar_manifiesto({})
    catastro('BuildingPart', 'catastro_partes.gml', force)
    catastro('Building', 'catastro_edificios.gml', force)
    catastro('CadastralParcel', 'catastro_parcelas.gml', force, 5, 5, servicio='CP')
    mdt('Elevacion4258_5', (S, N, W, E), 'mdt5.asc', force)
    mdt('Elevacion4258_25', (MS, MN, MW, ME), 'mdt25.asc', force)
    ortofoto('orto.jpg', force)
    osm('osm.json', force)
    print('Listo.')


def verificar_configuracion():
    from validate_data import validar_configuracion
    if not validar_configuracion(CONFIG):
        raise SystemExit('El municipio necesita límites geográficos verificados antes de generar.')


if __name__ == '__main__':
    main()
