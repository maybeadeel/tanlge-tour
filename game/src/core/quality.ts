import { boxOf, distance, gapBetween, gapTo, type Point } from './geometry';
import { boardOf } from './level';
import { solve } from './solver';
import type { Tangle } from './tangle';

/** How a tangle plays and how clearly it can be read. Used to choose and to test levels. */
export interface TangleReport {
  ropes: number;
  freeAtStart: number;
  rounds: number;
  solvable: boolean;
  /** Ropes that touch and have the same colour. */
  sameColor: number;
  /** Crossings so close to the end of a rope that its ball hides what lies on top. */
  hiddenCrossings: number;
  /** Shortest rope, in picture units. */
  shortest: number;
}

const CLEAR_OF_BALL = 4.2;
/** Closer than this, two ropes look as if one lies on the other. */
const LEANING = 2.1;
/** Close to a crossing two ropes are always near each other. */
const PART_OF_CROSSING = 9;

export function inspect(tangle: Tangle): TangleReport {
  const { ropes, contacts } = tangle;
  const { solvable, freeAtStart, rounds } = solve(boardOf(tangle));
  const ends = (id: number): Point[] => [ropes[id].points[0], ropes[id].points[ropes[id].points.length - 1]];
  return {
    ropes: ropes.length,
    freeAtStart,
    rounds,
    solvable,
    sameColor: contacts.filter(({ upper, lower }) => ropes[upper].color === ropes[lower].color).length,
    hiddenCrossings: contacts.filter(({ upper, lower, at, kind }) =>
      kind === 'cross' && [...ends(upper), ...ends(lower)].some((end) => distance(end, at) < CLEAR_OF_BALL)).length,
    shortest: Math.min(...ropes.map(({ points }) =>
      points.reduce((sum, point, i) => (i ? sum + distance(points[i - 1], point) : 0), 0))),
  };
}

/** Counts ropes that lean against each other although neither lies on the other. Slow, so only for tests and tools. */
export function countLeaning({ ropes, contacts }: Tangle): number {
  let count = 0;
  const boxes = ropes.map((rope) => boxOf(rope.points));
  ropes.forEach((a, i) => ropes.slice(i + 1).forEach((b) => {
    if (gapBetween(boxes[a.id], boxes[b.id]) >= LEANING) return;
    const spots = contacts.filter(({ upper, lower }) => (upper === a.id && lower === b.id) || (upper === b.id && lower === a.id));
    const isLeaning = a.points.some((p) => gapTo(p, boxes[b.id]) < LEANING && spots.every(({ at }) => distance(at, p) >= PART_OF_CROSSING) && b.points.some((q) => distance(p, q) < LEANING));
    if (isLeaning) count++;
  }));
  return count;
}
