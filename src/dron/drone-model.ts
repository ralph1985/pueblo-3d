import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  RingGeometry,
  Vector3,
  type Quaternion,
} from 'three';

/** Por encima del firme de las calles, que sobresale hasta 20 cm del terreno. */
const SPOT_LIFT = 0.21;
const ARM = 0.09,
  BLADE = 0.068,
  PROP_Y = 0.028;
/** Hélices delanteras verde lima y traseras azul petróleo, para saber hacia dónde apunta. */
const FRONT = '#c6ff14',
  REAR = '#0b7f94';
const CARBON = '#1b1c21',
  BLACK = '#0d0e10',
  TURQUOISE = '#12b9c6',
  COPPER = '#c9772f',
  SILVER = '#c4c8cf',
  RED = '#d9232b',
  TAPE = '#2446d8',
  YELLOW = '#f4bc0c',
  PURPLE = '#8a35bd';
const MOTORS = [
  [-ARM, -ARM],
  [ARM, -ARM],
  [-ARM, ARM],
  [ARM, ARM],
];
const RESTING = 0.9,
  SPINNING = 0.4;

type Part = [BufferGeometry, string];
/** Une las piezas en una sola geometría coloreada por vértice y las libera. */
function merge(parts: Part[]) {
  const positions: number[] = [],
    normals: number[] = [],
    colors: number[] = [];
  for (const [geometry, hex] of parts) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const c = new Color(hex);
    positions.push(...flat.getAttribute('position').array);
    normals.push(...flat.getAttribute('normal').array);
    for (let i = 0; i < flat.getAttribute('position').count; i++) colors.push(c.r, c.g, c.b);
    flat.dispose();
    geometry.dispose();
  }
  const merged = new BufferGeometry();
  merged.setAttribute('position', new Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  merged.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return merged;
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  new BoxGeometry(w, h, d).translate(x, y, z);
const can = (radius: number, height: number, x: number, y: number, z: number, sides = 10) =>
  new CylinderGeometry(radius, radius, height, sides).translate(x, y, z);
/** Barra fina entre dos puntos: brazos, celosía, cables y antena. */
function bar(from: number[], to: number[], width: number, height: number) {
  const [a, b] = [new Vector3(...from), new Vector3(...to)];
  const geometry = new BoxGeometry(width, height, a.distanceTo(b));
  const turn = new Object3D();
  turn.position.copy(a).add(b).multiplyScalar(0.5);
  turn.lookAt(b);
  turn.updateMatrix();
  return geometry.applyMatrix4(turn.matrix);
}

/** Chasis en X de carbono con la electrónica a la vista, motores, soportes rojos, antena y batería. */
function frame() {
  const parts: Part[] = [];
  const add = (hex: string, ...geometries: BufferGeometry[]) => {
    for (const g of geometries) parts.push([g, hex]);
  };

  // Placa inferior y, arriba, la placa alargada y calada en triángulos.
  add(CARBON, box(0.044, 0.005, 0.125, 0, 0, 0.002));
  for (const x of [-0.017, 0.017]) add(CARBON, box(0.006, 0.004, 0.15, x, 0.034, 0.002));
  for (let i = 0; i < 6; i++) {
    const z = -0.07 + i * 0.024,
      side = i % 2 ? 0.015 : -0.015;
    add(CARBON, bar([side, 0.034, z], [-side, 0.034, z + 0.024], 0.0048, 0.003));
  }
  for (const z of [-0.072, 0.002, 0.075]) add(CARBON, box(0.038, 0.004, 0.006, 0, 0.034, z));
  for (const x of [-0.018, 0.018])
    for (const z of [-0.05, 0.008, 0.06]) add(SILVER, can(0.0032, 0.031, x, 0.017, z, 6));

  // Placas de electrónica apiladas y sus cables.
  for (const y of [0.01, 0.019]) add('#14361f', box(0.03, 0.003, 0.034, 0, y, -0.006));
  add('#101216', box(0.026, 0.006, 0.026, 0, 0.0145, -0.006), box(0.028, 0.009, 0.03, 0, 0.012, 0.04));
  add(SILVER, box(0.008, 0.004, 0.012, -0.009, 0.023, 0.002), box(0.006, 0.003, 0.006, 0.008, 0.022, -0.016));
  for (const [hex, x, y] of [
    [YELLOW, 0.019, 0.02],
    [RED, 0.021, 0.012],
    [BLACK, -0.02, 0.016],
    [YELLOW, -0.019, 0.024],
    [RED, -0.022, 0.009],
  ] as const) {
    add(hex, bar([x * 0.6, y + 0.004, -0.03], [x * 1.15, y, 0.012], 0.0028, 0.0028));
    add(hex, bar([x * 1.15, y, 0.012], [x * 0.55, y - 0.004, 0.045], 0.0028, 0.0028));
  }

  MOTORS.forEach(([x, z]) => {
    add(CARBON, bar([x * 0.12, 0, z * 0.12], [x, 0, z], 0.014, 0.007), can(0.0165, 0.007, x, 0, z));
    add(TAPE, bar([x * 0.46, 0, z * 0.46], [x * 0.68, 0, z * 0.68], 0.018, 0.011));
    for (const offset of [-0.004, 0.004])
      add(BLACK, bar([x * 0.2, 0.006, z * 0.2 + offset], [x * 0.9, 0.005, z * 0.9 + offset], 0.0025, 0.0025));
    // Motor: base negra, bobinas cobrizas, campana turquesa y tuerca (plateadas a la derecha).
    add(BLACK, can(0.0165, 0.006, x, 0.0065, z));
    add(COPPER, can(0.0148, 0.007, x, 0.013, z));
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2 + 0.4;
      add(BLACK, box(0.005, 0.007, 0.005, x + Math.cos(a) * 0.0145, 0.013, z + Math.sin(a) * 0.0145));
    }
    add(TURQUOISE, can(0.017, 0.007, x, 0.02, z), can(0.0158, 0.002, x, 0.0095, z));
    add(x > 0 ? SILVER : '#2b2d31', can(0.0062, 0.012, x, 0.034, z, 6));
  });

  // Cámara FPV entre dos placas laterales, al frente.
  for (const x of [-0.015, 0.015]) add(CARBON, box(0.003, 0.032, 0.028, x, 0.018, -0.072));
  add('#26282d', box(0.022, 0.022, 0.018, 0, 0.018, -0.072));
  add(
    BLACK,
    can(0.009, 0.012, 0, 0, 0)
      .rotateX(Math.PI / 2)
      .translate(0, 0.019, -0.086),
  );
  add(
    '#5d7fa8',
    can(0.005, 0.001, 0, 0, 0)
      .rotateX(Math.PI / 2)
      .translate(0, 0.019, -0.0925),
  );

  // Soporte impreso de la cámara de acción: peana y tres aletas.
  add(RED, box(0.044, 0.007, 0.032, 0, 0.0395, -0.058));
  for (const x of [-0.01, 0, 0.01]) {
    add(RED, box(0.0055, 0.018, 0.017, x, 0.051, -0.058));
    add(
      RED,
      can(0.0085, 0.0055, 0, 0, 0)
        .rotateZ(Math.PI / 2)
        .translate(x, 0.06, -0.058),
    );
  }

  add(TAPE, box(0.045, 0.006, 0.021, 0, 0.0365, 0.004));

  // Detrás: soporte rojo de dos patillas, conector de la batería y antena inclinada.
  add(RED, box(0.036, 0.03, 0.012, 0, 0.02, 0.073));
  for (const x of [-0.013, 0.013]) add(RED, bar([x, 0.028, 0.074], [x * 2.1, 0.04, 0.104], 0.007, 0.007));
  add(YELLOW, box(0.018, 0.01, 0.017, 0.006, 0.006, 0.086));
  add(
    BLACK,
    bar([0, 0.035, 0.078], [0, 0.048, 0.104], 0.005, 0.005),
    bar([0, 0.048, 0.104], [0, 0.066, 0.118], 0.005, 0.005),
  );
  add(PURPLE, can(0.0105, 0.018, 0, 0, 0).rotateX(0.65).translate(0, 0.074, 0.125));

  // Batería y correa: no salen en las fotos; se colocan bajo la placa inferior.
  add('#222328', box(0.036, 0.028, 0.082, 0, -0.018, 0.006));
  add(BLACK, box(0.041, 0.038, 0.018, 0, -0.014, 0.006));
  return merge(parts);
}

