"""Rasgos de fachada según las fichas municipales y la posición de sus fotos."""
import json
import math
import os

from PIL import Image

from fetch import RAW
from geometria import area, dentro, dist_seg, r1



FICHAS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fachadas.json')
CALLE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'calle.json')


def gps_foto(ruta):
    try:
        g = Image.open(ruta).getexif().get_ifd(0x8825)
    except OSError:
        return None
    if 2 not in g or 4 not in g:
        return None
    gms = lambda v: float(v[0]) + float(v[1]) / 60 + float(v[2]) / 3600
    lat = gms(g[2]) * (1 if g.get(1, 'N') == 'N' else -1)
    lon = gms(g[4]) * (1 if g.get(3, 'E') == 'E' else -1)
    rumbo = float(g[17]) if 17 in g else None
    if rumbo is not None and math.isnan(rumbo):
        rumbo = None
    if math.isnan(lat) or math.isnan(lon) or lat == 0:
        return None
    return lat, lon, rumbo


def en_edificio(p, todos):
    return any(c[0] <= p[0] <= c[2] and c[1] <= p[1] <= c[3] and dentro(p, r) for r, c in todos)


def frente_foto(cam, rumbo, partes_, todos):
    if rumbo is not None:
        a = math.radians(rumbo)
        for _ in range(25):
            if not en_edificio(cam, todos):
                break
            cam = (cam[0] - math.sin(a), cam[1] + math.cos(a))
    partes_ = [(k, ring, [i for i in range(len(ring)) if a_la_calle(ring, i, todos)]) for k, ring in partes_]
    mejor = None
    for desvio in ((0, -6, 6, -12, 12, -20, 20) if rumbo is not None else ()):
        a = math.radians(rumbo + desvio)
        dx, dz = math.sin(a), -math.cos(a)
        for k, ring, lados in partes_:
            sentido = -1 if area(ring) > 0 else 1
            for i in lados:
                (x0, z0), (x1, z1) = ring[i], ring[(i + 1) % len(ring)]
                ex, ez = x1 - x0, z1 - z0
                nx, nz = ez * sentido, -ex * sentido
                if nx * (cam[0] - x0) + nz * (cam[1] - z0) <= 0:
                    continue
                den = dx * ez - dz * ex
                if abs(den) < 1e-9:
                    continue
                t = ((x0 - cam[0]) * ez - (z0 - cam[1]) * ex) / den
                u = ((x0 - cam[0]) * dz - (z0 - cam[1]) * dx) / den
                if t > 0 and 0 <= u <= 1 and t < 80:
                    nota = t + abs(desvio) * 0.6
                    if mejor is None or nota < mejor[0]:
                        mejor = (nota, k, (x0, z0, x1, z1), t, desvio)
        if mejor and desvio == 0:
            break
    if mejor is None:
        for k, ring, lados in partes_:
            sentido = -1 if area(ring) > 0 else 1
            for i in lados:
                (x0, z0), (x1, z1) = ring[i], ring[(i + 1) % len(ring)]
                ex, ez = x1 - x0, z1 - z0
                L = math.hypot(ex, ez)
                if L < 2 or (ez * sentido * (cam[0] - x0) - ex * sentido * (cam[1] - z0)) <= 0:
                    continue
                d = dist_seg(cam, (x0, z0), (x1, z1))
                if d < 40 and (mejor is None or d < mejor[0]):
                    mejor = (d, k, (x0, z0, x1, z1), d, None)
    return mejor and mejor[1:]


def a_la_calle(ring, i, todos):
    (x0, z0), (x1, z1) = ring[i], ring[(i + 1) % len(ring)]
    L = math.hypot(x1 - x0, z1 - z0)
    if L < 1:
        return False
    s = -1 if area(ring) > 0 else 1
    nx, nz = (z1 - z0) / L * s, -(x1 - x0) / L * s
    return not en_edificio(((x0 + x1) / 2 + nx * 0.6, (z0 + z1) / 2 + nz * 0.6), todos)


ZOCALOS = [('burdeos', '#7c2a26'), ('marrón', '#5a3a2a'), ('naranja', '#c8723a'), ('ocre', '#b8925a'),
           ('azul', '#3f62a8'), ('gris', '#8c8a84'), ('rosado', '#c47e70'), ('rojo', '#a8382c'),
           ('terracota', '#b0553c')]


