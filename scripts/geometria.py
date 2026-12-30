"""Geometría plana en metros de escena (x al este, z al sur)."""
import math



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


def se_solapan(a, b):
    return (any(dentro(q, b) for q in a) or any(dentro(q, a) for q in b)
            or dentro(centroide(a), b) or dentro(centroide(b), a))
