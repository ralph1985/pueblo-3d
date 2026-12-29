import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Raycaster, Vector2 } from 'three';
import type { Datos } from '../datos';
import { mirada } from '../entrada';
import { edificioEn } from '../notas';

/** Averigua a qué punto y edificio se mira, en el centro de la vista o donde se indique (de -1 a 1). */
export function Mirada({ datos }: { datos: Datos }) {
  const { scene, camera } = useThree();
  useEffect(() => {
    mirada.leer = (px = 0, py = 0) => {
      const rayo = new Raycaster();
      rayo.far = 400;
      rayo.setFromCamera(new Vector2(px, py), camera);
      const solidos = ['casco', 'entorno', 'calles', 'edificios', 'detalles', 'tapias', 'urbano', 'mobiliario'];
      const [toque] = rayo.intersectObjects(
        scene.children.flatMap((o) => (solidos.includes(o.name) && o.visible ? [o] : [])),
        false,
      );
      if (!toque) return {};
      const { x, y, z } = toque.point;
      return {
        punto: [x, y, z].map((v) => +v.toFixed(1)),
        edificio: edificioEn(datos.edificios, x, z),
        ...(toque.object.name === 'tapias' && { tapia: true }),
      };
    };
    return () => {
      mirada.leer = null;
    };
  }, [scene, camera, datos]);
  return null;
}
