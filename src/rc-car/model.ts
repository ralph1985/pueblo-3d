import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  TorusGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { CarPose, CarState } from './physics.ts';
import { HALF_TRACK, HALF_WHEELBASE, HUB_DROOP_Y, WHEELS, WHEEL_RADIUS, WHEEL_WIDTH } from './spec.ts';

const PAINT = '#d9661f',
  ACCENT = '#f2e9d8',
  GLASS = '#1d2b36',
  CHASSIS = '#3a3d42',
  PLASTIC = '#17181a',
  RUBBER = '#2b2b2e',
  RIM = '#c9ccd1',
  METAL = '#9aa0a8',
  ARM = '#5d626b',
  SPRING = '#c8322b';

/** Deja la geometría lista para juntarla con otras: sin índice, sin UV y con su color por vértice. */
function paint(g: BufferGeometry, color: string) {
  const out = g.index ? g.toNonIndexed() : g;
  if (out !== g) g.dispose();
  out.deleteAttribute('uv');
  out.clearGroups();
  const c = new Color(color),
    n = out.attributes.position.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
  out.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return out;
}

function merge(parts: BufferGeometry[]) {
  const g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return g;
}

const box = (color: string, w: number, h: number, d: number, x = 0, y = 0, z = 0, rx = 0, rz = 0) =>
  paint(new BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).translate(x, y, z), color);

/** Barra entre dos puntos. */
function rod(color: string, a: [number, number, number], b: [number, number, number], r: number) {
  const va = new Vector3(...a),
    d = new Vector3(...b).sub(va);
  const g = new CylinderGeometry(r, r, d.length(), 6);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.clone().normalize()));
  g.translate(va.x + d.x / 2, va.y + d.y / 2, va.z + d.z / 2);
  return paint(g, color);
}

/** Perfil lateral (z, y) extruido a lo ancho, con los cantos achaflanados. */
function profile(color: string, points: [number, number][], width: number, bevel = 0.008) {
  const shape = new Shape();
  points.forEach(([z, y], i) => (i ? shape.lineTo(-z, y) : shape.moveTo(-z, y)));
  const g = new ExtrudeGeometry(shape, {
    depth: width - 2 * bevel,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelOffset: -bevel,
    bevelSegments: 1,
  });
  // El perfil queda en el plano z-y y el grosor, a lo ancho.
  g.translate(0, 0, -(width - 2 * bevel) / 2).rotateY(Math.PI / 2);
  return paint(g, color);
}

