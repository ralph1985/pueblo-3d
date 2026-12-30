"""Árboles detectados en la ortofoto."""
import math

from PIL import Image, ImageDraw

from geometria import dentro, dist_seg, r1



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
