import json
from pathlib import Path
import sys
import unittest
from unittest.mock import MagicMock, patch

RAIZ = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(RAIZ / 'scripts'))
from terreno_binario import empaquetar_cotas

# La CI no instala las dependencias GIS. Las funciones probadas solo usan la biblioteca estándar.
GIS = ('PIL', 'numpy', 'pyproj', 'scipy', 'scipy.spatial', 'shapely')
with patch.dict(sys.modules, {nombre: MagicMock() for nombre in GIS}):
    from build import Proy, en_rejilla, muestrear
    from modelo_lidar import suelo_visor

# Los mismos casos se comprueban en paridad.test.mjs.
CASOS = json.loads((RAIZ / 'tests' / 'fixtures' / 'paridad-gis.json').read_text())


class ParidadTest(unittest.TestCase):
    def cerca(self, obtenido, esperado, tolerancia):
        self.assertEqual(len(obtenido), len(esperado))
        for a, b in zip(obtenido, esperado):
            self.assertAlmostEqual(a, b, delta=tolerancia)

    def test_proyeccion(self):
        for c in CASOS['proyeccion']:
            with self.subTest(c['caso']):
                proy = Proy(c['origen']['lat'], c['origen']['lon'])
                self.cerca(proy.xz(c['lat'], c['lon']), c['esperado'], 0.001)
                self.cerca(proy.latlon(*c['esperado']), (c['lat'], c['lon']), 1e-8)

    def test_cambio_de_origen(self):
        for c in CASOS['cambioDeOrigen']:
            with self.subTest(c['caso']):
                desde, hacia, (x, y, z) = c['desde'], c['hacia'], c['punto']
                geograficas = Proy(desde['lat'], desde['lon']).latlon(x, z)
                nx, nz = Proy(hacia['lat'], hacia['lon']).xz(*geograficas)
                # La referencia usa los radios WGS84; la serie abreviada se aparta unos milímetros a esta distancia.
                self.cerca((nx, y + desde['alt'] - hacia['alt'], nz), c['esperado'], 0.01)

    def test_suelo_visor_sigue_los_triangulos_del_visor(self):
        t = CASOS['terreno']
        escena = {'origen': {'alt': t['altOrigen']}, 'terreno': {'casco': {**t['casco'], 'offset': 0}}}
        binario = empaquetar_cotas('casco', t['casco']['cotas'])
        for c in t['alturas']:
            with self.subTest(c['caso']):
                if c['lidar']:
                    altura = suelo_visor(escena, binario, c['x'], c['z'])
                    self.assertAlmostEqual(altura - t['altOrigen'], c['visor'], delta=1e-9)
                else:
                    # También rechaza los bordes este y sur, que el visor sí admite.
                    with self.assertRaisesRegex(ValueError, 'fuera del terreno'):
                        suelo_visor(escena, binario, c['x'], c['z'])

    def test_diferencia_conocida_del_generador(self):
        """build.py interpola bilinealmente y usa todos los nodos del entorno."""
        t = CASOS['terreno']
        casco, entorno = ({**t[k], 'v': t[k]['cotas']} for k in ('casco', 'entorno'))
        for c in t['alturas']:
            with self.subTest(c['caso']):
                rejilla = casco if en_rejilla(casco, c['x'], c['z']) else entorno
                # muestrear() se detiene a 0,0001 celdas del borde.
                self.assertAlmostEqual(muestrear(rejilla, c['x'], c['z']), c['generador'], delta=0.002)


if __name__ == '__main__':
    unittest.main()
