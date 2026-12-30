"""Supuestos de orientación de los lectores de ráster.

Las pruebas «limitacion» fijan entradas que hoy se aceptan y quedan mal situadas.
Si se añade una validación que las rechace, cambia la expectativa en el mismo cambio.
"""
from importlib.util import find_spec
import json
from pathlib import Path
import struct
import sys
import tempfile
import unittest
from unittest.mock import MagicMock, patch

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / 'scripts'))

# La CI no instala las dependencias GIS. Rejilla y Orto.px solo usan la biblioteca estándar.
GIS = ('PIL', 'numpy', 'pyproj', 'scipy', 'scipy.spatial', 'shapely')
with patch.dict(sys.modules, {nombre: MagicMock() for nombre in GIS}):
    import build
    import ortofoto

HAY_GIS = all(find_spec(nombre) for nombre in ('PIL', 'numpy', 'pyproj', 'scipy', 'shapely'))


class AscTest(unittest.TestCase):
    """ArcGrid en grados, con la primera fila al norte. Celdas de 1° x 2° para distinguir los ejes."""
    CABECERA = {'ncols': 3, 'nrows': 2, 'xllcorner': 10, 'yllcorner': 40, 'dx': 1, 'dy': 2}
    VALORES = '1 2 3\n4 5 6\n'

    def rejilla(self, cabecera=None, valores=VALORES):
        cabecera = self.CABECERA if cabecera is None else cabecera
        with tempfile.TemporaryDirectory() as carpeta:
            ruta = Path(carpeta, 'mdt.asc')
            ruta.write_text(''.join(f'{k} {v}\n' for k, v in cabecera.items()) + valores)
            return build.Rejilla(ruta)

    def test_norte_arriba_y_centros_de_celda(self):
        r = self.rejilla()
        for lat, lon, cota in ((43, 10.5, 1), (43, 12.5, 3), (41, 10.5, 4), (41, 12.5, 6), (42, 11, 3)):
            with self.subTest(lat=lat, lon=lon):
                self.assertAlmostEqual(r.h(lat, lon), cota, delta=0.001)

    def test_rechaza_cabecera_por_centro_de_celda(self):
        cabecera = {'ncols': 3, 'nrows': 2, 'xllcenter': 10.5, 'yllcenter': 41, 'dx': 1, 'dy': 2}
        with self.assertRaisesRegex(KeyError, 'xllcorner'):
            self.rejilla(cabecera)

    def test_rechaza_cualquier_cabecera_nodata(self):
        # El guion bajo impide reconocer NODATA_value como cabecera: se rechaza aunque no haya huecos.
        for valores in (self.VALORES, '1 2 -9999\n4 5 6\n'):
            with self.subTest(valores=valores), self.assertRaisesRegex(ValueError, 'NODATA_value'):
                self.rejilla({**self.CABECERA, 'NODATA_value': -9999}, valores)

    def test_limitacion_nodata_sin_declarar(self):
        r = self.rejilla(valores='-9999 2 3\n4 5 6\n')
        self.assertAlmostEqual(r.h(43, 10.5), -9999, delta=1)

    def test_limitacion_extrapola_fuera_de_la_cobertura(self):
        # Sin CRS ni comprobación de extensión, una rejilla desplazada repite su borde.
        self.assertAlmostEqual(self.rejilla().h(0, 0), 4, delta=0.001)


class OrtoTest(unittest.TestCase):
    def test_primera_fila_al_norte_y_limites_de_config(self):
        orto = build.Orto.__new__(build.Orto)
        orto.w, orto.h, orto.dx, orto.dz = 400, 200, 0.0, 0.0
        orto.proy = build.Proy(40.5, -2.5)
        with patch.multiple(ortofoto, S=40, N=41, W=-3, E=-2):
            for lat, lon, esperado in ((41, -3, (0, 0)), (40, -2, (400, 200)), (40.75, -2.75, (100, 50))):
                with self.subTest(lat=lat, lon=lon):
                    for obtenido, valor in zip(orto.px(*orto.proy.xz(lat, lon)), esperado):
                        self.assertAlmostEqual(obtenido, valor, delta=1e-6)


