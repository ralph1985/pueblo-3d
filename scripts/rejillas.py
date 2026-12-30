"""Lectura, remuestreo y suavizado de las rejillas de relieve."""
import math

PASO_CASCO = 5
PASO_ENTORNO = 25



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
