import json
import math
import os
import re
import statistics
import sys

from PIL import Image, ImageDraw, ImageFilter

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(RAIZ, 'data', 'raw')
OUT = os.path.join(RAIZ, 'public', 'data')
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fetch import S, N, W, E, MS, MN, MW, ME, CONFIG, verificar_descargas
from terreno_binario import empaquetar_cotas
from atomic_write import escribir_atomico

PASO_CASCO = 5
PASO_ENTORNO = 25


def r1(v):
    v = round(v, 1)
    return int(v) if v == int(v) else v


def area(pts):
    a = 0.0
    for i in range(len(pts)):
        x1, z1 = pts[i - 1]
        x2, z2 = pts[i]
        a += x1 * (-z2) - x2 * (-z1)
    return a / 2


def centroide(pts):
    a = area(pts)
    if abs(a) < 1e-9:
        return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
    cx = cz = 0.0
    for i in range(len(pts)):
        x1, z1 = pts[i - 1]
        x2, z2 = pts[i]
        c = x1 * (-z2) - x2 * (-z1)
        cx += (x1 + x2) * c
        cz += (z1 + z2) * c
    return (cx / (6 * a), cz / (6 * a))


def dentro(p, pts):
    x, z = p
    d = False
    j = len(pts) - 1
    for i in range(len(pts)):
        xi, zi = pts[i]
        xj, zj = pts[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi:
            d = not d
        j = i
    return d


def dist_seg(p, a, b):
    dx, dz = b[0] - a[0], b[1] - a[1]
    l2 = dx * dx + dz * dz
    t = 0 if l2 == 0 else max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2))
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz)


def recortar_linea(pts, limites):
    """Conserva los tramos dentro del casco, incluidos los segmentos que lo cruzan."""
    x0, z0, x1, z1 = limites
    tramos = []
    actual = []
    for (ax, az), (bx, bz) in zip(pts, pts[1:]):
        dx, dz = bx - ax, bz - az
        if dx == 0 and dz == 0:
            continue
        entra, sale = 0.0, 1.0
        for p, q in ((-dx, ax - x0), (dx, x1 - ax), (-dz, az - z0), (dz, z1 - az)):
            if p < 0:
                entra = max(entra, q / p)
            elif p > 0:
                sale = min(sale, q / p)
            elif q < 0:
                entra, sale = 1.0, 0.0
                break
        if entra >= sale:
            actual = []
            continue
        a = (ax + entra * dx, az + entra * dz)
        b = (bx, bz) if sale == 1 else (ax + sale * dx, az + sale * dz)
        if not actual or actual[-1] != a:
            actual = [a]
            tramos.append(actual)
        actual.append(b)
    return tramos


def simplificar(pts, tol, cerrado):
    if len(pts) < 3:
        return pts

    def dp(seq):
        keep = [False] * len(seq)
        keep[0] = keep[-1] = True
        pila = [(0, len(seq) - 1)]
        while pila:
            i, j = pila.pop()
            dmax, k = 0, -1
            for m in range(i + 1, j):
                d = dist_seg(seq[m], seq[i], seq[j])
                if d > dmax:
                    dmax, k = d, m
            if dmax > tol:
                keep[k] = True
                pila += [(i, k), (k, j)]
        return [p for p, k in zip(seq, keep) if k]

    if not cerrado:
        return dp(pts)
    k = max(range(len(pts)), key=lambda i: math.dist(pts[0], pts[i]))
    a = dp(pts[:k + 1])
    b = dp(pts[k:] + [pts[0]])
    res = a[:-1] + b[:-1]
    return res if len(res) >= 3 else pts


def limpiar_anillo(pts):
    out = []
    for p in pts:
        if not out or math.dist(out[-1], p) > 0.05:
            out.append(p)
    if len(out) > 1 and math.dist(out[0], out[-1]) <= 0.05:
        out.pop()
    return out


def orientar(pts, antihorario):
    return pts if (area(pts) > 0) == antihorario else pts[::-1]


def plano(pts):
    return [r1(c) for p in pts for c in p]


class Proy:
    def __init__(self, lat0, lon0):
        self.lat0, self.lon0 = lat0, lon0
        f = math.radians(lat0)
        self.mlat = 111132.92 - 559.82 * math.cos(2 * f) + 1.175 * math.cos(4 * f)
        self.mlon = 111412.84 * math.cos(f) - 93.5 * math.cos(3 * f)

    def xz(self, lat, lon):
        return ((lon - self.lon0) * self.mlon, -(lat - self.lat0) * self.mlat)

    def latlon(self, x, z):
        return (self.lat0 - z / self.mlat, self.lon0 + x / self.mlon)


