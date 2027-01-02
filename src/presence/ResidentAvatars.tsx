import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, DynamicDrawUsage, Matrix4, Object3D, type InstancedMesh } from 'three';
import { eachSharedPosition } from './positions';

const MAX_AVATARS = 32;
const DRAW_DISTANCE = 95;

// Small, original primitives keep the shared scene cheap. Dimensions are metres.
const WALK_BLOCKS = [
  { x: 0, y: 1.1, reach: 0, w: 0.43, h: 0.55, d: 0.26, swing: 0, color: '#23749a' },
  { x: -0.29, y: 1.32, reach: 0.22, w: 0.13, h: 0.44, d: 0.14, swing: 1, color: '#458dab' },
  { x: 0.29, y: 1.32, reach: 0.22, w: 0.13, h: 0.44, d: 0.14, swing: -1, color: '#458dab' },
  { x: -0.115, y: 0.83, reach: 0.405, w: 0.18, h: 0.81, d: 0.2, swing: -1, color: '#283b51' },
  { x: 0.115, y: 0.83, reach: 0.405, w: 0.18, h: 0.81, d: 0.2, swing: 1, color: '#283b51' },
];

const setPart = (
  mesh: InstancedMesh,
  index: number,
  root: Object3D,
  part: Object3D,
  matrix: Matrix4,
  position: [number, number, number],
  scale: [number, number, number],
  rotationX = 0,
  rotationZ = 0,
) => {
  part.position.set(...position);
  part.scale.set(...scale);
  part.rotation.set(rotationX, 0, rotationZ);
  part.updateMatrix();
  mesh.setMatrixAt(index, matrix.multiplyMatrices(root.matrix, part.matrix));
};

