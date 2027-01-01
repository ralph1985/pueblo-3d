import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, DynamicDrawUsage, Matrix4, Object3D, type InstancedMesh } from 'three';
import { eachSharedPosition } from './positions';

const MAX_AVATARS = 32;
const DRAW_DISTANCE = 95;

// Model dimensions are metres in the scene. The swing is about each shoulder or hip.
const BLOCKS = [
  { x: 0, y: 1.1, reach: 0, w: 0.43, h: 0.55, d: 0.26, swing: 0, color: '#23749a' },
  { x: -0.29, y: 1.32, reach: 0.22, w: 0.13, h: 0.44, d: 0.14, swing: 1, color: '#458dab' },
  { x: 0.29, y: 1.32, reach: 0.22, w: 0.13, h: 0.44, d: 0.14, swing: -1, color: '#458dab' },
  { x: -0.115, y: 0.83, reach: 0.405, w: 0.18, h: 0.81, d: 0.2, swing: -1, color: '#283b51' },
  { x: 0.115, y: 0.83, reach: 0.405, w: 0.18, h: 0.81, d: 0.2, swing: 1, color: '#283b51' },
];

export default function ResidentAvatars({ ground }: { ground: (x: number, z: number) => number }) {
  const body = useRef<InstancedMesh>(null);
  const heads = useRef<InstancedMesh>(null);
  const { root, part, matrix, motion } = useMemo(
    () => ({
      root: new Object3D(),
      part: new Object3D(),
      matrix: new Matrix4(),
      motion: matchMedia('(prefers-reduced-motion: reduce)'),
    }),
    [],
  );

  useLayoutEffect(() => {
    body.current!.instanceMatrix.setUsage(DynamicDrawUsage);
    heads.current!.instanceMatrix.setUsage(DynamicDrawUsage);
    const color = new Color();
    for (let avatar = 0; avatar < MAX_AVATARS; avatar++) {
      BLOCKS.forEach((block, index) =>
        body.current!.setColorAt(avatar * BLOCKS.length + index, color.set(block.color)),
      );
    }
  }, []);

  useFrame(({ camera }) => {
    const bodies = body.current!;
    const headsMesh = heads.current!;
    const now = performance.now();
    let count = 0;
    eachSharedPosition(now, motion.matches, (x, z, yaw, stride) => {
      if (count === MAX_AVATARS || (x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 > DRAW_DISTANCE ** 2)
        return;
      root.position.set(x, ground(x, z), z);
      root.rotation.y = yaw;
      root.updateMatrix();
      const swing = Math.sin(now / 145) * 0.47 * stride;
      BLOCKS.forEach((block, index) => {
        const angle = swing * block.swing;
        part.position.set(block.x, block.y - block.reach * Math.cos(angle), -block.reach * Math.sin(angle));
        part.rotation.x = angle;
        part.scale.set(block.w, block.h, block.d);
        part.updateMatrix();
        bodies.setMatrixAt(count * BLOCKS.length + index, matrix.multiplyMatrices(root.matrix, part.matrix));
      });
      part.position.set(0, 1.55, 0.02);
      part.rotation.x = 0;
      part.scale.set(0.17, 0.19, 0.17);
      part.updateMatrix();
      headsMesh.setMatrixAt(count, matrix.multiplyMatrices(root.matrix, part.matrix));
      count++;
    });
    bodies.count = count * BLOCKS.length;
    headsMesh.count = count;
    if (count) {
      bodies.instanceMatrix.needsUpdate = true;
      headsMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group name="resident-avatars">
      <instancedMesh
        ref={body}
        args={[undefined, undefined, MAX_AVATARS * BLOCKS.length]}
        count={0}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.88} />
      </instancedMesh>
      <instancedMesh
        name="resident-avatar-heads"
        ref={heads}
        args={[undefined, undefined, MAX_AVATARS]}
        count={0}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 9, 6]} />
        <meshStandardMaterial color="#ddb48c" roughness={0.9} />
      </instancedMesh>
    </group>
  );
}
