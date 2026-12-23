/** A rope's centre line on the screen: x, y in CSS pixels, then height above the board. */
export interface ScreenRope {
  id: number;
  points: ArrayLike<number>;
  /** True when nothing lies on the rope. */
  free: boolean;
}

export interface PickOptions {
  /** Half the thickness of a rope on the screen. */
  bodyRadius: number;
  /** A finger may land this far from a rope. */
  maxDistance: number;
  /** A free rope wins if it is at most this much farther away than a blocked one. */
  forgiveness: number;
}

/**
 * Finds the rope a finger meant. On a crossing the highest rope wins, elsewhere the nearest.
 * Fingers are thick, so a free rope right beside a blocked one gets the benefit of the doubt.
 */
export function pickRope(ropes: readonly ScreenRope[], x: number, y: number, options: PickOptions): number | null {
  const { bodyRadius, maxDistance, forgiveness } = options;
  const near = ropes
    .map((rope) => ({ rope, ...closest(rope.points, x, y) }))
    .filter(({ distance }) => distance <= maxDistance);
  if (near.length === 0) return null;

  const better = (a: (typeof near)[number], b: (typeof near)[number]) =>
    (a.distance <= bodyRadius && b.distance <= bodyRadius ? a.height > b.height : a.distance < b.distance);
  const best = near.reduce((winner, next) => (better(next, winner) ? next : winner));
  if (best.rope.free) return best.rope.id;

  const kind = near.filter(({ rope, distance }) => rope.free && distance <= best.distance + forgiveness);
  if (kind.length === 0) return best.rope.id;
  return kind.reduce((winner, next) => (next.distance < winner.distance ? next : winner)).rope.id;
}

function closest(points: ArrayLike<number>, x: number, y: number): { distance: number; height: number } {
  let distance = Infinity;
  let height = 0;
  for (let i = 3; i < points.length; i += 3) {
    const ax = points[i - 3];
    const ay = points[i - 2];
    const dx = points[i] - ax;
    const dy = points[i + 1] - ay;
    const lengthSq = dx * dx + dy * dy || 1;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / lengthSq));
    const d = Math.hypot(x - ax - dx * t, y - ay - dy * t);
    if (d < distance) {
      distance = d;
      height = points[i - 1] + (points[i + 2] - points[i - 1]) * t;
    }
  }
  return { distance, height };
}