class Rejilla:

    def __init__(self, ruta):
        with open(ruta) as f:
            cab = {}
            while True:
                pos = f.tell()
                linea = f.readline()
                k = linea.split()
                if k and k[0].isalpha():
                    cab[k[0].lower()] = float(k[1])
                else:
                    f.seek(pos)
                    break
            vals = [float(v) for v in f.read().split()]
        self.nc, self.nr = int(cab['ncols']), int(cab['nrows'])
        self.dx = cab.get('dx', cab.get('cellsize'))
        self.dy = cab.get('dy', cab.get('cellsize'))
        self.xll, self.yll = cab['xllcorner'], cab['yllcorner']
        nod = cab.get('nodata_value')
        assert len(vals) == self.nc * self.nr, (len(vals), self.nc, self.nr)
        if nod is not None and any(v == nod for v in vals):
            raise ValueError(f'{ruta}: hay celdas sin dato')
        self.v = vals

    def h(self, lat, lon):
        fi = (lon - self.xll) / self.dx - 0.5
        fj = (self.yll + self.nr * self.dy - lat) / self.dy - 0.5
        fi = min(max(fi, 0), self.nc - 1.0001)
        fj = min(max(fj, 0), self.nr - 1.0001)
        i, j = int(fi), int(fj)
        u, w = fi - i, fj - j
        v, nc = self.v, self.nc
        a = v[j * nc + i] * (1 - u) + v[j * nc + i + 1] * u
        b = v[(j + 1) * nc + i] * (1 - u) + v[(j + 1) * nc + i + 1] * u
        return a * (1 - w) + b * w


def suavizar(vals, nx, nz, pasadas):
    for _ in range(pasadas):
        nuevo = vals[:]
        for j in range(nz):
            for i in range(nx):
                s = wsum = 0.0
                for dj, wj in ((-1, 1), (0, 2), (1, 1)):
                    for di, wi in ((-1, 1), (0, 2), (1, 1)):
                        ii, jj = i + di, j + dj
                        if 0 <= ii < nx and 0 <= jj < nz:
                            s += vals[jj * nx + ii] * wi * wj
                            wsum += wi * wj
                nuevo[j * nx + i] = s / wsum
        vals = nuevo
    return vals


