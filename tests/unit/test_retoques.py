"""El retoque que sale de una respuesta del modo campo (`retoque` en src/campo/muros.ts) lo entiende build.py."""
import json
import math
import os
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'scripts'))
try:
    import build
    import muros
except ImportError:  # sin las dependencias GIS
    build = None


def largo(t):
    return sum(math.dist(t[k:k + 2], t[k + 2:k + 4]) for k in range(0, len(t) - 2, 2))


@unittest.skipIf(build is None, 'sin las dependencias GIS')
class RetoqueDeCampo(unittest.TestCase):
    def test_quita_el_trozo_y_no_el_muro_paralelo(self):
        with tempfile.TemporaryDirectory() as carpeta:
            ruta = os.path.join(carpeta, 'cerramientos.json')
            with open(ruta, 'w') as f:
                # retoque([6, 0, 14, 0])
                json.dump([{'en': [10, 0], 'r': 4, 'quitar': True}], f)
            with patch.object(muros, 'CERRAMIENTOS', ruta):
                tapias, _ = build.retocar_cerramientos([[0, 0, 20, 0], [0, 1, 20, 1]], [])
        self.assertIn([0, 1, 20, 1], tapias)
        self.assertAlmostEqual(sum(map(largo, tapias)), 32, delta=1.6)