/** Hélice tripala curva, plana y en blanco: el color lo pone cada instancia. Gira hacia -Z en +X. */
function propeller() {
  // Distancia al eje, borde de ataque y borde de salida: la punta se va hacia atrás.
  const profile = [
    [0.007, -0.005, 0.005],
    [0.022, -0.012, 0.01],
    [0.04, -0.011, 0.013],
    [0.055, -0.004, 0.015],
    [0.064, 0.004, 0.015],
    [BLADE, 0.011, 0.013],
  ];
  const positions: number[] = [];
  for (let i = 0; i + 1 < profile.length; i++) {
    const [r0, a0, b0] = profile[i],
      [r1, a1, b1] = profile[i + 1];
    positions.push(r0, 0, a0, r0, 0, b0, r1, 0, b1, r0, 0, a0, r1, 0, b1, r1, 0, a1);
  }
  const blade = new BufferGeometry();
  blade.setAttribute('position', new Float32BufferAttribute(positions, 3));
  blade.computeVertexNormals();
  const parts: Part[] = [0, 1, 2].map((k) => [blade.clone().rotateY((k * Math.PI * 2) / 3), '#ffffff']);
  parts.push([can(0.008, 0.005, 0, 0, 0, 8), '#ffffff']);
  blade.dispose();
  return merge(parts);
}

