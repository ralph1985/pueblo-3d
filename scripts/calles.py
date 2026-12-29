"""Anchos de calle, medidos entre fachadas o según su tipo."""
import math
import statistics



ANCHOS = {'motorway': 10, 'trunk': 9, 'primary': 7, 'secondary': 6.5, 'tertiary': 6,
          'unclassified': 5, 'residential': 5, 'living_street': 4, 'pedestrian': 4,
          'service': 3.5, 'track': 3, 'cycleway': 2, 'footway': 1.5, 'path': 1.2,
          'steps': 1.5, 'bridleway': 2}
CALLES_URBANAS = {'primary', 'secondary', 'tertiary', 'unclassified', 'residential',
                  'living_street', 'pedestrian', 'service', 'footway', 'steps'}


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
