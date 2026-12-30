"""Geometría, zonas y edificios de OpenStreetMap."""
from geometria import dentro, limpiar_anillo, se_solapan



def unir_anillos(trozos):
    trozos = [list(t) for t in trozos if len(t) >= 2]
    anillos_ = []
    while trozos:
        cur = trozos.pop(0)
        cambiado = True
        while cur[0] != cur[-1] and cambiado:
            cambiado = False
            for i, t in enumerate(trozos):
                if t[0] == cur[-1]:
                    cur += t[1:]
                elif t[-1] == cur[-1]:
                    cur += t[::-1][1:]
                elif t[-1] == cur[0]:
                    cur = t[:-1] + cur
                elif t[0] == cur[0]:
                    cur = t[::-1][:-1] + cur
                else:
                    continue
                trozos.pop(i)
                cambiado = True
                break
        if cur[0] == cur[-1] and len(cur) >= 4:
            anillos_.append(cur)
    return anillos_


def geom_osm(e, proy):
    def conv(g):
        return [proy.xz(p['lat'], p['lon']) for p in g if p]

    if e['type'] == 'node':
        return 'punto', proy.xz(e['lat'], e['lon'])
    if e['type'] == 'way':
        g = [(p['lat'], p['lon']) for p in e.get('geometry', []) if p]
        if len(g) >= 4 and g[0] == g[-1]:
            return 'area', [[limpiar_anillo([proy.xz(*p) for p in g])]]
        return 'linea', [proy.xz(*p) for p in g]
    if e['type'] == 'relation':
        outer = [[(p['lat'], p['lon']) for p in m['geometry'] if p]
                 for m in e['members'] if m.get('role') in ('outer', '') and m.get('geometry')]
        inner = [[(p['lat'], p['lon']) for p in m['geometry'] if p]
                 for m in e['members'] if m.get('role') == 'inner' and m.get('geometry')]
        ext = [limpiar_anillo([proy.xz(*p) for p in a]) for a in unir_anillos(outer)]
        hue = [limpiar_anillo([proy.xz(*p) for p in a]) for a in unir_anillos(inner)]
        polis = []
        for a in ext:
            hs = [h for h in hue if dentro(h[0], a)]
            polis.append([a] + hs)
        return 'area', polis
    return None, None


def zona_de(t):
    lu, na, le, am = t.get('landuse'), t.get('natural'), t.get('leisure'), t.get('amenity')
    if le == 'swimming_pool':
        return 'piscina'
    if na == 'water' or lu in ('reservoir', 'basin'):
        return 'agua'
    if na == 'bare_rock':
        return 'roca'
    if lu == 'forest' or na == 'wood':
        return 'bosque'
    if na in ('scrub', 'heath', 'grassland'):
        return 'matorral'
    if lu in ('farmland', 'orchard', 'vineyard', 'meadow', 'allotments', 'plant_nursery'):
        return 'cultivo'
    if lu == 'farmyard':
        return 'corral'
    if lu == 'cemetery' or am == 'grave_yard':
        return 'cementerio'
    if le in ('park', 'garden') or lu in ('grass', 'village_green', 'recreation_ground'):
        return 'verde'
    if le in ('pitch', 'sports_centre', 'stadium', 'playground', 'track'):
        return 'deporte'
    if am == 'parking':
        return 'aparcamiento'
    if t.get('place') == 'square' or t.get('highway') == 'pedestrian':
        return 'plaza'
    if lu == 'residential':
        return 'residencial'
    return None


def edificios_osm(osm, proy, partes):
    cajas = [(min(q[0] for q in p['rings'][0]), min(q[1] for q in p['rings'][0]),
              max(q[0] for q in p['rings'][0]), max(q[1] for q in p['rings'][0]), p['rings'][0])
             for p in partes if len(p['rings'][0]) >= 3]
    extra = []
    for e in osm:
        t = e.get('tags', {})
        if 'building' not in t or e['type'] == 'node':
            continue
        tipo, geo = geom_osm(e, proy)
        if tipo != 'area':
            continue
        for k, poli in enumerate(geo):
            ring = poli[0]
            if len(ring) < 3:
                continue
            bx0, bz0 = min(q[0] for q in ring), min(q[1] for q in ring)
            bx1, bz1 = max(q[0] for q in ring), max(q[1] for q in ring)
            if any(c[0] <= bx1 and bx0 <= c[2] and c[1] <= bz1 and bz0 <= c[3] and se_solapan(ring, c[4])
                   for c in cajas):
                continue
            niv = t.get('building:levels', '')
            extra.append({
                'id': f"osm:{e['type']}/{e['id']}" + (f'.{k}' if k else ''),
                'ref': None,
                'plantas': int(niv) if niv.isdigit() else None,
                'sotanos': 0,
                'rings': poli,
                'fuente': 'osm',
                'tipoOsm': t['building'],
            })
    return extra
