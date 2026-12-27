"""Cruzar Catastro, MDSn, ortofoto y observaciones fotográficas ya cotejadas."""
import argparse
from hashlib import file_digest
import json
from pathlib import Path
import cv2 as cv
import numpy as np
from shapely import Polygon, contains_xy
from PIL import Image
from pyproj import CRS, Transformer
from scipy.ndimage import map_coordinates
from modelo_lidar import comprobar_norte_arriba, proyeccion_metrica

CATASTRO = "catastro"
PNOA = "pnoa-orto"
LIDAR = "pnoa-mdsn-e025"
PENDIENTES = {"altura", "plantas", "formaCubierta", "pendienteCubierta", "colorCubierta",
              "colorFachada", "materialFachada", "puertas", "ventanas", "patio", "cerramientos"}
PALETA = {
    "teja rojiza": "#ab7558", "tierra tostada": "#a09177", "gris": "#979a99",
    "clara": "#c5c6bf", "rojiza": "#a86158", "verdosa": "#7f9180",
}

class Cartografia:
    def __init__(self, escena, config, orto, mdsn):
        self.escena = json.loads(escena.read_text())
        self.o = self.escena["origen"]
        self.m = self.escena["metrosPorGrado"]
        self.bounds = json.loads(config.read_text())["casco"]
        self.orto = cv.imread(str(orto))
        if self.orto is None:
            raise ValueError("Ortofoto inválida")
        terreno = escena.with_name("terreno.bin").read_bytes()
        self.rejillas = [
            (r, np.frombuffer(terreno, "<i2", count=r["nx"] * r["nz"], offset=r["offset"])
             .reshape(r["nz"], r["nx"]).astype("float32") / 10)
            for k, r in self.escena["terreno"].items() if k in ("casco", "entorno")
        ]
        with Image.open(mdsn) as im:
            comprobar_norte_arriba(im)
            self.raster = np.asarray(im, dtype="float32")
            self.rx, self.ry, _ = im.tag_v2[33550]
            i0, j0, _, x0, y0, _ = im.tag_v2[33922]
            self.x0, self.y0 = x0 - i0*self.rx, y0 + j0*self.ry
            geo = im.tag_v2[34735]
            claves = {geo[i]: tuple(geo[i+1:i+4]) for i in range(4, len(geo), 4)}
            if claves.get(1025) != (0,1,1) or claves.get(3072,(None,))[0] != 0:
                raise ValueError("El MDSn debe ser un GeoTIFF proyectado con píxeles de área")
            crs = proyeccion_metrica(CRS.from_epsg(claves[3072][-1]))
        self.a_geo = Transformer.from_crs(crs, 4326, always_xy=True)

    def xy(self, lon, lat):
        return (lon - self.o["lon"]) * self.m["lon"], (lat - self.o["lat"]) * self.m["lat"]

    def geo(self, x, n):
        return self.o["lon"] + x / self.m["lon"], self.o["lat"] + n / self.m["lat"]

    def suelo(self, x, n):
        y = np.full(np.shape(x), np.nan, np.float32)
        for r, v in self.rejillas:
            iz, ix = (-n - r["z0"]) / r["paso"], (x - r["x0"]) / r["paso"]
            h = map_coordinates(v, [iz.ravel(), ix.ravel()], order=1, cval=np.nan).reshape(y.shape)
            y = np.where(np.isfinite(y), y, h)
        return y

    def imagen(self, x, n):
        lon, lat = self.geo(x, n)
        b = self.bounds
        col = ((lon-b["oeste"])/(b["este"]-b["oeste"])*self.orto.shape[1]).astype("float32")
        fil = ((b["norte"]-lat)/(b["norte"]-b["sur"])*self.orto.shape[0]).astype("float32")
        return cv.remap(self.orto, col, fil, cv.INTER_LINEAR)