/** El disco que dibujan las palas a régimen, con el borde algo más marcado. */
function disc() {
  const ring = (inner: number) => new RingGeometry(inner, BLADE, 24).rotateX(-Math.PI / 2);
  return merge([
    [ring(0.012), '#ffffff'],
    [ring(BLADE - 0.009), '#ffffff'],
  ]);
}

/** Cuadricóptero de carreras y la mancha que proyecta en el suelo. Cuatro llamadas de dibujo, sin sombras reales. */
export function createDroneModel() {
  const body = new Group();
  body.name = 'drone';
  const paint = new MeshLambertMaterial({ vertexColors: true });
  const hull = new Mesh(frame(), paint);
  const translucent = (opacity: number) =>
    new MeshLambertMaterial({
      vertexColors: true,
      transparent: true,
      opacity,
      depthWrite: false,
      side: DoubleSide,
      forceSinglePass: true,
    });
  const plastic = translucent(RESTING),
    blur = translucent(0.44);
  const props = new InstancedMesh(propeller(), plastic, MOTORS.length),
    discs = new InstancedMesh(disc(), blur, MOTORS.length);
  MOTORS.forEach(([x, z], i) => {
    const color = new Color(z < 0 ? FRONT : REAR);
    props.setColorAt(i, color);
    discs.setColorAt(i, color);
    discs.setMatrixAt(i, new Matrix4().makeTranslation(x, PROP_Y, z));
  });
  discs.visible = false;
  // La esfera envolvente de las instancias no se recalcula al girar; el dron siempre está a la vista.
  props.frustumCulled = discs.frustumCulled = false;
  body.add(hull, props, discs);

  const spot = new Mesh(
    new CircleGeometry(0.17, 20).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      color: '#000000',
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    }),
  );
  spot.name = 'drone-spot';

  const dummy = new Object3D();
  dummy.rotation.order = 'YXZ';
  let angle = 0;
  const spin = () => {
    MOTORS.forEach(([x, z], i) => {
      dummy.position.set(x, PROP_Y, z);
      // Las diagonales giran en sentidos contrarios; media vuelta sobre X invierte la curva de la pala.
      const reversed = x * z < 0;
      dummy.rotation.set(reversed ? Math.PI : 0, (reversed ? -angle : angle) + i, 0);
      dummy.updateMatrix();
      props.setMatrixAt(i, dummy.matrix);
    });
    props.instanceMatrix.needsUpdate = true;
  };
  spin();

  return {
    objects: [body, spot],
    /** `spinRate` en radianes por segundo; `ground` es la cota del suelo bajo el dron. */
    update(position: Vector3, attitude: Quaternion, ground: number, spinRate: number, dt: number) {
      body.position.copy(position);
      body.quaternion.copy(attitude);
      discs.visible = spinRate > 0;
      plastic.opacity = spinRate ? SPINNING : RESTING;
      if (spinRate) {
        angle = (angle + spinRate * dt) % (Math.PI * 2);
        spin();
      }
      const height = Math.max(0, position.y - ground);
      // Posado, se queda justo debajo del cuerpo para no oscurecerlo.
      spot.position.set(position.x, Math.min(ground + SPOT_LIFT, position.y - 0.01), position.z);
      spot.scale.setScalar(1 + Math.min(height, 40) * 0.08);
      spot.material.opacity = 0.5 / (1 + height * 0.08);
    },
    dispose() {
      for (const o of [body, spot]) o.removeFromParent();
      for (const m of [hull, props, discs, spot]) m.geometry.dispose();
      for (const m of [props, discs]) m.dispose();
      for (const m of [paint, plastic, blur]) m.dispose();
      spot.material.dispose();
    },
  };
}
export type DroneModel = ReturnType<typeof createDroneModel>;