function bodyGeometry() {
  const parts: BufferGeometry[] = [
    // Chasis: bañera baja, con los largueros laterales y la protección inferior.
    box(CHASSIS, 0.13, 0.03, 0.34, 0, -0.042, 0),
    box(PLASTIC, 0.05, 0.016, 0.22, -0.095, -0.05, 0),
    box(PLASTIC, 0.05, 0.016, 0.22, 0.095, -0.05, 0),
    box(METAL, 0.085, 0.045, 0.075, 0, -0.008, 0.095),
    box(PLASTIC, 0.075, 0.03, 0.1, -0.035, -0.015, -0.02),
    // Diferenciales.
    box(PLASTIC, 0.085, 0.052, 0.07, 0, -0.033, -HALF_WHEELBASE),
    box(PLASTIC, 0.085, 0.052, 0.07, 0, -0.033, HALF_WHEELBASE),
  ];
  for (const end of [-1, 1]) {
    const z = end * HALF_WHEELBASE;
    parts.push(
      // Torretas de los amortiguadores.
      box(PLASTIC, 0.17, 0.03, 0.014, 0, 0.052, z - end * 0.03),
      box(PLASTIC, 0.05, 0.085, 0.014, 0, 0.012, z - end * 0.03),
      // Parachoques.
      box(PLASTIC, 0.22, 0.022, 0.026, 0, -0.038, end * 0.275),
      rod(PLASTIC, [-0.05, -0.035, z + end * 0.02], [-0.08, -0.038, end * 0.275], 0.008),
      rod(PLASTIC, [0.05, -0.035, z + end * 0.02], [0.08, -0.038, end * 0.275], 0.008),
    );
  }
  parts.push(
    // Carrocería: morro corto y afilado, cabina adelantada y caja trasera baja.
    profile(
      PAINT,
      [
        [-0.265, -0.002],
        [-0.255, 0.04],
        [-0.13, 0.064],
        [0.07, 0.064],
        [0.1, 0.045],
        [0.235, 0.045],
        [0.245, 0.012],
        [0.1, 0.008],
        [-0.12, -0.004],
      ],
      0.19,
    ),
    profile(
      GLASS,
      [
        [-0.135, 0.062],
        [-0.075, 0.118],
        [0.035, 0.118],
        [0.065, 0.062],
      ],
      0.15,
    ),
    profile(
      PAINT,
      [
        [-0.08, 0.112],
        [-0.066, 0.13],
        [0.028, 0.13],
        [0.042, 0.112],
      ],
      0.156,
    ),
    // Pilares.
    rod(PAINT, [-0.074, 0.062, -0.135], [-0.074, 0.115, -0.077], 0.006),
    rod(PAINT, [0.074, 0.062, -0.135], [0.074, 0.115, -0.077], 0.006),
    rod(PAINT, [-0.074, 0.062, 0.058], [-0.074, 0.115, 0.033], 0.008),
    rod(PAINT, [0.074, 0.062, 0.058], [0.074, 0.115, 0.033], 0.008),
    // Faros, pilotos y franja clara del capó.
    box(ACCENT, 0.045, 0.014, 0.012, -0.055, 0.026, -0.26),
    box(ACCENT, 0.045, 0.014, 0.012, 0.055, 0.026, -0.26),
    box(SPRING, 0.035, 0.012, 0.008, -0.065, 0.03, 0.245),
    box(SPRING, 0.035, 0.012, 0.008, 0.065, 0.03, 0.245),
    box(ACCENT, 0.05, 0.004, 0.128, 0, 0.0535, -0.192, -0.19),
    // Arco antivuelco y antena.
    rod(PLASTIC, [-0.08, 0.045, 0.14], [-0.07, 0.115, 0.075], 0.007),
    rod(PLASTIC, [0.08, 0.045, 0.14], [0.07, 0.115, 0.075], 0.007),
    rod(PLASTIC, [-0.07, 0.115, 0.075], [0.07, 0.115, 0.075], 0.007),
    rod(PLASTIC, [0.055, 0.045, 0.085], [0.062, 0.25, 0.13], 0.0025),
    box(SPRING, 0.012, 0.016, 0.012, 0.062, 0.256, 0.131),
    // Alerón sobre dos soportes, con las derivas.
    rod(PLASTIC, [-0.06, 0.04, 0.205], [-0.065, 0.122, 0.245], 0.006),
    rod(PLASTIC, [0.06, 0.04, 0.205], [0.065, 0.122, 0.245], 0.006),
    box(PAINT, 0.25, 0.008, 0.075, 0, 0.128, 0.252, 0.16),
    box(PLASTIC, 0.008, 0.04, 0.085, -0.128, 0.126, 0.252),
    box(PLASTIC, 0.008, 0.04, 0.085, 0.128, 0.126, 0.252),
  );
  // Aletas sobre las ruedas, pegadas a la carrocería y con hueco para el recorrido.
  for (const side of [-1, 1]) {
    parts.push(
      box(PLASTIC, 0.035, 0.01, 0.09, side * 0.108, 0.04, -0.175),
      box(PLASTIC, 0.035, 0.01, 0.09, side * 0.108, 0.034, 0.175),
    );
  }
  return merge(parts);
}

/** Rueda con el eje en x y la cara de la llanta hacia +x. */
function wheelGeometry() {
  const R = WHEEL_RADIUS,
    W = WHEEL_WIDTH;
  const across = (g: BufferGeometry) => g.rotateZ(-Math.PI / 2);
  const parts: BufferGeometry[] = [
    // Cubierta: banda y flancos, abierta por dentro.
    paint(across(new CylinderGeometry(R - 0.011, R - 0.011, W * 0.86, 20, 1, true)), RUBBER),
    paint(new TorusGeometry(R - 0.024, 0.013, 6, 20).rotateY(Math.PI / 2).translate(W * 0.33, 0, 0), RUBBER),
    paint(new TorusGeometry(R - 0.024, 0.013, 6, 20).rotateY(Math.PI / 2).translate(-W * 0.33, 0, 0), RUBBER),
    // Llanta: fondo, aro, radios y tuerca.
    paint(across(new CylinderGeometry(R * 0.6, R * 0.6, W * 0.45, 16)), PLASTIC),
    paint(new TorusGeometry(R * 0.57, 0.005, 4, 20).rotateY(Math.PI / 2).translate(W * 0.36, 0, 0), RIM),
    paint(across(new CylinderGeometry(0.013, 0.016, 0.024, 8)).translate(W * 0.33, 0, 0), METAL),
  ];
  for (let i = 0; i < 6; i++)
    parts.push(
      paint(
        new BoxGeometry(0.009, R * 0.55, 0.012).translate(W * 0.31, R * 0.3, 0).rotateX((i / 6) * Math.PI * 2),
        RIM,
      ),
    );
  // Tacos en espiga.
  const lugs = 12;
  for (let i = 0; i < lugs; i++)
    for (const side of [-1, 1])
      parts.push(
        paint(
          new BoxGeometry(W * 0.52, 0.013, 0.017)
            .rotateY(side * 0.45)
            .translate(side * W * 0.24, R - 0.0065, 0)
            .rotateX(((i + (side > 0 ? 0.5 : 0)) / lugs) * Math.PI * 2),
          RUBBER,
        ),
      );
  return merge(parts);
}

