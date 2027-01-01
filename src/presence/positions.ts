export type SharedPosition = { id: string; x: number; z: number };
type Marker = SharedPosition & { fromX: number; fromZ: number; since: number };

const INTERPOLATION_MS = 1_850;
let markers = new Map<string, Marker>();

function point(marker: Marker, now: number) {
  const t = Math.max(0, Math.min(1, (now - marker.since) / INTERPOLATION_MS));
  return {
    x: marker.fromX + (marker.x - marker.fromX) * t,
    z: marker.fromZ + (marker.z - marker.fromZ) * t,
  };
}

export function setSharedPositions(positions: SharedPosition[]) {
  const now = performance.now();
  markers = new Map(
    positions.map((position) => {
      const previous = markers.get(position.id);
      if (previous?.x === position.x && previous.z === position.z) return [position.id, previous];
      const from = previous ? point(previous, now) : position;
      return [position.id, { ...position, fromX: from.x, fromZ: from.z, since: now }];
    }),
  );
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
  for (const marker of markers.values()) {
    const { x, z } = reducedMotion ? marker : point(marker, now);
    g.beginPath();
    g.arc(offsetX + x * scale, offsetZ + z * scale, 5, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  g.restore();
}