@unittest.skipUnless(HAY_GIS, 'requiere requirements-lidar.txt')
class GeoTiffTest(unittest.TestCase):
    """GeoTIFF sintético de 3 x 2 celdas en ETRS89 / UTM 30N, asimétrico en ambos ejes."""
    X0, Y0, DX, DY = 500000.0, 4400000.0, 5.0, 2.0
    CELDAS = [[5, 0, 7], [0, 0, 9]]
    # (este, norte, altura) de las celdas positivas con píxel de área y norte arriba.
    ESPERADO = [[500002.5, 4399999.0, 5], [500012.5, 4399999.0, 7], [500012.5, 4399997.0, 9]]

    @classmethod
    def setUpClass(cls):
        import numpy
        import modelo_lidar
        import scipy.ndimage
        from PIL import Image, TiffImagePlugin
        from pyproj import Transformer
        cls.np, cls.Image, cls.Tiff, cls.Transformer = numpy, Image, TiffImagePlugin, Transformer
        cls.lidar = modelo_lidar
        # OpenCV no está en requirements-lidar.txt y el lector del ráster no lo usa.
        with patch.dict(sys.modules, {} if find_spec('cv2') else {'cv2': MagicMock()}):
            import generar_inventario
        cls.modulo = generar_inventario

    def setUp(self):
        carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(carpeta.cleanup)
        self.carpeta = Path(carpeta.name)

    def tiff(self, celdas=CELDAS, escala=None, anclaje=None, raster=1, crs=25830,
             extra=None, tipo='int32'):
        ifd = self.Tiff.ImageFileDirectory_v2()
        escala = (self.DX, self.DY, 0.0) if escala is None else escala
        anclaje = (0.0, 0.0, 0.0, self.X0, self.Y0, 0.0) if anclaje is None else anclaje
        claves = (1, 1, 0, 3, 1024, 0, 1, 1, 1025, 0, 1, raster, 3072, 0, 1, crs)
        for etiqueta, valor, clase in ((33550, escala, 12), (33922, anclaje, 12), (34735, claves, 3),
                                       *(extra or ())):
            if valor:
                ifd[etiqueta] = valor
                ifd.tagtype[etiqueta] = clase
        ruta = self.carpeta / 'mdsn.tif'
        self.Image.fromarray(self.np.array(celdas, dtype=tipo)).save(ruta, tiffinfo=ifd)
        return ruta

    def leer(self, **opciones):
        return self.lidar.leer_raster(self.tiff(**opciones))[0]

    def cerca(self, obtenido, esperado, tolerancia=1e-6):
        self.np.testing.assert_allclose(obtenido, esperado, rtol=0, atol=tolerancia)

    def recorte(self, ruta):
        """Posiciones (x, norte, altura) del inventario y esperadas para cada celda."""
        transformar = self.Transformer.from_crs(25830, 4326, always_xy=True).transform
        lon0, lat0 = transformar(self.X0, self.Y0)
        metros = {'lon': 85000.0, 'lat': 111000.0}
        escena = self.carpeta / 'pueblo.json'
        escena.write_text(json.dumps({
            'origen': {'lon': lon0, 'lat': lat0}, 'metrosPorGrado': metros,
            'terreno': {'casco': {'nx': 1, 'nz': 1, 'offset': 0}}}))
        (self.carpeta / 'terreno.bin').write_bytes(struct.pack('<h', 0))
        config = self.carpeta / 'config.json'
        config.write_text('{"casco": {}}')
        with patch.object(self.modulo.cv, 'imread', return_value=object()):
            mapa = self.modulo.Cartografia(escena, config, self.carpeta / 'orto.jpg', ruta)
        esperado = []
        for j, fila in enumerate(self.CELDAS):
            for i, altura in enumerate(fila):
                lon, lat = transformar(self.X0 + (i + 0.5) * self.DX, self.Y0 - (j + 0.5) * self.DY)
                esperado.append(((lon - lon0) * metros['lon'], (lat - lat0) * metros['lat'], altura))
        return self.modulo.lidar_recorte(mapa), esperado

    def test_norte_arriba(self):
        puntos, crs, paso = self.lidar.leer_raster(self.tiff())
        self.cerca(puntos, self.ESPERADO)
        self.assertEqual((crs.to_epsg(), paso), (25830, 5.0))

    def test_crs_con_eje_norte_este(self):
        # EPSG:3042 declara norte-este, pero el anclaje GeoTIFF sigue siendo este-norte.
        puntos, crs, _ = self.lidar.leer_raster(self.tiff(crs=3042))
        self.cerca(puntos, self.ESPERADO)
        a_geo = self.Transformer.from_crs(crs, 4326, always_xy=True).transform
        utm = self.Transformer.from_crs(25830, 4326, always_xy=True).transform
        self.cerca(a_geo(*puntos[0, :2]), utm(*puntos[0, :2]), 1e-9)

    def test_anclaje_en_otro_pixel(self):
        anclaje = (2.0, 1.0, 0.0, self.X0 + 2 * self.DX, self.Y0 - self.DY, 0.0)
        self.cerca(self.leer(anclaje=anclaje), self.ESPERADO)

    def test_inventario_situa_las_mismas_celdas(self):
        obtenido, esperado = self.recorte(self.tiff())
        self.cerca(obtenido, esperado, 1e-3)

    def test_rechazos(self):
        casos = {
            'píxel de punto': (ValueError, {'raster': 2}),
            'sin CRS proyectado': (ValueError, {'crs': 0, 'extra': ((34735, (1, 1, 0, 1, 1025, 0, 1, 1), 3),)}),
            'proyección en pies': (ValueError, {'crs': 2227}),
            'dos puntos de anclaje': (ValueError, {'anclaje': (0.0,) * 12}),
        }
        for caso, (error, opciones) in casos.items():
            with self.subTest(caso), self.assertRaises(error):
                self.leer(**opciones)

    def test_limitacion_confia_en_escala_y_anclaje(self):
        puntos = self.leer(escala=(10.0, 4.0, 0.0), anclaje=(0.0, 0.0, 0.0, self.X0 + 100, self.Y0, 0.0))
        self.cerca(puntos[0], (self.X0 + 105, self.Y0 - 2, 5))

    def test_rechaza_rasteres_girados_o_invertidos(self):
        matriz = (4.0, 3.0, 0.0, self.X0, 3.0, -4.0, 0.0, self.Y0,
                  0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0)
        rotacion = ((34264, matriz, 12),)
        casos = {
            'norte y sur invertidos': {'escala': (self.DX, -self.DY, 0.0)},
            'este y oeste invertidos': {'escala': (-self.DX, self.DY, 0.0)},
            'escala nula': {'escala': (self.DX, 0.0, 0.0)},
            'rotación junto a la escala': {'extra': rotacion},
            'solo matriz de transformación': {'escala': (), 'anclaje': (), 'extra': rotacion},
        }
        for caso, opciones in casos.items():
            ruta = self.tiff(**opciones)
            for lector in (self.lidar.leer_raster, self.recorte):
                with self.subTest(caso, lector=lector.__name__), self.assertRaisesRegex(ValueError, 'norte arriba'):
                    lector(ruta)

    def test_nodata_no_positivo_o_nan_se_descarta(self):
        for tipo, vacio in (('int32', -9999), ('float32', float('nan'))):
            with self.subTest(vacio=vacio):
                celdas = [[5, vacio, 7], [vacio, vacio, 9]]
                self.cerca(self.leer(celdas=celdas, tipo=tipo), self.ESPERADO)

    def test_limitacion_nodata_positivo_se_lee_como_altura(self):
        # La etiqueta GDAL_NODATA (42113) no se consulta.
        puntos = self.leer(celdas=[[32767, 0, 0], [0, 0, 0]], extra=((42113, '32767', 2),))
        self.cerca(puntos[:, 2], [32767])


if __name__ == '__main__':
    unittest.main()