def rejilla_local(proy, mdt, bbox, paso, pasadas):
    s, n, w, e = bbox
    x0, z0 = proy.xz(n, w)
    x1, z1 = proy.xz(s, e)
    x0 = math.ceil(x0 / paso) * paso
    z0 = math.ceil(z0 / paso) * paso
    nx = int((x1 - x0) // paso) + 1
    nz = int((z1 - z0) // paso) + 1
    vals = []
    for j in range(nz):
        for i in range(nx):
            lat, lon = proy.latlon(x0 + i * paso, z0 + j * paso)
            vals.append(mdt.h(lat, lon))
    vals = suavizar(vals, nx, nz, pasadas)
    return {'x0': x0, 'z0': z0, 'paso': paso, 'nx': nx, 'nz': nz, 'v': vals}


def muestrear(g, x, z):
    fi = min(max((x - g['x0']) / g['paso'], 0), g['nx'] - 1.0001)
    fj = min(max((z - g['z0']) / g['paso'], 0), g['nz'] - 1.0001)
    i, j = int(fi), int(fj)
    u, w = fi - i, fj - j
    v, nx = g['v'], g['nx']
    a = v[j * nx + i] * (1 - u) + v[j * nx + i + 1] * u
    b = v[(j + 1) * nx + i] * (1 - u) + v[(j + 1) * nx + i + 1] * u
    return a * (1 - w) + b * w


def en_rejilla(g, x, z):
    return (g['x0'] <= x <= g['x0'] + (g['nx'] - 1) * g['paso']
            and g['z0'] <= z <= g['z0'] + (g['nz'] - 1) * g['paso'])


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


def unir_anillos(trozos):
    trozos = [list(t) for t in trozos if len(t) >= 2]
    anillos_ = []
    while trozos:
        cur = trozos.pop(0)
        cambiado = True
        while cur[0] != cur[-1] and cambiado:
            cambiado = False
            for i, t in enumerate(trozos):
                if t[0] == cur[-1]:
                    cur += t[1:]
                elif t[-1] == cur[-1]:
                    cur += t[::-1][1:]
                elif t[-1] == cur[0]:
                    cur = t[:-1] + cur
                elif t[0] == cur[0]:
                    cur = t[::-1][:-1] + cur
                else:
                    continue
                trozos.pop(i)
                cambiado = True
                break
        if cur[0] == cur[-1] and len(cur) >= 4:
            anillos_.append(cur)
    return anillos_


def geom_osm(e, proy):
    def conv(g):
        return [proy.xz(p['lat'], p['lon']) for p in g if p]

    if e['type'] == 'node':
        return 'punto', proy.xz(e['lat'], e['lon'])
    if e['type'] == 'way':
        g = [(p['lat'], p['lon']) for p in e.get('geometry', []) if p]
        if len(g) >= 4 and g[0] == g[-1]:
            return 'area', [[limpiar_anillo([proy.xz(*p) for p in g])]]
        return 'linea', [proy.xz(*p) for p in g]
    if e['type'] == 'relation':
        outer = [[(p['lat'], p['lon']) for p in m['geometry'] if p]
                 for m in e['members'] if m.get('role') in ('outer', '') and m.get('geometry')]
        inner = [[(p['lat'], p['lon']) for p in m['geometry'] if p]
                 for m in e['members'] if m.get('role') == 'inner' and m.get('geometry')]
        ext = [limpiar_anillo([proy.xz(*p) for p in a]) for a in unir_anillos(outer)]
        hue = [limpiar_anillo([proy.xz(*p) for p in a]) for a in unir_anillos(inner)]
        polis = []
        for a in ext:
            hs = [h for h in hue if dentro(h[0], a)]
            polis.append([a] + hs)
        return 'area', polis
    return None, None


ANCHOS = {'motorway': 10, 'trunk': 9, 'primary': 7, 'secondary': 6.5, 'tertiary': 6,
          'unclassified': 5, 'residential': 5, 'living_street': 4, 'pedestrian': 4,
          'service': 3.5, 'track': 3, 'cycleway': 2, 'footway': 1.5, 'path': 1.2,
          'steps': 1.5, 'bridleway': 2}
CALLES_URBANAS = {'primary', 'secondary', 'tertiary', 'unclassified', 'residential',
                  'living_street', 'pedestrian', 'service', 'footway', 'steps'}


def zona_de(t):
    lu, na, le, am = t.get('landuse'), t.get('natural'), t.get('leisure'), t.get('amenity')
    if le == 'swimming_pool':
        return 'piscina'
    if na == 'water' or lu in ('reservoir', 'basin'):
        return 'agua'
    if na == 'bare_rock':
        return 'roca'
    if lu == 'forest' or na == 'wood':
        return 'bosque'
    if na in ('scrub', 'heath', 'grassland'):
        return 'matorral'
    if lu in ('farmland', 'orchard', 'vineyard', 'meadow', 'allotments', 'plant_nursery'):
        return 'cultivo'
    if lu == 'farmyard':
        return 'corral'
    if lu == 'cemetery' or am == 'grave_yard':
        return 'cementerio'
    if le in ('park', 'garden') or lu in ('grass', 'village_green', 'recreation_ground'):
        return 'verde'
    if le in ('pitch', 'sports_centre', 'stadium', 'playground', 'track'):
        return 'deporte'
    if am == 'parking':
        return 'aparcamiento'
    if t.get('place') == 'square' or t.get('highway') == 'pedestrian':
        return 'plaza'
    if lu == 'residential':
        return 'residencial'
    return None


class IndiceAristas:
    def __init__(self, polis, celda=10):
        self.c = celda
        self.g = {}
        for pts in polis:
            for i in range(len(pts)):
                a, b = pts[i - 1], pts[i]
                for k in self._celdas(a, b):
                    self.g.setdefault(k, []).append((a, b))

    def _celdas(self, a, b):
        c = self.c
        for i in range(int(min(a[0], b[0]) // c), int(max(a[0], b[0]) // c) + 1):
            for j in range(int(min(a[1], b[1]) // c), int(max(a[1], b[1]) // c) + 1):
                yield (i, j)

    def rayo(self, p, d, lmax):
        q = (p[0] + d[0] * lmax, p[1] + d[1] * lmax)
        mejor = None
        vistas = set()
        for k in self._celdas(p, q):
            for a, b in self.g.get(k, ()):
                if (a, b) in vistas:
                    continue
                vistas.add((a, b))
                ex, ez = b[0] - a[0], b[1] - a[1]
                den = d[0] * ez - d[1] * ex
                if abs(den) < 1e-9:
                    continue
                t = ((a[0] - p[0]) * ez - (a[1] - p[1]) * ex) / den
                u = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / den
                if 0.3 < t <= lmax and 0 <= u <= 1 and (mejor is None or t < mejor):
                    mejor = t
        return mejor


def ancho_fachadas(pts, idx, por_defecto):
    muestras = []
    total = 0
    for i in range(1, len(pts)):
        a, b = pts[i - 1], pts[i]
        L = math.dist(a, b)
        if L < 0.5:
            continue
        d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        nrm = (-d[1], d[0])
        k = 0.0
        while k < L:
            p = (a[0] + d[0] * k, a[1] + d[1] * k)
            total += 1
            iz = idx.rayo(p, nrm, 12)
            de = idx.rayo(p, (-nrm[0], -nrm[1]), 12)
            if iz and de:
                muestras.append(iz + de)
            k += 3
    if total and len(muestras) >= 3 and len(muestras) / total >= 0.3:
        m = statistics.median(muestras)
        return max(2.0, min(m, por_defecto * 2.5)), 'fachadas'
    return por_defecto, 'tipo'


def color_suelo(orto, casco, anillos_):
    from PIL import ImageDraw
    px_m = (orto.px(100, 0)[0] - orto.px(0, 0)[0]) / 100
    mask = Image.new('L', (orto.w, orto.h), 255)
    dr = ImageDraw.Draw(mask)
    for r in anillos_:
        dr.polygon([orto.px(x, z) for x, z in r], fill=0)
    mask = mask.filter(ImageFilter.MinFilter(2 * round(1.5 * px_m) + 1))
    oscuro = orto.im.convert('L').point(lambda v: 255 if v > 55 else 0)
    mask = Image.composite(mask, Image.new('L', mask.size, 0), oscuro)
    canales = []
    for rad in (2.5 * px_m, 12 * px_m):
        w = mask.filter(ImageFilter.BoxBlur(rad)).load()
        cs = [Image.composite(c, Image.new('L', mask.size, 0), mask).filter(ImageFilter.BoxBlur(rad)).load() for c in orto.im.split()]
        canales.append((w, cs))
    out = bytearray()
    for j in range(casco['nz']):
        for i in range(casco['nx']):
            u, v = orto.px(casco['x0'] + i * casco['paso'], casco['z0'] + j * casco['paso'])
            u, v = min(max(int(u), 0), orto.w - 1), min(max(int(v), 0), orto.h - 1)
            rgb = (176, 152, 112)
            for w, cs in canales:
                if w[u, v] > 12:
                    rgb = tuple(min(255, round(c[u, v] * 255 / w[u, v])) for c in cs)
                    break
            out += bytes(rgb)
    return out


class Orto:

    def __init__(self, ruta, proy):
        self.im = Image.open(ruta).convert('RGB')
        self.w, self.h = self.im.size
        self.proy = proy
        self.dx = self.dz = 0.0

    def px(self, x, z):
        lat, lon = self.proy.latlon(x + self.dx, z + self.dz)
        return ((lon - W) / (E - W) * self.w, (N - lat) / (N - S) * self.h)

    def estimar_desfase(self, anillos_, rango=4.0):
        gris = self.im.convert('L')
        gx = gris.filter(ImageFilter.Kernel((3, 3), [-1, 0, 1, -2, 0, 2, -1, 0, 1], 4, 128)).load()
        gz = gris.filter(ImageFilter.Kernel((3, 3), [-1, -2, -1, 0, 0, 0, 1, 2, 1], 4, 128)).load()
        pts = []
        for ring in anillos_:
            for i in range(len(ring)):
                a, b = ring[i - 1], ring[i]
                L = math.dist(a, b)
                k = 0.5
                while k < L - 0.5:
                    t = k / L
                    pts.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
                    k += 1.0

        def nota(dx, dz):
            self.dx, self.dz = dx, dz
            s = n = 0
            for q in pts:
                u, v = self.px(*q)
                if 1 <= u < self.w - 1 and 1 <= v < self.h - 1:
                    s += abs(gx[int(u), int(v)] - 128) + abs(gz[int(u), int(v)] - 128)
                    n += 1
            return s / max(n, 1)

        pasos = [i * 0.6 for i in range(-int(rango / 0.6), int(rango / 0.6) + 1)]
        base = nota(0, 0)
        _, bx, bz = max((nota(dx, dz), dx, dz) for dx in pasos for dz in pasos)
        fino = [i * 0.15 for i in range(-4, 5)]
        mejor, bx, bz = max((nota(bx + dx, bz + dz), bx + dx, bz + dz) for dx in fino for dz in fino)
        self.dx, self.dz = round(bx, 2), round(bz, 2)
        return self.dx, self.dz, mejor / base

    def color(self, rings):
        ext = [self.px(*q) for q in rings[0]]
        x0 = int(min(p[0] for p in ext)) - 2
        y0 = int(min(p[1] for p in ext)) - 2
        x1 = int(max(p[0] for p in ext)) + 3
        y1 = int(max(p[1] for p in ext)) + 3
        if x0 < 0 or y0 < 0 or x1 > self.w or y1 > self.h:
            return None
        m = Image.new('L', (x1 - x0, y1 - y0), 0)
        dr = ImageDraw.Draw(m)
        dr.polygon([(x - x0, y - y0) for x, y in ext], fill=255)
        for ring in rings[1:]:
            dr.polygon([(x - x0, y - y0) for x, y in (self.px(*q) for q in ring)], fill=0)
        enc = m.filter(ImageFilter.MinFilter(5))
        if sum(1 for v in enc.tobytes() if v) >= 6:
            m = enc
        rgb = self.im.crop((x0, y0, x1, y1)).tobytes()
        pix = [rgb[3 * i:3 * i + 3] for i, k in enumerate(m.tobytes()) if k]
        if not pix:
            return None
        return '#%02x%02x%02x' % tuple(int(statistics.median(c[i] for c in pix)) for i in range(3))


def arboles(orto, casco, plantas, bosques, cauces, cespedes=(), recintos=(), cipresales=()):
    red = 6
    sm = orto.im.resize((orto.w // red, orto.h // red), Image.BOX).load()
    sw, sh = orto.w // red, orto.h // red
    paso = 2.0
    x0, z0 = casco['x0'], casco['z0']
    nx = int((casco['nx'] - 1) * casco['paso'] / paso)
    nz = int((casco['nz'] - 1) * casco['paso'] / paso)
    masc = Image.new('L', (nx, nz), 0)
    dr = ImageDraw.Draw(masc)
    for ring in plantas:
        dr.polygon([((x - x0) / paso, (z - z0) / paso) for x, z in ring], fill=255, outline=255)
    mk = masc.load()
    cand = []
    for j in range(nz):
        for i in range(nx):
            if mk[i, j]:
                continue
            x, z = x0 + (i + .5) * paso, z0 + (j + .5) * paso
            u, v = orto.px(x, z)
            u, v = int(u / red), int(v / red)
            if not (0 <= u < sw and 0 <= v < sh):
                continue
            r, g, b = sm[u, v]
            luz = (r + g + b) / 3
            bosque = any(dentro((x, z), q) for q in bosques)
            verde = g > r + 1 and g > b + 8 and luz < 140
            if verde and any(dentro((x, z), q) for q in cespedes):
                verde = luz < 110
            if verde and any(dentro((x, z), q) and min(dist_seg((x, z), q[k], q[(k + 1) % len(q)]) for k in range(len(q))) > 4.5
                             for q in recintos):
                verde = False
            pino = bosque and luz < 90 and g >= r - 2 and g >= b
            if verde or pino:
                cand.append((g - (r + b) / 2 + (8 if pino else 0), x, z, bosque))
    cand.sort(reverse=True)
    puestos, celdas = [], {}
    for _, x, z, bosque in cand:
        cerca = min((math.dist((x, z), c) for c in cauces_cerca(cauces, x, z)), default=99)
        tipo = 1 if bosque else 2 if cerca < 14 else 0
        if any(dentro((x, z), q) for q in cipresales):
            tipo = 3
        elif tipo == 0 and (math.sin(x * 7.13 + z * 3.71) * 9631.7) % 1 < 0.12 and any(dentro((x, z), q) for q in cespedes):
            tipo = 3
        sep = {0: 3.6, 1: 3.0, 2: 3.0, 3: 2.2}[tipo]
        ci, cj = int(x // 4), int(z // 4)
        if any(math.dist((x, z), q) < sep for a in range(ci - 1, ci + 2) for b in range(cj - 1, cj + 2)
               for q in celdas.get((a, b), ())):
            continue
        celdas.setdefault((ci, cj), []).append((x, z))
        h = (math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1
        radio = {0: 1.9 + h * 1.2, 1: 1.6 + h * 0.8, 2: 1.3 + h * 0.6, 3: 0.9 + h * 0.5}[tipo]
        puestos.append([r1(x), r1(z), r1(radio), tipo])
    return puestos

def cauces_cerca(cauces, x, z):
    for c in cauces:
        p = c['p']
        for k in range(0, len(p), 3):
            if abs(p[k] - x) < 40 and abs(p[k + 2] - z) < 40:
                yield (p[k], p[k + 2])


CERRAMIENTOS = os.path.join(os.path.dirname(__file__), 'cerramientos.json')
MOBILIARIO = os.path.join(os.path.dirname(__file__), 'mobiliario.json')
CALLE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'calle.json')
FICHAS = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fachadas.json')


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


TAPIA_CALLES = ('residential', 'service', 'tertiary', 'unclassified', 'living_street', 'footway', 'pedestrian')
SIN_TAPIA = ('plaza', 'aparcamiento', 'deporte', 'piscina', 'verde', 'agua')


def cerramientos(proy, edificios, tap, zonas):
    ruta = os.path.join(RAW, 'catastro_parcelas.gml')
    if not os.path.exists(ruta):
        return [], []
    txt = open(ruta, encoding='iso-8859-1').read()
    parcelas = []
    for t in re.findall(r'<member>(.*?)</member>', txt, re.S):
        ref = re.search(r'gml:id="ES\.SDGC\.CP\.([^"]+)"', t).group(1)
        for poli in anillos(t):
            r = limpiar_anillo([proy.xz(la, lo) for la, lo in poli[0]])
            if len(r) >= 3:
                xs, zs = [q[0] for q in r], [q[1] for q in r]
                parcelas.append((ref, r, (min(xs), min(zs), max(xs), max(zs))))
    publicas = [list(zip(z_['p'][0::2], z_['p'][1::2])) for z_ in zonas if z_['tipo'] in SIN_TAPIA + ('cementerio',)]
    centros = [(sum(e['p'][0::2]) / (len(e['p']) / 2), sum(e['p'][1::2]) / (len(e['p']) / 2)) for e in edificios]
    paredes = []
    for e in edificios:
        r = list(zip(e['p'][0::2], e['p'][1::2]))
        paredes += [(r[i], r[(i + 1) % len(r)]) for i in range(len(r))]
    trozos_tapia = [((t[k], t[k + 1]), (t[k + 2], t[k + 3])) for t in tap for k in range(0, len(t) - 2, 2)]

    def en_parcela(p):
        return any(b[0] <= p[0] <= b[2] and b[1] <= p[1] <= b[3] and dentro(p, r) for _, r, b in parcelas)

    def cerca(p, segs, d):
        return any(abs(p[0] - a[0]) < 40 and abs(p[1] - a[1]) < 40 and dist_seg(p, a, b) < d for a, b in segs)

    out = {'tapia': [], 'malla': []}
    for ref, r, b in parcelas:
        cx, cz = sum(q[0] for q in r) / len(r), sum(q[1] for q in r) / len(r)
        if any(dentro((cx, cz), z_) for z_ in publicas):
            continue
        # Provincia y municipio (5 cifras), sector (letra), polígono y parcela.
        rustica = re.fullmatch(r'\d{5}[A-Z]\d{8}', ref) is not None
        con_casa = any(b[0] <= x <= b[2] and b[1] <= z <= b[3] and dentro((x, z), r) for x, z in centros)
        if rustica and not con_casa:
            continue
        tipo = 'malla' if rustica else 'tapia'
        linea = []
        for i in range(len(r)):
            a, c = r[i], r[(i + 1) % len(r)]
            L = math.dist(a, c)
            if L < 0.3:
                continue
            n = max(1, math.ceil(L / 2.5))
            ux, uz = (c[0] - a[0]) / L, (c[1] - a[1]) / L
            for k in range(n):
                p0 = (a[0] + ux * L * k / n, a[1] + uz * L * k / n)
                p1 = (a[0] + ux * L * (k + 1) / n, a[1] + uz * L * (k + 1) / n)
                m = ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2)
                nx, nz = uz, -ux
                if dentro((m[0] + nx * 0.3, m[1] + nz * 0.3), r):
                    nx, nz = -nx, -nz
                fuera = (m[0] + nx * 1.2, m[1] + nz * 1.2)
                vale = (not en_parcela(fuera) and not cerca(m, paredes, 0.8) and not cerca(m, trozos_tapia, 1.6)
                        and not any(dentro(m, z_) for z_ in publicas))
                if vale:
                    q0 = (p0[0] - nx * 0.3, p0[1] - nz * 0.3)
                    q1 = (p1[0] - nx * 0.3, p1[1] - nz * 0.3)
                    if linea and math.dist(linea[-1], q0) < 0.6:
                        linea.append(q1)
                    else:
                        if len(linea) > 1:
                            out[tipo].append(linea)
                        linea = [q0, q1]
                elif len(linea) > 1:
                    out[tipo].append(linea)
                    linea = []
                else:
                    linea = []
        if len(linea) > 1:
            out[tipo].append(linea)
    largo = lambda l: sum(math.dist(l[k], l[k + 1]) for k in range(len(l) - 1))
    plano = lambda ls: [[r1(v) for q in l for v in q] for l in ls if largo(l) >= 2.5]
    return plano(out['tapia']), plano(out['malla'])


def retocar_cerramientos(tap, mallas):
    lineas = [(list(t), {}) for t in tap] + [(list(t), {'tipo': 'malla'}) for t in mallas]
    if not os.path.exists(CERRAMIENTOS):
        return [t for t, _ in lineas], [a for _, a in lineas]
    retoques = json.load(open(CERRAMIENTOS))
    attrs = lambda r: {k: v for k, v in r.items() if k not in ('en', 'r', 'n', 'por', 'quitar', 'añadir')}

    def trocear(t, paso=0.8):
        pts = []
        for k in range(0, len(t) - 2, 2):
            a, b = (t[k], t[k + 1]), (t[k + 2], t[k + 3])
            n = max(1, math.ceil(math.dist(a, b) / paso))
            pts += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n)]
        return pts + [(t[-2], t[-1])]

    def dist_linea(p, t):
        return min(dist_seg(p, (t[k], t[k + 1]), (t[k + 2], t[k + 3])) for k in range(0, len(t) - 2, 2))

    sin_uso = 0
    for r in retoques:
        if 'añadir' in r:
            lineas.append((r['añadir'], attrs(r)))
            continue
        if r.get('contencion') is False:
            continue
        cand = [(dist_linea(r['en'], t), i) for i, (t, _) in enumerate(lineas) if len(t) >= 4]
        d_, i = min(cand)
        if d_ > 2.5:
            sin_uso += 1
            print(f"  retoque sin tapia cerca: nota {r.get('n')} en {r['en']} (a {d_:.1f} m)")
            continue
        t, a = lineas[i]
        nuevo = {} if r.get('quitar') else {**a, **attrs(r)}
        if 'r' not in r:
            lineas[i] = (t, nuevo) if not r.get('quitar') else ([], a)
            continue
        pts = trocear(t)
        trozos, actual, dentro_ = [], [pts[0]], None
        for k in range(len(pts) - 1):
            m = ((pts[k][0] + pts[k + 1][0]) / 2, (pts[k][1] + pts[k + 1][1]) / 2)
            dn = math.dist(m, r['en']) <= r['r']
            if dentro_ is not None and dn != dentro_:
                trozos.append((actual, dentro_))
                actual = [pts[k]]
            actual.append(pts[k + 1])
            dentro_ = dn
        trozos.append((actual, dentro_))
        lineas[i] = ([], a)
        for q, dn in trozos:
            if len(q) < 2 or (dn and r.get('quitar')):
                continue
            lineas.append(([r1(v) for p_ in q for v in p_], nuevo if dn else a))
    lineas = [(t, a) for t, a in lineas if len(t) >= 4]
    print(f"Retoques de cerramientos: {len(retoques)} ({sin_uso} sin tapia cerca)")
    return [t for t, _ in lineas], [a for _, a in lineas]


def tapias(calles, edificios, zonas):
    C = 6
    rej = {}
    segs = []
    for e in edificios:
        r = list(zip(e['p'][0::2], e['p'][1::2]))
        for i in range(len(r)):
            a, b = r[i], r[(i + 1) % len(r)]
            segs.append((a, b))
            for ci in range(int(min(a[0], b[0]) // C), int(max(a[0], b[0]) // C) + 1):
                for cj in range(int(min(a[1], b[1]) // C), int(max(a[1], b[1]) // C) + 1):
                    rej.setdefault((ci, cj), []).append(len(segs) - 1)

    def cerca(x, z, r=1):
        ci, cj = int(x // C), int(z // C)
        vistos = set()
        for di in range(-r, r + 1):
            for dj in range(-r, r + 1):
                for k in rej.get((ci + di, cj + dj), ()):
                    if k not in vistos:
                        vistos.add(k)
                        yield segs[k]

    def rayo(x, z, dx, dz, lmax):
        mejor = None
        for (ax, az), (bx, bz) in cerca(x + dx * lmax / 2, z + dz * lmax / 2, 2):
            ex, ez = bx - ax, bz - az
            den = dx * ez - dz * ex
            if abs(den) < 1e-9:
                continue
            t = ((ax - x) * ez - (az - z) * ex) / den
            u = ((ax - x) * dz - (az - z) * dx) / den
            if 0 < t < lmax and 0 <= u <= 1 and (mejor is None or t < mejor):
                mejor = t
        return mejor

    def casa_cerca(x, z, d):
        return any(dist_seg((x, z), a, b) < d for a, b in cerca(x, z, 4))

    plantas = [(list(zip(e['p'][0::2], e['p'][1::2])), e) for e in edificios]
    cajas = [(min(q[0] for q in r), min(q[1] for q in r), max(q[0] for q in r), max(q[1] for q in r)) for r, _ in plantas]

    def en_edificio(x, z):
        return any(c[0] <= x <= c[2] and c[1] <= z <= c[3] and dentro((x, z), r) for (r, _), c in zip(plantas, cajas))

    vetadas = [list(zip(z_['p'][0::2], z_['p'][1::2])) for z_ in zonas if z_['tipo'] in SIN_TAPIA]
    ejes = [(c, [(c['p'][k], c['p'][k + 2]) for k in range(0, len(c['p']), 3)]) for c in calles]

    def en_otra_calle(x, z, propia):
        for c, pts in ejes:
            if c is propia:
                continue
            for a, b in zip(pts, pts[1:]):
                if dist_seg((x, z), a, b) < c['ancho'] / 2 + 0.8:
                    return True
        return False

    salida = []
    for c, pts in ejes:
        if c['tipo'] not in TAPIA_CALLES or len(pts) < 2:
            continue
        mu = []
        for a, b in zip(pts, pts[1:]):
            L = math.dist(a, b)
            if L < 1e-6:
                continue
            tx, tz = (b[0] - a[0]) / L, (b[1] - a[1]) / L
            for k in range(int(L)):
                mu.append((a[0] + tx * k, a[1] + tz * k, tx, tz))
        semi = c['ancho'] / 2
        for lado in (1, -1):
            golpes = []
            for x, z, tx, tz in mu:
                nx, nz = -tz * lado, tx * lado
                golpes.append(rayo(x, z, nx, nz, semi + 7))
            tramo = []

            def cerrar():
                if len(tramo) >= 3:
                    salida.append([r1(v) for q in tramo for v in q])
                tramo.clear()
            for i, (x, z, tx, tz) in enumerate(mu):
                vec = [g for g in golpes[max(0, i - 12):i + 13] if g is not None]
                if len(vec) < 4:
                    cerrar(); continue
                ref = max(semi + 0.2, sorted(vec)[len(vec) // 2])
                g = golpes[i]
                if g is not None and g < ref + 1.5:
                    cerrar(); continue
                nx, nz = -tz * lado, tx * lado
                px, pz = x + nx * ref, z + nz * ref
                if (en_edificio(px, pz) or en_otra_calle(px, pz, c) or not casa_cerca(px, pz, 20)
                        or any(dentro((px, pz), v) for v in vetadas)):
                    cerrar(); continue
                tramo.append((px, pz))
            cerrar()
    for t in salida:
        for (i, j) in ((0, 2), (len(t) - 2, len(t) - 4)):
            x, z, ox, oz = t[i], t[i + 1], t[j], t[j + 1]
            L = math.hypot(x - ox, z - oz)
            if L < 1e-6:
                continue
            dx, dz = (x - ox) / L, (z - oz) / L
            g = rayo(x, z, dx, dz, 2.5)
            if g is not None:
                t[i], t[i + 1] = r1(x + dx * (g + 0.15)), r1(z + dz * (g + 0.15))
    return [t for t in salida if sum(math.dist(t[k:k + 2], t[k + 2:k + 4]) for k in range(0, len(t) - 2, 2)) >= 2.5]


def se_solapan(a, b):
    return (any(dentro(q, b) for q in a) or any(dentro(q, a) for q in b)
            or dentro(centroide(a), b) or dentro(centroide(b), a))


def edificios_osm(osm, proy, partes):
    cajas = [(min(q[0] for q in p['rings'][0]), min(q[1] for q in p['rings'][0]),
              max(q[0] for q in p['rings'][0]), max(q[1] for q in p['rings'][0]), p['rings'][0])
             for p in partes if len(p['rings'][0]) >= 3]
    extra = []
    for e in osm:
        t = e.get('tags', {})
        if 'building' not in t or e['type'] == 'node':
            continue
        tipo, geo = geom_osm(e, proy)
        if tipo != 'area':
            continue
        for k, poli in enumerate(geo):
            ring = poli[0]
            if len(ring) < 3:
                continue
            bx0, bz0 = min(q[0] for q in ring), min(q[1] for q in ring)
            bx1, bz1 = max(q[0] for q in ring), max(q[1] for q in ring)
            if any(c[0] <= bx1 and bx0 <= c[2] and c[1] <= bz1 and bz0 <= c[3] and se_solapan(ring, c[4])
                   for c in cajas):
                continue
            niv = t.get('building:levels', '')
            extra.append({
                'id': f"osm:{e['type']}/{e['id']}" + (f'.{k}' if k else ''),
                'ref': None,
                'plantas': int(niv) if niv.isdigit() else None,
                'sotanos': 0,
                'rings': poli,
                'fuente': 'osm',
                'tipoOsm': t['building'],
            })
    return extra


def main():
    verificar_descargas()
    osm = json.load(open(os.path.join(RAW, 'osm.json')))['elements']

    lat0 = round(CONFIG.get('origen', {}).get('lat', (S + N) / 2), 6)
    lon0 = round(CONFIG.get('origen', {}).get('lon', (W + E) / 2), 6)
    proy = Proy(lat0, lon0)

    mdt5 = Rejilla(os.path.join(RAW, 'mdt5.asc'))
    mdt25 = Rejilla(os.path.join(RAW, 'mdt25.asc'))
    casco = rejilla_local(proy, mdt5, (S, N, W, E), PASO_CASCO, 2)
    entorno = rejilla_local(proy, mdt25, (MS, MN, MW, ME), PASO_ENTORNO, 1)
    alt0 = round(muestrear(casco, 0, 0), 1)
    for gr in (casco, entorno):
        gr['v'] = [v - alt0 for v in gr['v']]

    def altura(x, z):
        return muestrear(casco, x, z) if en_rejilla(casco, x, z) else muestrear(entorno, x, z)

    partes = edificios_catastro(proy)
    orto = Orto(os.path.join(RAW, 'orto.jpg'), proy)
    odx, odz, mejora = orto.estimar_desfase([p['rings'][0] for p in partes])
    print(f'Desfase ortofoto→Catastro: dx={odx} m, dz={odz} m (contraste ×{mejora:.2f})')
    partes += edificios_osm(osm, proy, partes)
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

    bosques = [list(zip(z_['p'][0::2], z_['p'][1::2])) for z_ in zonas if z_['tipo'] == 'bosque']
    anillo = lambda z_: list(zip(z_['p'][0::2], z_['p'][1::2]))
    piscinas = [anillo(z_) for z_ in zonas if z_['tipo'] == 'piscina']
    recintos = [anillo(z_) for z_ in zonas if z_['tipo'] == 'deporte'
                and any(dentro((sum(q[0] for q in pz) / len(pz), sum(q[1] for q in pz) / len(pz)), anillo(z_)) for pz in piscinas)]
    cespedes = [anillo(z_) for z_ in zonas if z_['tipo'] == 'verde'] + recintos
    cipresales = [anillo(z_) for z_ in zonas if z_['tipo'] == 'cementerio']
    arbs = arboles(orto, casco, [p['rings'][0] for p in partes], bosques, cauces, cespedes, recintos, cipresales)
    print(f"Árboles: {len(arbs)} ({sum(a[3] == 3 for a in arbs)} cipreses)")

    tap = tapias(calles, edificios, zonas)
    cer_tapias, cer_mallas = cerramientos(proy, edificios, tap, zonas)
    print(f"Cerramientos: {len(cer_tapias)} tapias ({sum(math.dist(t[k:k + 2], t[k + 2:k + 4]) for t in cer_tapias for k in range(0, len(t) - 2, 2)):.0f} m), "
          f"{len(cer_mallas)} vallas de malla ({sum(math.dist(t[k:k + 2], t[k + 2:k + 4]) for t in cer_mallas for k in range(0, len(t) - 2, 2)):.0f} m)")
    tap += cer_tapias
    tap, tipos_tapia = retocar_cerramientos(tap, cer_mallas)
    print(f"Tapias: {len(tap)} tramos, {sum(math.dist(t[k:k + 2], t[k + 2:k + 4]) for t in tap for k in range(0, len(t) - 2, 2)):.0f} m")

    camaras = fachadas(edificios, proy)
    with open(os.path.join(RAW, 'fachadas-camaras.json'), 'w') as f:
        json.dump(camaras, f)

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
    ruta = os.path.join(OUT, 'pueblo.json')
    escribir_atomico(ruta, json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode('utf-8'))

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


if __name__ == '__main__':
    main()