export default function ResidentAvatars({ ground }: { ground: (x: number, z: number) => number }) {
  const walkBody = useRef<InstancedMesh>(null);
  const walkHeads = useRef<InstancedMesh>(null);
  const birds = useRef<InstancedMesh>(null);
  const birdHeads = useRef<InstancedMesh>(null);
  const birdBeaks = useRef<InstancedMesh>(null);
  const birdWings = useRef<InstancedMesh>(null);
  const drones = useRef<InstancedMesh>(null);
  const droneArms = useRef<InstancedMesh>(null);
  const droneRotors = useRef<InstancedMesh>(null);
  const cars = useRef<InstancedMesh>(null);
  const carCabins = useRef<InstancedMesh>(null);
  const carWheels = useRef<InstancedMesh>(null);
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
    const meshes = [
      walkBody.current!,
      walkHeads.current!,
      birds.current!,
      birdHeads.current!,
      birdBeaks.current!,
      birdWings.current!,
      drones.current!,
      droneArms.current!,
      droneRotors.current!,
      cars.current!,
      carCabins.current!,
      carWheels.current!,
    ];
    meshes.forEach((mesh) => mesh.instanceMatrix.setUsage(DynamicDrawUsage));
    const color = new Color();
    for (let avatar = 0; avatar < MAX_AVATARS; avatar++) {
      WALK_BLOCKS.forEach((block, index) =>
        walkBody.current!.setColorAt(avatar * WALK_BLOCKS.length + index, color.set(block.color)),
      );
      birdWings.current!.setColorAt(avatar * 2, color.set('#e5a839'));
      birdWings.current!.setColorAt(avatar * 2 + 1, color.set('#e5a839'));
    }
  }, []);

  useFrame(({ camera }) => {
    const walkMesh = walkBody.current!;
    const headsMesh = walkHeads.current!;
    const birdMesh = birds.current!;
    const wingsMesh = birdWings.current!;
    const droneMesh = drones.current!;
    const rotorsMesh = droneRotors.current!;
    const carMesh = cars.current!;
    const cabinsMesh = carCabins.current!;
    const wheelsMesh = carWheels.current!;
    const now = performance.now();
    let walkCount = 0;
    let birdCount = 0;
    let droneCount = 0;
    let carCount = 0;
    eachSharedPosition(now, motion.matches, (x, z, yaw, stride, mode, height) => {
      const count = walkCount + birdCount + droneCount + carCount;
      if (count === MAX_AVATARS || (x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 > DRAW_DISTANCE ** 2)
        return;
      root.position.set(x, ground(x, z) + (mode === 'bird' || mode === 'drone' ? height : 0), z);
      root.rotation.set(0, yaw, 0);
      root.updateMatrix();

      if (mode === 'bird') {
        // A golden songbird: plump body, head/beak and mirrored wings.
        setPart(birdMesh, birdCount, root, part, matrix, [0, 0.13, 0], [0.24, 0.2, 0.34]);
        setPart(birdHeads.current!, birdCount, root, part, matrix, [0, 0.25, 0.2], [0.14, 0.14, 0.14]);
        setPart(birdBeaks.current!, birdCount, root, part, matrix, [0, 0.23, 0.37], [0.075, 0.12, 0.075], Math.PI / 2);
        setPart(
          wingsMesh,
          birdCount * 2,
          root,
          part,
          matrix,
          [-0.17, 0.17, 0],
          [0.27, 0.055, 0.2],
          0,
          motion.matches ? 0.12 : Math.sin(now / 115) * 0.72,
        );
        setPart(
          wingsMesh,
          birdCount * 2 + 1,
          root,
          part,
          matrix,
          [0.17, 0.17, 0],
          [0.27, 0.055, 0.2],
          0,
          motion.matches ? -0.12 : -Math.sin(now / 115) * 0.72,
        );
        birdCount++;
      } else if (mode === 'drone') {
        setPart(droneMesh, droneCount, root, part, matrix, [0, 0, 0], [0.42, 0.15, 0.34]);
        part.position.set(0, 0.05, 0);
        part.scale.set(0.07, 0.055, 0.75);
        for (let arm = 0; arm < 2; arm++) {
          part.rotation.set(0, (arm ? 1 : -1) * Math.atan2(0.28, 0.22), 0);
          part.updateMatrix();
          droneArms.current!.setMatrixAt(droneCount * 2 + arm, matrix.multiplyMatrices(root.matrix, part.matrix));
        }
        const rotorSpin = motion.matches ? 0 : now / 100;
        for (let rotor = 0; rotor < 4; rotor++) {
          const sx = rotor % 2 === 0 ? -0.28 : 0.28;
          const sz = rotor < 2 ? -0.22 : 0.22;
          part.position.set(sx, 0.12, sz);
          part.rotation.set(0, rotorSpin + (rotor * Math.PI) / 2, 0);
          part.scale.set(0.22, 0.025, 0.045);
          part.updateMatrix();
          rotorsMesh.setMatrixAt(droneCount * 4 + rotor, matrix.multiplyMatrices(root.matrix, part.matrix));
        }
        droneCount++;
      } else if (mode === 'car') {
        setPart(carMesh, carCount, root, part, matrix, [0, 0.16, 0], [0.5, 0.2, 0.78]);
        setPart(cabinsMesh, carCount, root, part, matrix, [0, 0.34, -0.04], [0.34, 0.2, 0.39]);
        for (let wheel = 0; wheel < 4; wheel++) {
          const sx = wheel % 2 === 0 ? -0.27 : 0.27;
          const sz = wheel < 2 ? -0.24 : 0.27;
          setPart(
            wheelsMesh,
            carCount * 4 + wheel,
            root,
            part,
            matrix,
            [sx, 0.11, sz],
            [0.11, 0.1, 0.11],
            0,
            Math.PI / 2,
          );
        }
        carCount++;
      } else {
        const swing = Math.sin(now / 145) * 0.47 * stride;
        WALK_BLOCKS.forEach((block, index) => {
          const angle = swing * block.swing;
          setPart(
            walkMesh,
            walkCount * WALK_BLOCKS.length + index,
            root,
            part,
            matrix,
            [block.x, block.y - block.reach * Math.cos(angle), -block.reach * Math.sin(angle)],
            [block.w, block.h, block.d],
            angle,
          );
        });
        setPart(headsMesh, walkCount, root, part, matrix, [0, 1.55, 0.02], [0.17, 0.19, 0.17]);
        walkCount++;
      }
    });
    walkMesh.count = walkCount * WALK_BLOCKS.length;
    headsMesh.count = walkCount;
    birdMesh.count = birdCount;
    birdHeads.current!.count = birdCount;
    birdBeaks.current!.count = birdCount;
    wingsMesh.count = birdCount * 2;
    droneMesh.count = droneCount;
    droneArms.current!.count = droneCount * 2;
    rotorsMesh.count = droneCount * 4;
    carMesh.count = carCount;
    cabinsMesh.count = carCount;
    wheelsMesh.count = carCount * 4;
    if (walkCount)
      [walkMesh, headsMesh].forEach((mesh) => {
        mesh.instanceMatrix.needsUpdate = true;
      });
    if (birdCount)
      [birdMesh, birdHeads.current!, birdBeaks.current!, wingsMesh].forEach((mesh) => {
        mesh.instanceMatrix.needsUpdate = true;
      });
    if (droneCount)
      [droneMesh, droneArms.current!, rotorsMesh].forEach((mesh) => {
        mesh.instanceMatrix.needsUpdate = true;
      });
    if (carCount)
      [carMesh, cabinsMesh, wheelsMesh].forEach((mesh) => {
        mesh.instanceMatrix.needsUpdate = true;
      });
  });

  return (
    <group name="resident-avatars">
      <instancedMesh
        ref={walkBody}
        args={[undefined, undefined, MAX_AVATARS * WALK_BLOCKS.length]}
        count={0}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.88} />
      </instancedMesh>
      <instancedMesh
        name="resident-avatar-heads"
        ref={walkHeads}
        args={[undefined, undefined, MAX_AVATARS]}
        count={0}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 9, 6]} />
        <meshStandardMaterial color="#ddb48c" roughness={0.9} />
      </instancedMesh>
      <instancedMesh
        name="resident-avatar-birds"
        ref={birds}
        args={[undefined, undefined, MAX_AVATARS]}
        count={0}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 10, 7]} />
        <meshStandardMaterial color="#e9bb4a" roughness={0.82} />
      </instancedMesh>
      <instancedMesh
        name="resident-avatar-bird-heads"
        ref={birdHeads}
        args={[undefined, undefined, MAX_AVATARS]}
        count={0}
        frustumCulled={false}
      >
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial color="#f0c451" roughness={0.82} />
      </instancedMesh>
      <instancedMesh
        name="resident-avatar-bird-beaks"
        ref={birdBeaks}
        args={[undefined, undefined, MAX_AVATARS]}
        count={0}
        frustumCulled={false}
      >
        <coneGeometry args={[1, 1, 5]} />
        <meshStandardMaterial color="#d5782e" roughness={0.72} />
      </instancedMesh>
      <instancedMesh
        name="resident-avatar-bird-wings"
        ref={birdWings}
        args={[undefined, undefined, MAX_AVATARS * 2]}
        count={0}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <instancedMesh
        name="resident-avatar-drones"
        ref={drones}
        args={[undefined, undefined, MAX_AVATARS]}
        count={0}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#343e4a" roughness={0.62} />
      </instancedMesh>
      <instancedMesh
        name="resident-avatar-drone-rotors"
        ref={droneRotors}
        args={[undefined, undefined, MAX_AVATARS * 4]}
        count={0}
        frustumCulled={false}
      >
        <cylinderGeometry args={[1, 1, 1, 6]} />
        <meshStandardMaterial color="#202832" roughness={0.65} />
      </instancedMesh>
      <instancedMesh
        name="resident-avatar-drone-arms"
        ref={droneArms}
        args={[undefined, undefined, MAX_AVATARS * 2]}
        count={0}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#343e4a" roughness={0.62} />
      </instancedMesh>
      <instancedMesh
        name="resident-avatar-cars"
        ref={cars}
        args={[undefined, undefined, MAX_AVATARS]}
        count={0}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#287ec2" roughness={0.55} />
      </instancedMesh>
      <instancedMesh
        name="resident-avatar-car-cabins"
        ref={carCabins}
        args={[undefined, undefined, MAX_AVATARS]}
        count={0}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#8ec9e8" roughness={0.42} />
      </instancedMesh>
      <instancedMesh
        name="resident-avatar-car-wheels"
        ref={carWheels}
        args={[undefined, undefined, MAX_AVATARS * 4]}
        count={0}
        frustumCulled={false}
      >
        <cylinderGeometry args={[1, 1, 1, 8]} />
        <meshStandardMaterial color="#252a31" roughness={0.9} />
      </instancedMesh>
    </group>
  );
}
