// Outlines of the containers drawn on the generator screen, and how each divides into servings.
// A container is half an outline, turned about its middle, so its volume follows from the drawing:
// every band holds the same amount. Dimensions are those of common packages, in millimetres. The
// drawing helps the reader; every figure on the screen comes from the API.

/** Height from the base, radius there, and how the outline arrives at it. */
type Point = readonly [height: number, radius: number, curve: 'line' | 'both' | 'out' | 'in'];

export type VesselKind =
  'wine' | 'fortified' | 'spirit' | 'longneck' | 'can' | 'sleek' | 'cask' | 'keg';

export interface VesselShape {
  height: number;
  /** Where the closure starts and ends, if there is one. */
  cap: readonly [number, number] | null;
  points: readonly Point[];
  wall: number;
  /** The volume the drawing stands for, in mL. */
  ml: number;
  /** Where a label sits: its lower and upper edge. */
  label: readonly [number, number];
}

export const VESSELS: Readonly<Record<VesselKind, VesselShape>> = {
  wine: {
    height: 300,
    cap: [248, 300],
    points: [
      [0, 33, 'line'],
      [3, 36.4, 'out'],
      [6, 37, 'out'],
      [188, 37, 'line'],
      [232, 15, 'both'],
      [247, 14.2, 'line'],
      [290, 14, 'line'],
      [291, 15.2, 'line'],
      [298, 15.2, 'line'],
      [300, 14.2, 'in'],
    ],
    wall: 2.2,
    ml: 750,
    label: [58, 150],
  },
  fortified: {
    height: 292,
    cap: [262, 292],
    points: [
      [0, 34, 'line'],
      [3, 37.4, 'out'],
      [6, 38, 'out'],
      [168, 39.5, 'line'],
      [190, 31, 'in'],
      [202, 17, 'out'],
      [222, 17.5, 'both'],
      [240, 16.5, 'both'],
      [262, 14, 'both'],
      [282, 14, 'line'],
      [283, 15.5, 'line'],
      [290, 15.5, 'line'],
      [292, 14.5, 'in'],
    ],
    wall: 2.4,
    ml: 750,
    label: [50, 136],
  },
  spirit: {
    height: 262,
    cap: [214, 262],
    points: [
      [0, 40, 'line'],
      [2, 42, 'out'],
      [4, 42.5, 'out'],
      [160, 42.5, 'line'],
      [178, 37, 'in'],
      [190, 17, 'both'],
      [213, 15, 'both'],
      [214, 17.5, 'line'],
      [258, 17.5, 'line'],
      [262, 16, 'in'],
    ],
    wall: 3,
    ml: 700,
    label: [44, 130],
  },
  longneck: {
    height: 232,
    cap: [219, 232],
    points: [
      [0, 27.5, 'line'],
      [3, 30, 'out'],
      [5, 30.5, 'out'],
      [128, 30.5, 'line'],
      [178, 14, 'both'],
      [216, 12.6, 'line'],
      [217, 13.6, 'line'],
      [221, 13.6, 'line'],
      [222, 15.2, 'line'],
      [230, 14.4, 'line'],
      [232, 12.6, 'out'],
    ],
    wall: 2,
    ml: 330,
    label: [36, 104],
  },
  can: {
    height: 132,
    cap: null,
    points: [
      [0, 24.5, 'line'],
      [2, 25.5, 'out'],
      [10, 33, 'both'],
      [116, 33, 'line'],
      [126, 27, 'both'],
      [129, 27, 'line'],
      [130, 28, 'line'],
      [132, 28, 'line'],
    ],
    wall: 0.4,
    ml: 375,
    label: [30, 92],
  },
  sleek: {
    height: 156,
    cap: null,
    points: [
      [0, 22.5, 'line'],
      [2, 23.5, 'out'],
      [9, 29, 'both'],
      [141, 29, 'line'],
      [150, 25, 'both'],
      [153, 25, 'line'],
      [154, 26, 'line'],
      [156, 26, 'line'],
    ],
    wall: 0.4,
    ml: 330,
    label: [36, 108],
  },
  cask: {
    height: 190,
    cap: null,
    points: [
      [0, 56, 'line'],
      [190, 56, 'line'],
    ],
    wall: 0,
    ml: 2000,
    label: [70, 150],
  },
  keg: {
    height: 340,
    cap: null,
    points: [
      [0, 86, 'line'],
      [8, 92, 'out'],
      [60, 96, 'both'],
      [66, 101, 'both'],
      [74, 101, 'line'],
      [80, 96, 'both'],
      [250, 96, 'line'],
      [256, 101, 'both'],
      [264, 101, 'line'],
      [270, 96, 'both'],
      [318, 92, 'both'],
      [322, 84, 'both'],
      [340, 84, 'line'],
    ],
    wall: 2,
    ml: 30_000,
    label: [110, 230],
  },
};

