"""Representación de cotas en el binario de terreno del visor."""
import struct


def empaquetar_cotas(nombre, cotas):
    """Empaqueta metros relativos al origen como decímetros Int16 little-endian."""
    try:
        return struct.pack(f'<{len(cotas)}h', *(round(v * 10) for v in cotas))
    except (OverflowError, ValueError, struct.error) as error:
        raise ValueError(f'Cota no representable como Int16 en la rejilla {nombre}') from error
