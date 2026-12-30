import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts'))
from pueblo import carpeta_pueblo


class CarpetaPueblo(unittest.TestCase):
    def test_elige_la_carpeta_y_rechaza_lo_que_no_encaja(self):
        with tempfile.TemporaryDirectory() as raiz:
            for carpeta, identidad in (('uno', 'uno'), ('dos', 'uno')):
                destino = Path(raiz, 'municipios', carpeta)
                destino.mkdir(parents=True)
                (destino / 'config.json').write_text(json.dumps({'id': identidad}))
            self.assertEqual(carpeta_pueblo(raiz, ''), raiz)
            self.assertEqual(Path(carpeta_pueblo(raiz, 'uno')), Path(raiz, 'municipios', 'uno'))
            for malo in ('dos', 'tres', '../uno'):
                with self.assertRaises(ValueError):
                    carpeta_pueblo(raiz, malo)


if __name__ == '__main__':
    unittest.main()
