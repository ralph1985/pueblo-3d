import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'scripts'))
import atomic_write
import fetch


class CacheIntegrityTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.raw = Path(self.tmp.name)
        self.manifest = self.raw / 'descargas.json'
        self.patcher_raw = patch.object(fetch, 'RAW', str(self.raw))
        self.patcher_manifest = patch.object(fetch, 'MANIFIESTO', str(self.manifest))
        self.patcher_raw.start()
        self.patcher_manifest.start()
        self.addCleanup(self.patcher_raw.stop)
        self.addCleanup(self.patcher_manifest.stop)

    def entry(self, content):
        return {'fuente': 'https://example.test/data', 'descargaUtc': '2026-01-01T00:00:00+00:00',
                'bytes': len(content), 'sha256': hashlib.sha256(content).hexdigest()}

    def test_manifest_actual_valida_bytes_y_hash(self):
        data = b'public file\n'
        (self.raw / 'osm.json').write_bytes(data)
        self.assertTrue(fetch.comprobar_archivo({'osm.json': self.entry(data)}, 'osm.json'))
        self.assertFalse(fetch.comprobar_archivo({'osm.json': self.entry(data[:-1])}, 'osm.json'))

    def test_manifest_antiguo_sin_hash_se_invalida(self):
        data = b'legacy content'
        (self.raw / 'osm.json').write_bytes(data)
        antiguo = {'osm.json': {'bytes': len(data), 'fuente': 'https://example.test/data'}}
        self.assertFalse(fetch.comprobar_archivo(antiguo, 'osm.json'))

    def test_cambio_de_contenido_mismo_tamano_se_detecta(self):
        original = b'building-data-v1'
        alterado = b'building-data-v2'
        self.assertEqual(len(original), len(alterado))
        ruta = self.raw / 'catastro_edificios.gml'
        ruta.write_bytes(alterado)
        self.assertFalse(fetch.comprobar_archivo(
            {'catastro_edificios.gml': self.entry(original)}, 'catastro_edificios.gml'))

    def test_guardar_conserva_bytes_y_anade_hash_al_manifest(self):
        data = b'\xff\xfe\x00\npublic payload'
        fetch.guardar('orto.jpg', data, 'https://example.test/orto')
        self.assertEqual((self.raw / 'orto.jpg').read_bytes(), data)
        meta = json.loads(self.manifest.read_text(encoding='utf-8'))
        self.assertEqual(meta['zona'], fetch.ZONA)
        self.assertEqual(meta['archivos']['orto.jpg'], {
            'fuente': 'https://example.test/orto',
            'descargaUtc': meta['archivos']['orto.jpg']['descargaUtc'],
            'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()})

    def test_escritura_atomica_preserva_destino_si_replace_falla(self):
        destino = self.raw / 'modelo.json'
        destino.write_bytes(b'old')
        with patch.object(atomic_write.os, 'replace', side_effect=OSError('simulated replace failure')):
            with self.assertRaisesRegex(OSError, 'simulated'):
                atomic_write.escribir_atomico(destino, b'new')
        self.assertEqual(destino.read_bytes(), b'old')
        self.assertEqual(list(self.raw.iterdir()), [destino])


if __name__ == '__main__':
    unittest.main()