/** Muelle de 1 m a lo largo de y, con la botella del amortiguador dentro. */
function shockGeometry() {
  const points: Vector3[] = [];
  const turns = 6;
  for (let i = 0; i <= turns * 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    points.push(new Vector3(Math.cos(a) * 0.023, 0.12 + (i / (turns * 8)) * 0.76, Math.sin(a) * 0.023));
  }
  return merge([
    paint(new TubeGeometry(new CatmullRomCurve3(points), turns * 8, 0.0055, 4), SPRING),
    paint(new CylinderGeometry(0.012, 0.012, 0.5, 8).translate(0, 0.72, 0), METAL),
    paint(new CylinderGeometry(0.004, 0.004, 0.6, 6).translate(0, 0.3, 0), RIM),
  ]);
}

const shadowMaterial = () =>
  new MeshBasicMaterial({
    color: 0x000000,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

/** Mancha de contacto: un rectángulo de esquinas redondas, oscuro en el centro y transparente al borde. */
function shadowGeometry() {
  const N = 24,
    position: number[] = [],
    color: number[] = [];
  const vertex = (k: number, scale: number, alpha: number) => {
    const a = (k / N) * Math.PI * 2,
      round = (v: number) => Math.sign(v) * Math.abs(v) ** 0.55;
    position.push(round(Math.cos(a)) * 0.29 * scale, 0, round(Math.sin(a)) * 0.34 * scale);
    color.push(1, 1, 1, alpha);
  };
  const center = () => {
    position.push(0, 0, 0);
    color.push(1, 1, 1, 0.55);
  };
  for (let k = 0; k < N; k++) {
    center();
    vertex(k + 1, 0.6, 0.45);
    vertex(k, 0.6, 0.45);
    vertex(k, 0.6, 0.45);
    vertex(k + 1, 0.6, 0.45);
    vertex(k + 1, 1, 0);
    vertex(k, 0.6, 0.45);
    vertex(k + 1, 1, 0);
    vertex(k, 1, 0);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('color', new Float32BufferAttribute(color, 4));
  return g;
}

export type CarModel = ReturnType<typeof createCarModel>;

/**
 * Modelo procedural en cinco llamadas de dibujo: carrocería, ruedas, brazos, amortiguadores y sombra.
 * `material` permite darle el de la escena (por ejemplo, con las farolas); lo libera `dispose`.
 */
export function createCarModel(
  material: Material = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.65,
    metalness: 0.1,
  }),
) {
  const group = new Group();
  group.name = 'rc-car';
  const vehicle = new Group();
  const shadow = new Mesh(shadowGeometry(), shadowMaterial());
  shadow.name = 'rc-car-shadow';
  shadow.renderOrder = 1;
  group.add(vehicle, shadow);
  const body = new Mesh(bodyGeometry(), material);
  const wheels = new InstancedMesh(wheelGeometry(), material, 4);
  // Por rueda: dos brazos y el palier.
  const arms = new InstancedMesh(paint(new BoxGeometry(1, 1, 1), ARM), material, 12);
  const shocks = new InstancedMesh(shockGeometry(), material, 4);
  for (const mesh of [body, wheels, arms, shocks]) {
    // Sin sombra propia: la del sol del pueblo solo se redibuja al andar y quedaría congelada.
    mesh.receiveShadow = true;
    // Las instancias se mueven y el coche está siempre cerca de la cámara.
    mesh.frustumCulled = false;
    if (mesh !== body) (mesh as InstancedMesh).instanceMatrix.setUsage(DynamicDrawUsage);
    vehicle.add(mesh);
  }

  const matrix = new Matrix4(),
    quat = new Quaternion(),
    spin = new Quaternion(),
    pos = new Vector3(),
    scale = new Vector3(),
    one = new Vector3(1, 1, 1),
    from = new Vector3(),
    to = new Vector3(),
    dir = new Vector3(),
    X = new Vector3(1, 0, 0),
    Y = new Vector3(0, 1, 0);

  /** Coloca en `mesh` una pieza unitaria que va de `from` a `to`. */
  function stretch(mesh: InstancedMesh, index: number, axis: Vector3, w: number, t: number) {
    dir.subVectors(to, from);
    const length = dir.length();
    quat.setFromUnitVectors(axis, dir.divideScalar(length));
    if (axis === X) scale.set(length, t, w);
    else scale.set(w, length, w);
    pos.addVectors(from, to).multiplyScalar(0.5);
    if (axis === Y) pos.copy(from);
    mesh.setMatrixAt(index, matrix.compose(pos, quat, scale));
  }

  function setWheels(compression: ArrayLike<number>, steer: number, roll: number) {
    WHEELS.forEach((w, i) => {
      const side = Math.sign(w.x),
        y = HUB_DROOP_Y + compression[i];
      // La llanta mira hacia fuera: en la izquierda la rueda va girada media vuelta.
      quat.setFromAxisAngle(Y, (w.front ? -steer : 0) + (side < 0 ? Math.PI : 0));
      spin.setFromAxisAngle(X, -roll * side);
      pos.set(w.x, y, w.z);
      wheels.setMatrixAt(i, matrix.compose(pos, quat.multiply(spin), one));

      const inner = w.x - side * 0.035,
        endward = Math.sign(w.z);
      from.set(side * 0.045, -0.052, w.z);
      to.set(inner, y - 0.022, w.z);
      stretch(arms, i * 3, X, 0.042, 0.012);
      from.set(side * 0.045, -0.002, w.z - endward * 0.01);
      to.set(inner, y + 0.026, w.z);
      stretch(arms, i * 3 + 1, X, 0.016, 0.009);
      from.set(side * 0.04, -0.03, w.z);
      to.set(inner, y, w.z);
      stretch(arms, i * 3 + 2, X, 0.011, 0.011);

      from.set(w.x - side * 0.058, y - 0.018, w.z - endward * 0.033);
      to.set(side * 0.082, 0.062, w.z - endward * 0.033);
      stretch(shocks, i, Y, 1, 1);
    });
    wheels.instanceMatrix.needsUpdate = arms.instanceMatrix.needsUpdate = shocks.instanceMatrix.needsUpdate = true;
  }
  const rest = [0.035, 0.035, 0.035, 0.035];
  setWheels(rest, 0, 0);

  let triangles = 0;
  for (const mesh of [body, wheels, arms, shocks])
    triangles += (mesh.geometry.attributes.position.count / 3) * (mesh === body ? 1 : (mesh as InstancedMesh).count);

  return {
    group,
    triangles,
    /** `ground`: la misma altura de rodadura que la física. */
    update(car: CarState, pose: CarPose, ground: (x: number, z: number) => number) {
      vehicle.position.copy(pose.position);
      vehicle.quaternion.copy(pose.quaternion);
      setWheels(car.compression, car.steerAngle, car.wheelSpin);
      // La sombra se pega al suelo, no a la carrocería: se inclina como él y se apaga al saltar.
      const [fl, fr, rl, rr] = car.wheelGround;
      const x = pose.position.x,
        z = pose.position.z,
        floor = ground(x, z);
      shadow.position.set(x, floor + 0.012, z);
      shadow.rotation.set(
        Math.atan((fl + fr - rl - rr) / (4 * HALF_WHEELBASE)),
        pose.yaw,
        Math.atan((fr + rr - fl - rl) / (4 * HALF_TRACK)),
        'YXZ',
      );
      const air = Math.max(0, pose.position.y - floor - 0.13);
      shadow.material.opacity = Math.max(0, 1 - air / 1.2);
      shadow.scale.setScalar(1 + air * 0.3);
    },
    dispose() {
      group.removeFromParent();
      for (const mesh of [body, wheels, arms, shocks]) mesh.geometry.dispose();
      for (const mesh of [wheels, arms, shocks]) mesh.dispose();
      material.dispose();
      shadow.geometry.dispose();
      shadow.material.dispose();
    },
  };
}
