import { distance, type Point } from './geometry';
import type { Tangle } from './tangle';

/** Farther apart than this, ropes never get in each other's way. */
const FAR = 4;
/** Close to a crossing two ropes are always near each other. */
const PART_OF_CROSSING = 9;

/** The smallest distance between two ropes at a place where they do not touch. 4 stands for enough. */
export function roomBetween({ ropes, contacts }: Pick<Tangle, 'ropes' | 'contacts'>): number {
  const meetings = new Map<number, Point[]>();
  const pair = (a: number, b: number) => (a < b ? a * ropes.length + b : b * ropes.length + a);
  for (const { upper, lower, at } of contacts) {
    const key = pair(upper, lower);
    meetings.set(key, [...(meetings.get(key) ?? []), at]);
  }
  // Every point only has to look into the cells around it.
  const cells = new Map<number, { id: number; point: Point }[]>();
  const cellOf = (x: number, y: number) => (Math.floor(x / FAR) + 50) * 1000 + Math.floor(y / FAR) + 50;
  let room = FAR;
  for (const { id, points } of ropes) {
    for (let i = 0; i < points.length; i += 2) {
      const point = points[i];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (const other of cells.get(cellOf(point[0] + dx * FAR, point[1] + dy * FAR)) ?? []) {
            if (other.id === id) continue;
            const gap = distance(point, other.point);
            if (gap >= room || meetings.get(pair(id, other.id))?.some((at) => distance(at, point) < PART_OF_CROSSING)) continue;
            room = gap;
          }
        }
      }
    }
    for (let i = 0; i < points.length; i += 2) {
      const key = cellOf(points[i][0], points[i][1]);
      const here = cells.get(key);
      if (here) here.push({ id, point: points[i] });
      else cells.set(key, [{ id, point: points[i] }]);
    }
  }
  return room;
}
