/** Shapes for the pictures, as plain lists of points. x grows to the right, y grows downwards. */
export type Point = readonly [x: number, y: number];

export interface Path {
  points: readonly Point[];
  closed: boolean;
}

const RAD = Math.PI / 180;

/** The smallest upright rectangle around some points. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function boxOf(points: readonly Point[]): Box {
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  for (const [x, y] of points) {
    if (x < box.left) box.left = x;
    if (x > box.right) box.right = x;
    if (y < box.top) box.top = y;
    if (y > box.bottom) box.bottom = y;
  }
  return box;
}

/** Things inside two boxes are never closer to each other than this. Saves a lot of measuring. */
export const gapBetween = (a: Box, b: Box): number =>
  Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom);

export const gapTo = ([x, y]: Point, box: Box): number => Math.max(box.left - x, x - box.right, box.top - y, y - box.bottom);

export const distance = (a: Point, b: Point): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** A smooth open line through the given points. */
export const curve = (...through: Point[]): Path => ({ points: spline(through, false), closed: false });

/** A smooth closed shape through the given points. */
export const loop = (...through: Point[]): Path => ({ points: spline(through, true), closed: true });

/** An open line with straight legs and rounded corners. */
export const line = (radius: number, ...corners: Point[]): Path => ({
  points: roundCorners(corners, radius, false), closed: false,
});

/** A closed shape with straight sides and rounded corners. */
export const shape = (radius: number, ...corners: Point[]): Path => ({
  points: roundCorners(corners, radius, true), closed: true,
});

export const box = (x: number, y: number, width: number, height: number, radius = 0): Path =>
  shape(radius, [x, y], [x + width, y], [x + width, y + height], [x, y + height]);

/** Part of a circle or ellipse. Angles in degrees: 0 is right, 90 is down. */
export function arc(x: number, y: number, rx: number, from: number, to: number, ry = rx): Path {
  const steps = Math.max(4, Math.ceil((Math.abs(to - from) * RAD * Math.max(rx, ry)) / 1.2));
  const points: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const angle = (from + ((to - from) * i) / steps) * RAD;
    points.push([x + Math.cos(angle) * rx, y + Math.sin(angle) * ry]);
  }
  return { points, closed: false };
}

export function ellipse(x: number, y: number, rx: number, ry: number, tilt = 0): Path {
  const ring = arc(x, y, rx, -90, 270, ry).points.slice(0, -1);
  const path = { points: ring, closed: true };
  return tilt ? turn(path, tilt, x, y) : path;
}

export const circle = (x: number, y: number, r: number): Path => ellipse(x, y, r, r);

/** The outline of a thick line with round ends. */
export function ribbon(path: Path, width: number): Path {
  const points = resample(path, 1.2);
  const half = width / 2;
  const left: Point[] = [];
  const right: Point[] = [];
  points.forEach((point, i) => {
    const [dx, dy] = directionAt(points, i, path.closed);
    left.push([point[0] - dy * half, point[1] + dx * half]);
    right.push([point[0] + dy * half, point[1] - dx * half]);
  });
  const cap = (at: number, sign: number): Point[] => {
    const [dx, dy] = directionAt(points, at, false);
    const base = Math.atan2(dy, dx) + (sign * Math.PI) / 2;
    return [1, 2, 3, 4].map((k): Point => {
      const angle = base - (k / 5) * Math.PI;
      return [points[at][0] + Math.cos(angle) * half, points[at][1] + Math.sin(angle) * half];
    });
  };
  return {
    points: [...left, ...cap(points.length - 1, 1), ...right.reverse(), ...cap(0, -1)],
    closed: true,
  };
}

const map = (path: Path, change: (point: Point) => Point): Path => ({
  points: path.points.map(change), closed: path.closed,
});

export const move = (path: Path, dx: number, dy: number): Path => map(path, ([x, y]) => [x + dx, y + dy]);

export const grow = (path: Path, factor: number, x: number, y: number, factorY = factor): Path =>
  map(path, (p) => [x + (p[0] - x) * factor, y + (p[1] - y) * factorY]);

/** Mirror image. The default axis is the middle of a picture. */
export const flip = (path: Path, axis = 50): Path => map(path, ([x, y]) => [axis * 2 - x, y]);

export function turn(path: Path, degrees: number, x: number, y: number): Path {
  const cos = Math.cos(degrees * RAD);
  const sin = Math.sin(degrees * RAD);
  return map(path, (p) => {
    const dx = p[0] - x;
    const dy = p[1] - y;
    return [x + dx * cos - dy * sin, y + dx * sin + dy * cos];
  });
}

export const reversed = (path: Path): Path => ({ points: [...path.points].reverse(), closed: path.closed });

