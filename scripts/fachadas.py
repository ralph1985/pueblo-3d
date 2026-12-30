import json
import os
import sys
import time
import urllib.request

from pueblo import carpeta_pueblo

CARPETA = carpeta_pueblo()
DEST = os.path.join(CARPETA, 'data', 'raw', 'fachadas')
URL = ('https://ovc.catastro.meh.es/OVCServWeb/OVCWcfLibres/OVCFotoFachada.svc/'
       'RecuperarFotoFachadaGet?ReferenciaCatastral={}')


def main():
    doc = json.load(open(os.path.join(CARPETA, 'public', 'data', 'pueblo.json')))
    refs = sorted({e['id'].split('_')[0] for e in doc['edificios'] if not e.get('fuente')})
    os.makedirs(DEST, exist_ok=True)
    nuevas = sin_foto = 0
    for i, ref in enumerate(refs):
        ruta = os.path.join(DEST, f'{ref}.jpg')
        if os.path.exists(ruta) or os.path.exists(ruta + '.nofoto'):
            continue
        req = urllib.request.Request(URL.format(ref), headers={'User-Agent': 'pueblo3d/0.1'})
        for intento in range(3):
            try:
                with urllib.request.urlopen(req, timeout=30) as r:
                    datos, tipo = r.read(), r.headers.get('Content-Type', '')
                break
            except OSError as e:
                print(f'  {ref}: {e} (reintento {intento + 1})', file=sys.stderr)
                time.sleep(5)
        else:
            continue
        if tipo.startswith('image/') and len(datos) > 2000:
            open(ruta, 'wb').write(datos)
            nuevas += 1
        else:
            open(ruta + '.nofoto', 'w').write(tipo)
            sin_foto += 1
        if (i + 1) % 20 == 0:
            print(f'{i + 1}/{len(refs)}', flush=True)
        time.sleep(1)
    total = len([f for f in os.listdir(DEST) if f.endswith('.jpg')])
    print(f'Parcelas: {len(refs)}  nuevas: {nuevas}  sin foto: {sin_foto}  fotos en total: {total}')


if __name__ == '__main__':
    main()
