import os
import sys
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'scripts'))
from fetch import pedir
from validate_data import validar_configuracion, validar_terreno


class DatosTest(unittest.TestCase):
    def test_pendiente_rechaza_limites_provisionales(self):
        config = {'id': 'demo', 'nombre': 'Demo', 'estado': 'pendiente', 'descripcion': 'Prueba'}
        self.assertFalse(validar_configuracion(config))
        with self.assertRaisesRegex(ValueError, 'datos provisionales'):
            validar_configuracion({**config, 'casco': {}})

    def test_terreno_contiguo_y_longitud(self):
        casco = {'x0': 0, 'z0': 0, 'nx': 2, 'nz': 2, 'paso': 5, 'offset': 0}
        entorno = {**casco, 'paso': 25, 'offset': 8}
        meta = {'casco': casco, 'entorno': entorno, 'colorCasco': 16}
        validar_terreno(meta, bytes(28))
        with self.assertRaisesRegex(ValueError, 'longitud'):
            validar_terreno(meta, bytes(27))
        with self.assertRaisesRegex(ValueError, 'truncada'):
            validar_terreno(meta, bytes(15))

    def test_respeta_una_espera_larga_del_servidor_sin_repetir(self):
        error = HTTPError('https://example.test', 429, 'rate limit', {'Retry-After': '120'}, None)
        with patch('urllib.request.urlopen', side_effect=error) as intento:
            with self.assertRaisesRegex(RuntimeError, '429'):
                pedir('https://example.test', bytes)
            self.assertEqual(intento.call_count, 1)