def rasgos(f):
    n = f.get('n', '').lower()
    r = {k: v for k, v in f.items() if k not in ('n', 'h')}

    def tras(*palabras):
        for w in palabras:
            i = n.find(w)
            if i >= 0:
                return n[i:].split(',')[0]
        return ''
    if f.get('z'):
        z = tras('zócalo')
        r['zc'] = 'piedra' if any(w in z for w in ('sillar', 'piedra', 'mamposter')) else \
            next((c for k, c in ZOCALOS if k in z), '#b0553c')
    if f.get('m') == 'x':
        r['pb'] = 2 if ('piedra arriba' in n or 'arriba piedra' in n) else 1
        if 'juntas marcadas' in n or 'juntas pintadas' in n:
            r['pb'], r['pj'] = 2, 1
    if 'recercado' in n or 'marcos' in n:
        rc = tras('recercado', 'marcos')
        r['rc'] = next((c for k, c in [('rojo', '#a8382c'), ('burdeos', '#7c2a26'), ('ocre', '#b8925a'),
                                         ('blanco', '#f2f0ea')] if k in rc), 'piedra')
    if 'esquina' in n and ('sillar' in n or 'piedra' in n):
        r['q'] = 1
    if 'alero de madera' in n or 'canecillo' in n:
        r['al'] = 'madera'
    elif 'ladrillo' in n and ('alero' in n or 'dientes' in n):
        r['al'] = 'ladrillo'
    elif 'alero blanco' in n:
        r['al'] = 'blanco'
    if 'corrido' in n:
        r['bc'] = 1
    if 'mirador de piedra' in n:
        r['mp'] = 1
    elif 'mirador' in n:
        r['mi'] = 1
    if 'chimenea' in n:
        r['ch'] = 1
    if 'reja' in n:
        r['rj'] = 1
    if 'portón' in n or 'portones' in n or 'garaje' in n or 'cochera' in n:
        r['po'] = 'metal' if 'metálic' in n or 'garaje' in n else 'madera'
    if 'terraza' in n:
        r['te'] = 1
    return r


def fachadas(edificios, proy):
    if not os.path.exists(FICHAS):
        return []
    fichas = json.load(open(FICHAS))
    por_ref = {}
    for i, ed in enumerate(edificios):
        if not ed.get('fuente'):
            por_ref.setdefault(ed['id'].split('_')[0], []).append(i)
    todos = []
    for ed in edificios:
        r = list(zip(ed['p'][0::2], ed['p'][1::2]))
        xs, zs = [q[0] for q in r], [q[1] for q in r]
        todos.append((r, (min(xs), min(zs), max(xs), max(zs))))
    camaras = []
    for ref, ficha in fichas.items():
        idx = por_ref.get(ref, [])
        for i in idx:
            edificios[i]['fachada'] = rasgos(ficha)
        g = gps_foto(os.path.join(RAW, 'fachadas', f'{ref}.jpg'))
        if not g or not idx:
            continue
        cam = proy.xz(g[0], g[1])
        partes_ = [(i, list(zip(edificios[i]['p'][0::2], edificios[i]['p'][1::2]))) for i in idx]
        f = frente_foto(cam, g[2], partes_, todos)
        camaras.append({'ref': ref, 'x': r1(cam[0]), 'z': r1(cam[1]), 'rumbo': round(g[2]) if g[2] is not None else None,
                        'frente': [r1(v) for v in f[1]] if f else None,
                        'dist': r1(f[2]) if f else None, 'desvio': f[3] if f else None})
        if f:
            edificios[f[0]]['fachada']['frente'] = [r1(v) for v in f[1]]
            if ficha.get('h'):
                edificios[f[0]]['fachada']['h'] = ficha['h']
    calle = json.load(open(CALLE)) if os.path.exists(CALLE) else {}
    for ed in edificios:
        f = calle.get(ed['id'])
        if f:
            ed['fachada'] = rasgos(f)
            if f.get('h') and f.get('frente'):
                ed['fachada']['h'] = f['h']
    return camaras