def color_clase(rgb):
    r, g, b = np.asarray(rgb, dtype=float)
    if max(r,g,b) - min(r,g,b) < 17 or (b > r-4 and g > r-5):
        return "clara" if (r+g+b)/3 > 182 else "gris"
    if g > r + 8 and g > b + 8:
        return "verdosa"
    if r-g > 33 and g-b < 11:
        return "rojiza"
    if r-g > 17 and g-b > 9:
        return "teja rojiza"
    if r > b + 20 and r > g + 6:
        return "tierra tostada"
    return "clara" if (r+g+b)/3 > 186 else "gris"

def lidar_recorte(mapa):
    j, i = np.indices(mapa.raster.shape)
    lon, lat = mapa.a_geo.transform(mapa.x0+(i+.5)*mapa.rx, mapa.y0-(j+.5)*mapa.ry)
    x, n = mapa.xy(lon,lat)
    return np.column_stack((x.ravel(),n.ravel(),mapa.raster.ravel()))

def cubierta(huella, muestras, mapa):
    x0,n0,x1,n1 = huella.bounds
    sub = muestras[(muestras[:,0]>=x0)&(muestras[:,0]<=x1)&(muestras[:,1]>=n0)&(muestras[:,1]<=n1)]
    interior = huella.buffer(-.55)
    sub = sub[contains_xy(interior, sub[:,0],sub[:,1])]
    if len(sub) < 4:
        return
    altas = sub[(sub[:,2]>=2)&(sub[:,2]<=17)]
    if len(altas) < max(4, .75*len(sub)):
        return
    h = mapa.suelo(altas[:,0],altas[:,1]) + altas[:,2]
    if not np.all(np.isfinite(h)):
        return
    if np.percentile(h, 90)-np.percentile(h, 10) > 4:
        return
    return altas, h

def serie(huella, paso=.95):
    x0,n0,x1,n1 = huella.bounds
    n,x = np.mgrid[n0+paso/2:n1:paso,x0+paso/2:x1:paso]
    dentro = contains_xy(huella.buffer(-.8), x, n)
    return np.column_stack((x[dentro],n[dentro]))

def rgb_orto(mapa, xy):
    if not len(xy):
        return
    pix = mapa.imagen(xy[:,0,None],xy[:,1,None])[:,0,::-1]
    ok = np.min(pix,axis=1)>38
    if np.count_nonzero(ok)<5:
        return
    clases = [color_clase(p) for p in pix[ok]]
    rgb = np.median(pix[ok],axis=0)
    return rgb, clases.count(color_clase(rgb)) / len(clases)

def observacion(valor, fuente, fecha, confianza, detalle):
    return {"valor":valor,"principal":fuente[0],"fuentes":fuente,"fecha":fecha,"confianza":confianza,
            "estado":"estimado","detalle":detalle}

def conservar(anterior, nueva):
    # No reemplazar una validación. En igualdad o mejora de confianza,
    # usar fecha conocida, cobertura/contraste y, finalmente, mantener la existente.
    if not anterior or anterior.get("estado")=="desconocido":
        return nueva
    if anterior.get("estado")=="verificado" or nueva is None:
        return anterior
    rango = {"baja":0,"media":1,"alta":2}
    def prioridad(a):
        return (rango[a["confianza"]],a.get("fecha") or "",a.get("calidad",0))
    return nueva if prioridad(nueva)>prioridad(anterior) else anterior

