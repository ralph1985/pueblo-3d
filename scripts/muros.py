"""Cerramientos de parcela, sus retoques y tapias a lo largo de las calles."""
import json
import math
import os
import re

from catastro import anillos
from fetch import RAW
from geometria import dentro, dist_seg, limpiar_anillo, r1
from pueblo import ruta_retoque



CERRAMIENTOS = ruta_retoque('cerramientos.json')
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
