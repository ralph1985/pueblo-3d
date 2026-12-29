"""Proyección local entre grados WGS84 y metros de escena."""
import math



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
