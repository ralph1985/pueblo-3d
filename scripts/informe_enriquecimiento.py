"""Informe reproducible de un municipio a partir del inventario que lee el visor."""
import argparse
from collections import Counter
import json
from pathlib import Path
import re

ATRIBUTOS = {
    "altura":"Alturas de alero", "plantas":"Número de plantas", "colorCubierta":"Color de cubierta",
    "formaCubierta":"Forma de cubierta", "pendienteCubierta":"Pendiente de cubierta",
    "colorFachada":"Color de fachada", "materialFachada":"Material de fachada",
    "puertas":"Puertas", "ventanas":"Ventanas", "patio":"Patios", "cerramientos":"Cerramientos",
}

def sector(e):
    xs,zs = e["p"][::2],e["p"][1::2]
    return ("N" if sum(zs)<0 else "S") + ("O" if sum(xs)<0 else "E")

def main():
    p = argparse.ArgumentParser(description=__doc__)
    for n in ("escena","inventario","informe"):
        p.add_argument(n,type=Path)
    p.add_argument("--solapamiento",type=Path)
    a = p.parse_args()
    escena = json.loads(a.escena.read_text())
    inv = json.loads(a.inventario.read_text())
    if inv["origen"] != escena["origen"]:
        raise SystemExit("El origen del inventario no corresponde a la escena.")
    eds = {e["id"]:e for e in escena["edificios"]}
    catastrales = {k:e for k,e in eds.items() if re.fullmatch(r"[A-Za-z0-9]{14}(?:_part\d+)?",k)}
    ref = lambda k:k.split("_part")[0]
    fichas = {}
    bloqueadas = 0
    for k,f in inv["partes"].items():
        e = eds.get(k)
        if (f.get("bloqueada") or not e or f["huella"]!={"p":e["p"],"huecos":e.get("huecos",[])}
                or f["original"]["h1"] != e["h1"] or f["original"]["plantas"] != e["plantas"]
                or f["original"]["colorCubierta"] != e["color"]):
            bloqueadas += 1
        else:
            fichas[k] = f
    mejoradas = {k:f for k,f in fichas.items() if any(a["estado"] != "desconocido" for a in f["atributos"].values())}
    def por_fuente(tipo):
        return {k for k,f in mejoradas.items() if any(
            v["estado"] != "desconocido" and inv["fuentes"][v["principal"]]["tipo"] == tipo for v in f["atributos"].values()
        )}
    fotografia = por_fuente("fotografia")
    lidar = por_fuente("lidar")
    ortofoto = por_fuente("ortofoto")
    cubiertas = {k for k,f in mejoradas.items() if f["atributos"].keys() & {"colorCubierta","formaCubierta","pendienteCubierta"}}
    fachadas = {k for k,f in mejoradas.items() if f["atributos"].keys() & {"colorFachada","materialFachada"}}
    revisadas = {k for k,f in fichas.items() if f["validacion"]=="validado"}
    total = len({ref(k) for k in catastrales})
    filas = []
    for label,grupo in [("Mejorados en este experimento",mejoradas),("Con correcciones LiDAR",lidar),
                        ("Con correcciones de ortofoto",ortofoto),("Con evidencia fotográfica directa",fotografia),("Cubiertas corregidas",cubiertas),
                        ("Fachadas corregidas",fachadas),("Validados previamente",revisadas)]:
        filas.append(f"| {label} | {len({ref(k) for k in grupo})} | {len(grupo)} |")
    txt = [f'# Enriquecimiento fotográfico de {escena["origen"]["nombre"]}',"",
        f'La escena contiene **{total} referencias de edificio** y **{len(catastrales)} partes catastrales**. Incluye {len(eds)-len(catastrales)} geometrías complementarias. Una observación en una parte no documenta todo el inmueble.',"",
        "| Estado de la evidencia | Edificios | Partes |","| --- | ---: | ---: |",*filas,"",
        f"Partes originales sin corrección ni validación: **{len(catastrales.keys() - mejoradas.keys() - revisadas)}**. Fichas bloqueadas por cambios de escena: **{bloqueadas}**.", "",
        "## Correcciones por atributo","", "| Atributo | Partes |","| --- | ---: |"]
    n = Counter(k for f in mejoradas.values() for k,v in f["atributos"].items() if v["estado"] != "desconocido")
    txt.extend(f"| {titulo} | {n[clave]} |" for clave,titulo in ATRIBUTOS.items())
    txt.extend(["","## Cobertura y prioridades","",
        "El plano del inspector localiza cada parte y permite filtrar las que carecen de evidencia. Los sectores se calculan respecto al origen local de la escena.","",
        "| Sector | Partes | Mejoradas | Con evidencia fotográfica | Sin corrección |","| --- | ---: | ---: | ---: | ---: |"])
    prioridades = Counter()
    for cuadrante in ("NO","NE","SO","SE"):
        sec = {k for k,e in catastrales.items() if sector(e)==cuadrante}
        falta = len(sec-set(mejoradas)-revisadas)
        prioridades[cuadrante] = falta
        txt.append(f"| {cuadrante} | {len(sec)} | {len(sec & mejoradas.keys())} | {len(sec & fotografia)} | {falta} |")
    altos = [k for k,c in prioridades.most_common(2) if c]
    txt.extend(["",f"- Prioriza la cobertura general de los sectores **{' y '.join(altos)}**. Empieza por las manzanas grises del inspector.",
        "- Para cubiertas y patios, toma una pasada cenital y otra oblicua cruzada, con solapamiento alto entre imágenes consecutivas y desplazamiento real de la cámara.",
        "- Para fachadas, fotografía ambos lados de los tramos encajonados y toma vistas oblicuas de esquina. Busca paños, dinteles y huecos con luz uniforme. Evita apuntar al interior de viviendas.",
        "- Para alturas, incluye fachadas completas desde su base hasta el alero y referencias visibles en varias tomas. Repite desde un punto desplazado para aportar paralaje.",
        "", "## Historial de lotes",""])
    for sitio in inv.get("prioridadesMunicipales", []):
        txt.insert(txt.index("## Historial de lotes")-1, f"- {sitio}")
    for k,l in sorted(inv["lotes"].items(),key=lambda item:item[1]["fecha"]):
        f = set(l["fotos"])
        cambios = sum(1 for ficha in fichas.values() if any(e["lote"]==k for e in ficha["historial"]))
        usadas = {p for ficha in fichas.values() for p in ficha["fotos"] if p in f}
        txt.append(f"- **{k}** ({l['fecha']}). {len(f)} fotos únicas, cámaras ajustadas {len(l.get('ajustadas', []))}/{len(f)}, fotos con evidencia asociada {len(usadas)}/{len(f)} y {cambios} partes con correcciones registradas.")
    if a.solapamiento:
        pares = json.loads(a.solapamiento.read_text())["pares"]
        utiles = [p for p in pares if p["homografia"] >= 25 and p["baseHorizontalGpsM"] is not None]
        giros = [p for p in utiles if p["baseHorizontalGpsM"] < 2]
        dist = [p for p in utiles if p["baseHorizontalGpsM"] >= 2]
        txt.extend(["",f"El cotejo SIFT encontró {len(utiles)} pares con al menos 25 correspondencias de homografía. "
             f"Pares con menos de 2 m de base horizontal GPS: {len(giros)}. Con desplazamiento apreciable: {len(dist)}. "
             "Son medidas de solapamiento, sin una reconstrucción métrica validada."])
    txt.extend(["","## Limitaciones","",*(f"- {s}" for s in inv["limitaciones"]),"",
                "La interpretación y el procedimiento se documentan en [Enriquecimiento de edificios](../enriquecimiento-edificios.md).",""])
    a.informe.write_text("\n".join(txt))

if __name__=="__main__":
    main()
