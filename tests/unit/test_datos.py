import json
import os
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'scripts'))
from fetch import pedir
from terreno_binario import empaquetar_cotas
from validate_data import validar_configuracion, validar_escenario, validar_terreno


class DatosTest(unittest.TestCase):
    def test_pendiente_rechaza_limites_provisionales(self):
        config = {'id': 'demo', 'nombre': 'Demo', 'estado': 'pendiente', 'descripcion': 'Prueba'}
        self.assertFalse(validar_configuracion(config))
        with self.assertRaisesRegex(ValueError, 'datos provisionales'):
            validar_configuracion({**config, 'casco': {}})

    def test_terreno_contiguo_y_longitud(self):
        fixture = json.loads((Path(__file__).parent.parent / 'fixtures' / 'escena-v1.json').read_text())
        escena = fixture['escena']
        meta = escena['terreno']
        datos = bytes.fromhex(fixture['terrenoHex'])
        validar_terreno(meta, datos)
        casco = empaquetar_cotas('casco', [0, 10, 20, 60])
        entorno = empaquetar_cotas('entorno', [-2, 0, 0, 0, 0, 0, 0, 0, 3276.7])
        self.assertEqual(casco + entorno + bytes(12), datos)
        for cota in (-3276.9, 3276.8, float('nan')):
            with self.subTest(cota=cota), self.assertRaisesRegex(ValueError, 'Int16'):
                empaquetar_cotas('entorno', [cota])
        with self.assertRaisesRegex(ValueError, 'longitud'):
            validar_terreno(meta, datos[:-1])
        with self.assertRaisesRegex(ValueError, 'truncada'):
            validar_terreno(meta, datos[:15])
        for dimensiones in ({'nx': 2, 'nz': 2}, {'nx': 2}, {'nz': 2}):
            with self.subTest(dimensiones=dimensiones), self.assertRaisesRegex(ValueError, 'entorno'):
                validar_terreno({**meta, 'entorno': {**meta['entorno'], **dimensiones}}, datos)

    def test_contrato_de_escena(self):
        fixture = json.loads((Path(__file__).parent.parent / 'fixtures' / 'escena-v1.json').read_text())
        escena = fixture['escena']
        datos = bytes.fromhex(fixture['terrenoHex'])
        config = {'nombre': 'Demo', 'casco': {'sur': 39, 'norte': 41, 'oeste': -3, 'este': -1}}
        validar_escenario(config, escena, datos)
        validar_escenario(config, {k: v for k, v in escena.items() if k != 'version'}, datos)
        for version in (999, None, True):
            with self.subTest(version=version), self.assertRaisesRegex(ValueError, 'Versión'):
                validar_escenario(config, {**escena, 'version': version}, datos)
        with self.assertRaisesRegex(ValueError, 'Punto de interés'):
            validar_escenario(config, {**escena, 'pois': [None]}, datos)
        with self.assertRaisesRegex(ValueError, 'Atribuciones'):
            atribucion = {**escena['attribution'], 'fuentes': [None]}
            validar_escenario(config, {**escena, 'attribution': atribucion}, datos)
        for cambio, diagnostico in (({'h0': 'no numérica'}, 'Alturas'), ({'huecos': [[1, 2, 3]]}, 'Huecos')):
            with self.subTest(cambio=cambio), self.assertRaisesRegex(ValueError, diagnostico):
                validar_escenario(config, {**escena, 'edificios': [{**escena['edificios'][0], **cambio}]}, datos)

    def test_respeta_una_espera_larga_del_servidor_sin_repetir(self):
        error = HTTPError('https://example.test', 429, 'rate limit', {'Retry-After': '120'}, None)
        with patch('urllib.request.urlopen', side_effect=error) as intento:
            with self.assertRaisesRegex(RuntimeError, '429'):
                pedir('https://example.test', bytes)
            self.assertEqual(intento.call_count, 1)
