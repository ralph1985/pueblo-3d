"""Piezas del generador de escena que solo usan la biblioteca estándar, con datos inventados."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'scripts'))
from calles import IndiceAristas, ancho_fachadas
from geometria import recortar_linea
from lectura_osm import unir_anillos
from rejillas import suavizar


class PiezasEscenaTest(unittest.TestCase):
    def test_recorte_parte_la_linea_que_sale_y_vuelve(self):
        tramos = recortar_linea([(-5, 2), (5, 2), (15, 2), (15, 8), (5, 8)], (0, 0, 10, 10))
        self.assertEqual(tramos, [[(0, 2), (5, 2), (10, 2)], [(10, 8), (5, 8)]])

    def test_une_los_trozos_de_un_anillo_y_descarta_el_abierto(self):
        a, b, c, d = (0, 0), (1, 0), (1, 1), (0, 1)
        self.assertEqual(unir_anillos([[a, b], [c, b], [c, d, a]]), [[a, b, c, d, a]])
        self.assertEqual(unir_anillos([[a, b], [b, c]]), [])

    def test_ancho_de_calle_entre_fachadas_o_segun_el_tipo(self):
        calle = [(0, 0), (30, 0)]
        fachadas = IndiceAristas([[(-5, -3), (35, -3), (35, -8), (-5, -8)], [(-5, 4), (35, 4), (35, 9), (-5, 9)]])
        self.assertEqual(ancho_fachadas(calle, fachadas, 5), (7.0, 'fachadas'))
        self.assertEqual(ancho_fachadas(calle, IndiceAristas([]), 5), (5, 'tipo'))

    def test_suavizado_pondera_solo_los_vecinos_existentes(self):
        valores = [16, 0, 0, 0]
        self.assertEqual(suavizar(valores, 2, 2, 1), [64 / 9, 32 / 9, 32 / 9, 16 / 9])
        self.assertEqual(valores, [16, 0, 0, 0])


if __name__ == '__main__':
    unittest.main()
