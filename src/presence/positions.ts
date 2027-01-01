export type SharedMode = 'walk' | 'bird' | 'drone' | 'car';
export type SharedPose = { mode: SharedMode; height: number; yaw: number };
export type SharedPosition = { id: string; x: number; z: number; pose?: SharedPose };
type Marker = SharedPosition &
  SharedPose & { fromX: number; fromZ: number; fromHeight: number; fromYaw: number; since: number };

const INTERPOLATION_MS = 1_850;
let markers = new Map<string, Marker>();
const listeners = new Set<() => void>();

export const hasSharedPositions = () => markers.size > 0;
export const subscribeSharedPositions = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

function point(marker: Marker, now: number) {
  const t = Math.max(0, Math.min(1, (now - marker.since) / INTERPOLATION_MS));
  const deltaYaw = marker.yaw - marker.fromYaw;
  return {
    x: marker.fromX + (marker.x - marker.fromX) * t,
    z: marker.fromZ + (marker.z - marker.fromZ) * t,
    height: marker.fromHeight + (marker.height - marker.fromHeight) * t,
    yaw: marker.fromYaw + Math.atan2(Math.sin(deltaYaw), Math.cos(deltaYaw)) * t,
  };
}

export function setSharedPositions(positions: SharedPosition[]) {
  const now = performance.now();
  const wasPresent = hasSharedPositions();
  markers = new Map(
    positions.map((position) => {
      const previous = markers.get(position.id);
      const moved = previous && (previous.x !== position.x || previous.z !== position.z);
      const mode = position.pose?.mode ?? 'walk';
      const height = position.pose?.height ?? 0;
      const yaw =
        position.pose?.yaw ??
        (moved ? Math.atan2(position.x - previous.x, position.z - previous.z) : (previous?.yaw ?? 0));
      if (previous && !moved && mode === previous.mode && height === previous.height && yaw === previous.yaw) {
        return [position.id, previous];
      }
      const from = previous ? point(previous, now) : { ...position, height, yaw };
      return [
        position.id,
        {
          ...position,
          mode,
          height,
          yaw,
          fromX: from.x,
          fromZ: from.z,
          fromHeight: from.height,
          fromYaw: from.yaw,
          since: now,
        },
      ];
    }),
  );
  if (wasPresent !== hasSharedPositions()) listeners.forEach((listener) => listener());
}

export function eachSharedPosition(
  now: number,
  reducedMotion: boolean,
  visit: (x: number, z: number, yaw: number, stride: number, mode: SharedMode, height: number) => void,
) {
  for (const marker of markers.values()) {
    const { x, z, yaw, height } = reducedMotion ? marker : point(marker, now);
    const stride =
      reducedMotion || now - marker.since >= INTERPOLATION_MS
        ? 0
        : Math.min(1, Math.hypot(marker.x - marker.fromX, marker.z - marker.fromZ) / 4);
    visit(x, z, yaw, stride, marker.mode, height);
  }
}

export function drawSharedPositions(
  g: CanvasRenderingContext2D,
  scale: number,
  offsetX: number,
  offsetZ: number,
  now: number,
  reducedMotion: boolean,
) {
  if (!markers.size) return;
  g.save();
  g.fillStyle = '#175a80';
  g.strokeStyle = '#fff';
  g.lineWidth = 2;
  eachSharedPosition(now, reducedMotion, (x, z) => {
    g.beginPath();
    g.arc(offsetX + x * scale, offsetZ + z * scale, 5, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  });
  g.restore();
}