def main():
    p = argparse.ArgumentParser(description=__doc__)
    for n in ("escena","config","orto","mdsn","catalogo","inventario","base"):
        p.add_argument(n,type=Path)
    p.add_argument("--lote",required=True)
    p.add_argument("--fecha",required=True)
    p.add_argument("--observar",type=Path, help="Observaciones visuales revisadas y ancladas a la escena")
    a = p.parse_args()
    cv.setNumThreads(2)
    mapa = Cartografia(a.escena,a.config,a.orto,a.mdsn)
    catalogo = json.loads(a.catalogo.read_text())["fotos"]
    base = json.loads(a.base.read_text())
    prev = json.loads(a.inventario.read_text()) if a.inventario.exists() else {}
    if prev and (prev["municipio"] != base["municipio"] or prev["origen"] != mapa.o):
        raise SystemExit("Cambió el municipio o el origen. Revisar la migración antes de regenerar.")
    partes = prev.get("partes",{})
    manual = json.loads(a.observar.read_text()) if a.observar else {}
    if manual and manual["origen"] != mapa.o:
        raise SystemExit("El origen de las observaciones manuales ha cambiado.")
    raster = lidar_recorte(mapa)
    congeladas = []
    # Conservar también los IDs ausentes para documentar la necesidad de reasociar.
    ids = {e["id"] for e in mapa.escena["edificios"]}
    for id_, anterior in partes.items():
        if id_ not in ids:
            anterior["bloqueada"] = "La referencia ya no figura en Catastro"
            anterior["validacion"] = "pendiente"
            congeladas.append(id_)
    for e in mapa.escena["edificios"]:
        id_ = e["id"]
        ref = id_.split("_part")[0]
        if not (len(ref)==14 and ref.isascii() and ref.isalnum()):
            continue
        huella = {"p":e["p"],"huecos":e.get("huecos",[])}
        anterior = partes.get(id_,{})
        if anterior and (anterior.get("huella") != huella or anterior.get("bloqueada")):
            anterior["bloqueada"] = "Huella o referencia pendiente de cotejo"
            anterior["validacion"] = "pendiente"
            congeladas.append(id_)
            continue
        protegido = ref in base["protegidas"]
        plantas = int(e["plantas"] or 0)
        original = {"plantas": e["plantas"], "colorCubierta":e["color"], "h1":e["h1"],
                    "altura":round(mapa.o["alt"]+e["h1"]+(3.3+(plantas-1)*2.9 if plantas>0 else 2.6),1),
                    "formaCubierta":"dos aguas (procedural)", "colorFachada":e.get("fachada",{}).get("c")}
        if anterior and any(anterior["original"].get(k)!=original[k] for k in ("plantas","colorCubierta","h1","colorFachada")):
            anterior["bloqueada"] = "La escena base cambió los atributos de partida"
            anterior["validacion"] = "pendiente"
            congeladas.append(id_)
            continue
        attrs = {}
        if not protegido and not e.get("fachada") and not e.get("especial") and not e.get("estado"):
            xy = np.array(e["p"]).reshape(-1,2)*[1,-1]
            hs = [np.array(h).reshape(-1,2)*[1,-1] for h in e.get("huecos",[])]
            poli = Polygon(xy,hs)
            if not poli.is_valid or poli.area<17:
                continue
            puntos = serie(poli)
            limpios = cubierta(poli,raster,mapa)
            muestra_orto = rgb_orto(mapa,puntos)
            orto, acuerdo = muestra_orto if muestra_orto is not None else (None, 0)
            if orto is not None and len(puntos)>=12 and acuerdo>=.80:
                grupo = color_clase(orto)
                # Aplicar familias no terrosas bien delimitadas. La teja
                # genérica ya está presente en la escena previa.
                if grupo in {"clara", "gris", "verdosa", "rojiza"}:
                    attrs["colorCubierta"] = observacion(PALETA[grupo],[PNOA,CATASTRO],
                        None,"media",f"Paleta estilizada {grupo} en {len(puntos)} puntos interiores de PNOA")
            if limpios is not None:
                m, h = limpios
                alt_ortometrica = mapa.o["alt"]
                # Alero aproximado: el MDS mide superficie de cubierta.
                normal = np.asarray(poli.minimum_rotated_rectangle.exterior.coords[:4])
                semi = min(np.linalg.norm(normal[1]-normal[0]),np.linalg.norm(normal[2]-normal[1]))/2
                n = int(e["plantas"] or 0)
                subida = min(semi*(.20 if e.get("uso") in ("industrial","agricola") else .32),3.2)
                alero = float(np.median(h)) - .50*subida
                orig = e["h1"] + (2.6 if n<=0 else 3.3+(n-1)*2.9)
                if n>0 and alero > e["h1"]+.9 and .8 <= abs(orig-alero) <= 3.7:
                    attrs["altura"] = observacion(round(alero+alt_ortometrica,1),[LIDAR,CATASTRO],
                        None,"media",f"Alero aproximado en m de cota. {len(m)} celdas interiores y descuento de la subida procedural")
        for obs in manual.get("partes",{}).get(id_,[]):
            if obs["huella"] != huella:
                print(f"{id_}: observación omitida por cambio de huella")
                continue
            if protegido or e.get("fachada") or e.get("especial") or e.get("estado"):
                continue
            nueva = obs["observacion"]
            if any(f not in catalogo for f in nueva.get("fotos",[])):
                raise SystemExit(f"{id_}: foto ausente del catálogo")
            clave = obs["atributo"]
            attrs[clave] = conservar(attrs.get(clave),nueva)
        if not protegido and not attrs and not anterior:
            continue
        if protegido:
            attrs = anterior.get("atributos",{})
        else:
            guardados = anterior.get("atributos",{})
            attrs = {k:conservar(guardados.get(k),attrs.get(k)) for k in sorted(guardados.keys()|attrs.keys())}
        nuevos = sorted(k for k in attrs if attrs[k] != anterior.get("atributos",{}).get(k))
        hist = anterior.get("historial",[])
        if nuevos:
            evento = {"lote":a.lote,"fecha":a.fecha,"cambios":{
                k:{"antes":anterior.get("atributos",{}).get(k,{}).get("valor",original.get(k)), "después":attrs[k]["valor"],
                   "fuentes":attrs[k]["fuentes"], "principal":attrs[k]["principal"], "confianza":attrs[k]["confianza"]} for k in nuevos}}
            hist = hist+[evento]
        ficha = {"referencia":ref,"huella":huella,
                       "original":original if not protegido else {"plantas":e["plantas"],"colorCubierta":e["color"],"h1":e["h1"]},
                       "atributos":attrs,"fotos":sorted({foto for v in attrs.values() for foto in v.get("fotos",[])}),
                       "pendientes":[] if protegido else sorted(PENDIENTES-attrs.keys()),"historial":hist}
        # Una regeneración idéntica no borra una aprobación. Cualquier cambio
        # de la ficha, incluida la evidencia, exige una nueva revisión.
        anterior_sin_validacion = {k:v for k,v in anterior.items() if k != "validacion"}
        ficha["validacion"] = (anterior.get("validacion", "pendiente") if ficha == anterior_sin_validacion
                               else "validado" if protegido and not anterior else "pendiente")
        partes[id_] = ficha
    lotes = prev.get("lotes",{})
    lotes[a.lote] = {
        "fecha":a.fecha, "fotos":sorted(k for k,v in catalogo.items() if v["lote"]==a.lote),
        **{k:v for k,v in base.get("lotes",{}).get(a.lote,{}).items() if k in ("observacionesLote","ajustadas")},
    }
    # Conserva el catálogo de IDs de lotes anteriores aunque se regenere solo uno.
    catalogadas = {foto for lote in lotes.values() for foto in lote["fotos"]}
    if any(foto not in catalogadas for f in partes.values() for foto in f["fotos"]):
        raise SystemExit("Añade el lote de todas las fotografías usadas antes de generar el inventario")
    huellas = {}
    for ruta in (a.orto,a.mdsn,a.escena):
        with ruta.open("rb") as f:
            huellas[ruta.name] = file_digest(f,"sha256").hexdigest()
    cabecera = json.dumps({**{k:v for k,v in base.items() if k != "lotes"},"origen":mapa.o,"insumos":huellas,"lotes":lotes},ensure_ascii=False,indent=2)
    filas = [f"    {json.dumps(k)}: {json.dumps(v,ensure_ascii=False,separators=(',',':'))}"
             for k,v in sorted(partes.items())]
    a.inventario.write_text(cabecera[:-2] + ',\n  "partes": {\n' + ",\n".join(filas) + "\n  }\n}\n")

    print(f"{len(partes)} partes en inventario, {len(congeladas)} bloqueadas")

if __name__ == "__main__":
    main()
