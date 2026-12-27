"""Genera una escena sintética con build.main() y la pasa por validate_data.py.

Lo usa recorrido-offline.test.mjs. Copia scripts/*.py a un directorio temporal,
así que config.json, data/raw y public/data salen de allí sin parchear rutas.

Uso: python3 productor_escena.py DIRECTORIO [--orto-real]
"""
import json
from pathlib import Path
import shutil
import subprocess
import sys
import types

SCRIPTS = Path(__file__).resolve().parents[2] / 'scripts'
LAT, LON = 40.0, -2.0
# Metros por grado WGS84 a 40°, calculados aparte de la serie que usa build.py.
MLAT, MLON = 111035.0, 85394.0
CONFIG = {
    'id': 'demo', 'nombre': 'Demo', 'estado': 'listo', 'descripcion': 'Escena sintética',
    'casco': {'sur': 39.9995, 'norte': 40.0005, 'oeste': -2.0006, 'este': -1.9994},
    'entorno': {'sur': 39.998, 'norte': 40.002, 'oeste': -2.0025, 'este': -1.9975},
    'origen': {'lat': LAT, 'lon': LON},
}
# Posiciones en metros de escena: x al este, z al sur.
EXTERIOR = [(10, -20), (26, -20), (26, -8), (10, -8)]
HUECO = [(15, -17), (21, -17), (21, -13), (15, -13)]
CALLE = [(-80, 10), (30, 10)]
FUENTE = (-20, -15)
INICIO = (5, 12)


def geo(x, z):
    return LAT - z / MLAT, LON + x / MLON


def cota(lat, lon):
    """Plano inclinado: sube 0,1 m por metro al este y 0,2 m por metro al norte."""
    return 900 + 0.1 * (lon - LON) * MLON + 0.2 * (lat - LAT) * MLAT


def asc(semi, celda):
    n = round(2 * semi / celda)
    filas = [' '.join(f'{cota(LAT + semi - (j + .5) * celda, LON - semi + (i + .5) * celda):.4f}'
                      for i in range(n)) for j in range(n)]
    cabecera = f'ncols {n}\nnrows {n}\nxllcorner {LON - semi}\nyllcorner {LAT - semi}\ncellsize {celda}\n'
    return (cabecera + '\n'.join(filas) + '\n').encode()


def pos_list(anillo):
    return ' '.join('%.8f %.8f' % geo(*p) for p in anillo + anillo[:1])


def gml(*miembros):
    cuerpo = ''.join(f'<gml:featureMember>{m}</gml:featureMember>' for m in miembros)
    return f'<gml:FeatureCollection>{cuerpo}</gml:FeatureCollection>'.encode('iso-8859-1')


def insumos():
    parte = ('<bu:localId>DEMO_part1</bu:localId>'
             '<bu:numberOfFloorsAboveGround>2</bu:numberOfFloorsAboveGround>'
             '<gml:PolygonPatch>'
             f'<gml:exterior><gml:posList>{pos_list(EXTERIOR)}</gml:posList></gml:exterior>'
             f'<gml:interior><gml:posList>{pos_list(HUECO)}</gml:posList></gml:interior>'
             '</gml:PolygonPatch>')
    edificio = '<bu:localId>DEMO</bu:localId><bu:currentUse>1_residential</bu:currentUse>'
    punto = lambda p: dict(zip(('lat', 'lon'), geo(*p)))
    osm = {'elements': [
        {'type': 'way', 'id': 1, 'tags': {'highway': 'residential', 'name': 'Calle Demo'},
         'geometry': [punto(p) for p in CALLE]},
        {'type': 'node', 'id': 2, 'tags': {'amenity': 'fountain', 'name': 'Fuente Demo'}, **punto(FUENTE)},
    ]}
    return {
        'catastro_partes.gml': gml(parte),
        'catastro_edificios.gml': gml(edificio),
        'catastro_parcelas.gml': gml(),
        'mdt5.asc': asc(0.0012, 0.00005),
        'mdt25.asc': asc(0.003, 0.00025),
        'osm.json': json.dumps(osm).encode(),
    }


def ortofoto(ruta):
    """Suelo pardo y un tejado rojo con patio sobre la huella del edificio."""
    from PIL import Image, ImageDraw
    c = CONFIG['casco']
    ancho, alto = 400, 434
    im = Image.new('RGB', (ancho, alto), (150, 120, 90))
    dibujo = ImageDraw.Draw(im)
    for anillo, color in ((EXTERIOR, (170, 60, 40)), (HUECO, (150, 120, 90))):
        dibujo.polygon([((lon - c['oeste']) / (c['este'] - c['oeste']) * ancho,
                         (c['norte'] - lat) / (c['norte'] - c['sur']) * alto)
                        for lat, lon in (geo(*p) for p in anillo)], fill=color)
    im.save(ruta, quality=95)


def sin_pillow(build):
    """Sustituye solo las tres piezas de build.py que leen la ortofoto."""
    class Orto:
        def __init__(self, ruta, proy):
            pass

        def estimar_desfase(self, anillos):
            return 0.0, 0.0, 1.0

        def color(self, rings):
            return None

    def color_suelo(orto, casco, anillos):
        return bytes(i % 251 for i in range(casco['nx'] * casco['nz'] * 3))

    for nombre, doble in (('Orto', Orto), ('color_suelo', color_suelo), ('arboles', lambda *a: [])):
        if not hasattr(build, nombre):
            raise SystemExit(f'build.py ya no define {nombre}: revisa los dobles del recorrido offline')
        setattr(build, nombre, doble)


def main():
    raiz, real = Path(sys.argv[1]), '--orto-real' in sys.argv[2:]
    (raiz / 'scripts').mkdir()
    (raiz / 'data' / 'raw').mkdir(parents=True)
    # Solo el código: las fichas y retoques municipales (scripts/*.json) quedan fuera.
    for script in SCRIPTS.glob('*.py'):
        shutil.copy(script, raiz / 'scripts')
    inicio = dict(zip(('lat', 'lon'), geo(*INICIO)), rumbo=90)
    (raiz / 'config.json').write_text(json.dumps({**CONFIG, 'inicio': inicio}), encoding='utf-8')
    sys.path.insert(0, str(raiz / 'scripts'))
    sys.dont_write_bytecode = True

    import fetch
    archivos = insumos()
    if real:
        ortofoto(raiz / 'orto.jpg')
        archivos['orto.jpg'] = (raiz / 'orto.jpg').read_bytes()
    else:
        archivos['orto.jpg'] = b'sin ortofoto'
        # build.py importa estos tres nombres; cualquier otro uso de Pillow falla.
        pil = types.ModuleType('PIL')
        pil.Image = pil.ImageDraw = pil.ImageFilter = object()
        sys.modules['PIL'] = pil
    for nombre, contenido in archivos.items():
        fetch.guardar(nombre, contenido, 'sintético')

    import build
    if not real:
        sin_pillow(build)
    build.main()
    subprocess.run([sys.executable, raiz / 'scripts' / 'validate_data.py', '--require-ready'], check=True)


if __name__ == '__main__':
    main()