/** More bands than this would run together, so the container is drawn full instead. */
export const MAX_BANDS = 300;
/** Step of the volume sum, in mm of height. */
const STEP = 0.5;

const CURVES: Readonly<Record<Point[2], (t: number) => number>> = {
  line: (t) => t,
  both: (t) => t * t * (3 - 2 * t),
  out: (t) => Math.sqrt(1 - (1 - t) * (1 - t)),
  in: (t) => 1 - Math.sqrt(1 - t * t),
};

/** Outside radius at a height above the base. */
export function radiusAt(shape: VesselShape, height: number): number {
  const { points } = shape;
  for (let i = 1; i < points.length; i++) {
    const [y1, r1, curve] = points[i]!;
    if (height > y1) continue;
    const [y0, r0] = points[i - 1]!;
    return r0 + (r1 - r0) * CURVES[curve]((height - y0) / (y1 - y0 || 1));
  }
  return points[points.length - 1]![1];
}

export const widestRadius = (shape: VesselShape) => Math.max(...shape.points.map((p) => p[1]));

/** The outline as an SVG path: base at y = 0, centred on x = 0, growing towards negative y. */
export function outlinePath(shape: VesselShape, inset = 0): string {
  const heights = new Set(shape.points.map((p) => p[0]));
  for (let y = 0; y < shape.height; y += 1.5) heights.add(y);
  const right = [...heights]
    .filter((y) => y >= inset)
    .sort((a, b) => a - b)
    .map((y) => [Math.max(1, radiusAt(shape, y) - inset), y] as const);
  const left = right.map(([r, y]) => [-r, y] as const).reverse();
  return `M${[...right, ...left].map(([x, y]) => `${x.toFixed(2)} ${(-y).toFixed(2)}`).join('L')}Z`;
}

/**
 * Heights at which the container holds 0, 1, 2 … servings, the last being its fill level. Bands of
 * equal volume grow taller where the container narrows. Without a usable serving the container
 * is one band; without a volume it is empty.
 */
export function servingLevels(
  shape: VesselShape,
  totalMl: number | null,
  servingMl: number | null,
): number[] {
  const usable = (value: number | null): value is number =>
    value !== null && Number.isFinite(value) && value > 0;
  if (!usable(totalMl)) return [];
  const wanted = usable(servingMl) && servingMl <= totalMl ? totalMl / servingMl : 1;
  const servings = wanted > MAX_BANDS ? 1 : wanted;

  const top = shape.cap ? shape.cap[0] - 3 : shape.height * 0.93;
  const held = [0];
  for (let y = shape.wall; y < top; y += STEP) {
    held.push(held[held.length - 1]! + (radiusAt(shape, y) - shape.wall) ** 2);
  }
  const full = held[held.length - 1]!;
  const levels = [shape.wall];
  let i = 0;
  // A remainder too small to see (12.0000001 servings) does not get a band of its own.
  for (let n = 1; n < servings + 1 - 1e-6; n++) {
    const target = full * Math.min(1, n / servings);
    while (i < held.length - 1 && held[i]! < target) i++;
    levels.push(shape.wall + i * STEP);
  }
  return levels;
}
