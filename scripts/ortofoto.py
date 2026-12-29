"""Desfase y colores tomados de la ortofoto PNOA."""
import math
import statistics

from PIL import Image, ImageDraw, ImageFilter

from fetch import S, N, W, E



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
