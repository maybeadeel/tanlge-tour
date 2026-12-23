import { arc, closed, curve, join, type Path, type Point } from '../../core/geometry';

/** Shapes that several pictures use. */

export const cloudLine = (x: number, y: number, s = 1): Path =>
  join(
    arc(x - 7 * s, y - 3.5 * s, 3.5 * s, 90, 275),
    arc(x - 0.8 * s, y - 6 * s, 5.6 * s, 200, 345),
    arc(x + 7 * s, y - 3.9 * s, 3.9 * s, 285, 450),
  );

export const cloud = (x: number, y: number, s = 1): Path => closed(cloudLine(x, y, s));

/** A closed shape given by its distance from the middle at every angle. */
export function polar(x: number, y: number, radiusAt: (angle: number) => number, turn = 0): Path {
  const points: Point[] = [];
  const steps = 72;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const r = radiusAt(angle);
    const at = angle + (turn * Math.PI) / 180;
    points.push([x + Math.sin(at) * r, y - Math.cos(at) * r]);
  }
  return { points, closed: true };
}

export function star(x: number, y: number, r: number, tips = 4, inner = 0.36): Path {
  const points: Point[] = [];
  for (let i = 0; i < tips * 2; i++) {
    const angle = (i / (tips * 2)) * Math.PI * 2;
    const size = i % 2 === 0 ? r : r * inner;
    points.push([x + Math.sin(angle) * size, y - Math.cos(angle) * size]);
  }
  return { points, closed: true };
}

/** A cherry blossom with five notched petals. */
export const blossom = (x: number, y: number, r: number, turn = 0): Path =>
  polar(x, y, (angle) => {
    const petal = Math.abs(Math.sin(angle * 2.5));
    const notch = Math.max(0, petal - 0.93) * 2.6;
    return r * (0.42 + 0.58 * petal ** 0.6 - notch);
  }, turn);

/** A pointed leaf from one point to another. `belly` is its widest half width. */
export function leaf(from: Point, to: Point, belly: number, bend = 0): Path {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const size = Math.hypot(dx, dy);
  const nx = -dy / size;
  const ny = dx / size;
  const at = (t: number, side: number): Point => {
    const arch = Math.sin(t * Math.PI) * bend;
    const width = Math.sin(t ** 0.85 * Math.PI) * belly * side;
    return [from[0] + dx * t + nx * (arch + width), from[1] + dy * t + ny * (arch + width)];
  };
  const points: Point[] = [];
  for (let i = 0; i <= 14; i++) points.push(at(i / 14, 1));
  for (let i = 13; i > 0; i--) points.push(at(i / 14, -1));
  return { points, closed: true };
}

/** The bent middle line of a leaf. */
export function leafLine(from: Point, to: Point, bend = 0): Path {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const size = Math.hypot(dx, dy);
  const middle: Point = [(from[0] + to[0]) / 2 - (dy / size) * bend, (from[1] + to[1]) / 2 + (dx / size) * bend];
  return curve(from, middle, to);
}

export function wave(fromX: number, toX: number, y: number, height: number, length: number, shift = 0): Path {
  const points: Point[] = [];
  const steps = Math.ceil(Math.abs(toX - fromX) / 1.2);
  for (let i = 0; i <= steps; i++) {
    const x = fromX + ((toX - fromX) * i) / steps;
    points.push([x, y + Math.sin(((x + shift) / length) * Math.PI * 2) * height]);
  }
  return { points, closed: false };
}

/** A long body around a middle line. `halfWidth` is asked at every place from 0 to 1. */
export function taper(middle: Path, halfWidth: (t: number) => number): Path {
  const { points } = middle;
  const count = points.length;
  const left: Point[] = [];
  const right: Point[] = [];
  points.forEach(([x, y], i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(count - 1, i + 1)];
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const w = halfWidth(i / (count - 1));
    left.push([x + ((b[1] - a[1]) / size) * w, y - ((b[0] - a[0]) / size) * w]);
    right.push([x - ((b[1] - a[1]) / size) * w, y + ((b[0] - a[0]) / size) * w]);
  });
  return { points: [...left, ...right.reverse()], closed: true };
}

/** The ground: everything below an open line. */
export const below = (top: Path, bottom = 146): Path => {
  const first = top.points[0];
  const last = top.points[top.points.length - 1];
  return { points: [...top.points, [last[0], bottom], [first[0], bottom]], closed: true };
};