/** Several open lines in a row as one line. */
export const join = (...paths: Path[]): Path => ({ points: paths.flatMap((path) => path.points), closed: false });

/** The same line, but treated as a filled shape. */
export const closed = (path: Path): Path => ({ points: path.points, closed: true });

/** A piece of a line, from 0 (start) to 1 (end). Values above 1 go round a closed shape again. */
export function part(path: Path, from: number, to: number): Path {
  const points = resample(path, 0.8);
  const count = points.length;
  const last = path.closed ? count : count - 1;
  const piece: Point[] = [];
  for (let i = Math.round(from * last); i <= Math.round(to * last); i++) {
    piece.push(points[path.closed ? ((i % count) + count) % count : Math.min(i, last)]);
  }
  return { points: piece, closed: false };
}

export function lengthOf(path: Path): number {
  const { points } = path;
  let sum = path.closed ? distance(points[points.length - 1], points[0]) : 0;
  for (let i = 1; i < points.length; i++) sum += distance(points[i - 1], points[i]);
  return sum;
}

/** Points at equal distances of about `step`. A closed path does not repeat its first point. */
export function resample(path: Path, step: number): Point[] {
  const source = path.closed ? [...path.points, path.points[0]] : path.points;
  const total = lengthOf(path);
  const count = Math.max(path.closed ? 3 : 1, Math.round(total / step));
  const result: Point[] = [source[0]];
  let index = 1;
  let passed = 0;
  let span = distance(source[0], source[1]);
  for (let i = 1; i <= count; i++) {
    const target = (total * i) / count;
    while (passed + span < target - 1e-9 && index < source.length - 1) {
      passed += span;
      index++;
      span = distance(source[index - 1], source[index]);
    }
    result.push(mix(source[index - 1], source[index], span === 0 ? 0 : Math.min(1, (target - passed) / span)));
  }
  if (path.closed) result.pop();
  return result;
}

/** Unit vector along a list of points. */
export function directionAt(points: readonly Point[], i: number, isClosed = false): Point {
  const count = points.length;
  const before = isClosed ? points[(i - 1 + count) % count] : points[Math.max(0, i - 1)];
  const after = isClosed ? points[(i + 1) % count] : points[Math.min(count - 1, i + 1)];
  const size = distance(before, after) || 1;
  return [(after[0] - before[0]) / size, (after[1] - before[1]) / size];
}

function roundCorners(corners: readonly Point[], radius: number, isClosed: boolean): Point[] {
  const count = corners.length;
  const result: Point[] = [];
  corners.forEach((corner, i) => {
    const isEnd = !isClosed && (i === 0 || i === count - 1);
    if (isEnd || radius === 0) {
      result.push(corner);
      return;
    }
    const before = corners[(i - 1 + count) % count];
    const after = corners[(i + 1) % count];
    const reach = Math.min(radius, distance(corner, before) * 0.48, distance(corner, after) * 0.48);
    const start = mix(corner, before, reach / distance(corner, before));
    const end = mix(corner, after, reach / distance(corner, after));
    const steps = Math.max(2, Math.ceil(reach / 0.9));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      result.push(mix(mix(start, corner, t), mix(corner, end, t), t));
    }
  });
  return result;
}

/** Centripetal Catmull-Rom: passes through every point and does not swing out. */
function spline(through: readonly Point[], isClosed: boolean): Point[] {
  const count = through.length;
  if (count < 3) return [...through];
  const at = (i: number): Point => {
    if (isClosed) return through[((i % count) + count) % count];
    if (i < 0) return mix(through[1], through[0], 2);
    if (i >= count) return mix(through[count - 2], through[count - 1], 2);
    return through[i];
  };
  const result: Point[] = [];
  const legs = isClosed ? count : count - 1;
  for (let i = 0; i < legs; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const t1 = Math.sqrt(distance(p0, p1)) || 1e-4;
    const t2 = t1 + (Math.sqrt(distance(p1, p2)) || 1e-4);
    const t3 = t2 + (Math.sqrt(distance(p2, p3)) || 1e-4);
    const steps = Math.max(2, Math.ceil(distance(p1, p2) / 1.1));
    for (let s = 0; s < steps; s++) {
      const t = t1 + ((t2 - t1) * s) / steps;
      const a1 = mix(p0, p1, t / t1);
      const a2 = mix(p1, p2, (t - t1) / (t2 - t1));
      const a3 = mix(p2, p3, (t - t2) / (t3 - t2));
      const b1 = mix(a1, a2, t / t2);
      const b2 = mix(a2, a3, (t - t1) / (t3 - t1));
      result.push(mix(b1, b2, (t - t1) / (t2 - t1)));
    }
  }
  if (!isClosed) result.push(through[count - 1]);
  return result;
}
