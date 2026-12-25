/** A place on the screen that something passes at a certain second. It comes to rest where `brakes` is set. */
export interface Stop {
  at: number;
  x: number;
  y: number;
  brakes?: boolean;
}

export interface Pose {
  x: number;
  y: number;
  /** In degrees, clockwise. 0 looks to the right. */
  turn: number;
}

/** A smooth way through all stops, on time. */
export function poseAt(stops: readonly Stop[], time: number): Pose {
  let i = 1;
  while (i < stops.length - 1 && stops[i].at < time) i++;
  const [a, b] = [stops[i - 1], stops[i]];
  const span = b.at - a.at;
  const t = Math.min(1, Math.max(0, (time - a.at) / span));
  const along = (axis: 'x' | 'y'): { place: number; speed: number } => {
    const [from, to] = [paceAt(stops, i - 1, axis) * span, paceAt(stops, i, axis) * span];
    const way = b[axis] - a[axis];
    const [bend, twist] = [3 * way - 2 * from - to, from + to - 2 * way];
    return { place: a[axis] + t * (from + t * (bend + t * twist)), speed: from + t * (2 * bend + 3 * t * twist) };
  };
  const [x, y] = [along('x'), along('y')];
  return { x: x.place, y: y.place, turn: (Math.atan2(y.speed, x.speed) * 180) / Math.PI };
}

/** Pixels per second at a stop: what it takes to get from the one before to the one after it. */
function paceAt(stops: readonly Stop[], i: number, axis: 'x' | 'y'): number {
  const [before, after] = [stops[Math.max(0, i - 1)], stops[Math.min(stops.length - 1, i + 1)]];
  return ((after[axis] - before[axis]) / (after.at - before.at)) * (stops[i].brakes ? 0.12 : 1);
}
