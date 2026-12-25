import { boxOf, distance, gapBetween, gapTo, lengthOf, resample, type Box, type Point } from './geometry';
import type { Picture, PictureLine, RopeColor } from './picture';
import { createRandom, type Random } from './random';

/** Distance between two points of a rope. */
export const ROPE_STEP = 0.8;

const SNAP = 2.4;
const JOINT_REACH = 3.2;
const CLEAR_OF_CUTS = 7;
const RING_GAP = 6;
/** In dense levels a cut keeps this distance from crossings, and this distance from other cuts. */
const CUT_TO_CROSSING = 5.4;
const CUT_TO_CUT = 11;
/** No cut may leave ropes shorter than about this, however dense the level is. */
const ROOM_FOR_ROPE = 15;
/** Ropes closer than this get different colours where possible. */
const NEIGHBOUR = 9;

export interface Rope {
  id: number;
  color: RopeColor;
  points: Point[];
}

/** A place where one rope lies on another. */
export interface Contact {
  upper: number;
  lower: number;
  at: Point;
  /** `cross`: both pass through. `rest`: an end lies on a rope. `joint`: two ends share a place. */
  kind: 'cross' | 'rest' | 'joint';
}

export interface Tangle {
  ropes: Rope[];
  contacts: Contact[];
  /** Rope ids from the bottom of the pile to the top. */
  order: number[];
}

interface Touch {
  a: number;
  b: number;
  at: Point;
  kind: Contact['kind'];
}

/**
 * Turns the lines of a picture into tangled ropes. The same picture and seed always give the
 * same ropes. All ropes lie in one pile from bottom to top, so the result can always be solved.
 * `density` cuts the lines into more or fewer ropes than the picture asks for.
 */
export function tangle(picture: Picture, seed: number, density = 1): Tangle {
  const random = createRandom(seed);
  const strokes = snapEnds(density === 1 ? picture.lines : picture.lines.map((line) => ({ ...line, parts: partsFor(line, density) })));
  const pieces = strokes.flatMap((stroke, i) =>
    (density === 1 ? cut : cutClear)(stroke, busyPlaces(strokes, i), random).map((points) => ({ points, colors: stroke.colors })),
  );
  const touches = findTouches(pieces.map((piece) => piece.points));
  const order = pile(pieces.length, touches, random);
  const height = new Map(order.map((id, i) => [id, i]));
  const contacts = touches.map(({ a, b, at, kind }): Contact =>
    height.get(a)! > height.get(b)! ? { upper: a, lower: b, at, kind } : { upper: b, lower: a, at, kind },
  );
  const colors = chooseColors(pieces, touches, random);
  const ropes = pieces.map(({ points }, id) => ({ id, color: colors[id], points }));
  tuckIn(ropes, contacts);
  return { ropes, contacts, order };
}

/** The end of a rope must not stick out on the far side of the end that lies on top of it. */
function tuckIn(ropes: readonly Rope[], contacts: readonly Contact[]): void {
  for (const { upper, lower, at, kind } of contacts) {
    if (kind !== 'joint') continue;
    const { points } = ropes[lower];
    const { i } = nearestTo(points, at);
    const tips = [ropes[upper].points[0], ropes[upper].points[ropes[upper].points.length - 1]];
    if (tips.every((tip) => distance(tip, at) > 0.01)) continue;
    if (i * ROPE_STEP < JOINT_REACH) points.splice(0, i);
    else if ((points.length - 1 - i) * ROPE_STEP < JOINT_REACH) points.splice(i + 1);
  }
}

/** Single ropes stay whole: they are details like steam or whiskers. */
function partsFor({ path, parts }: PictureLine, density: number): number {
  if (parts < 2) return parts;
  const most = Math.max(parts, Math.floor(lengthOf(path) / ROOM_FOR_ROPE));
  return Math.min(most, Math.max(density < 1 ? 1 : parts, Math.round(parts * density)));
}

/** Moves the ends of open lines exactly onto the line or end they almost touch. */
function snapEnds(lines: readonly PictureLine[]): PictureLine[] {
  const strokes = lines.map((line) => ({ ...line, path: { points: resample(line.path, ROPE_STEP), closed: line.path.closed } }));
  const boxes = strokes.map((stroke) => boxOf(stroke.path.points));
  strokes.forEach((stroke, i) => {
    if (stroke.path.closed) return;
    for (const atEnd of [false, true]) {
      const points = stroke.path.points as Point[];
      const tip = points[atEnd ? points.length - 1 : 0];
      let best: Point | null = null;
      let nearest = SNAP;
      strokes.forEach((other, j) => {
        if (i === j || gapTo(tip, boxes[j]) > SNAP + 1) return;
        const candidates = other.path.points;
        candidates.forEach((point, k) => {
          // Ends attract a little more than the middle of a line, so corners close cleanly.
          const isTip = !other.path.closed && (k === 0 || k === candidates.length - 1);
          const d = distance(tip, point) - (isTip ? 0.8 : 0);
          if (d < nearest) [nearest, best] = [d, point];
        });
      });
      if (!best) continue;
      const dx = best[0] - tip[0];
      const dy = best[1] - tip[1];
      const reach = Math.min(8, points.length);
      for (let k = 0; k < reach; k++) {
        const at = atEnd ? points.length - 1 - k : k;
        const pull = 1 - k / reach;
        points[at] = [points[at][0] + dx * pull, points[at][1] + dy * pull];
      }
    }
  });
  return strokes;
}

/** Places on a line where other lines cross it or end on it, as point indexes. */
function busyPlaces(strokes: readonly PictureLine[], index: number): number[] {
  const { points, closed } = strokes[index].path;
  const box = boxOf(points);
  const busy: number[] = [];
  strokes.forEach((other, j) => {
    if (j === index) return;
    for (const hit of crossings(points, other.path.points, closed, other.path.closed)) busy.push(hit.i);
    if (other.path.closed) return;
    for (const tip of [other.path.points[0], other.path.points[other.path.points.length - 1]]) {
      if (gapTo(tip, box) > 1.2) continue;
      const near = nearestTo(points, tip);
      if (near.distance < 1.2) busy.push(near.i);
    }
  });
  return busy;
}

function cut(stroke: PictureLine, busy: readonly number[], random: Random): Point[][] {
  const { points, closed } = stroke.path;
  const count = points.length;
  const parts = Math.max(1, stroke.parts);
  if (!closed && parts === 1) return [[...points]];

  const size = count / parts;
  const shift = closed ? random() * size : 0;
  const gapTo = (i: number) => {
    let gap = closed ? Infinity : Math.min(i, count - 1 - i);
    for (const place of busy) {
      const d = Math.abs(place - i);
      gap = Math.min(gap, closed ? Math.min(d, count - d) : d);
    }
    return gap * ROPE_STEP;
  };
  const cuts: number[] = [];
  for (let k = closed ? 0 : 1; k < parts; k++) {
    let best = 0;
    let bestGap = -1;
    for (let attempt = 0; attempt < 24 && bestGap < CLEAR_OF_CUTS; attempt++) {
      const spread = 0.12 + attempt * 0.016;
      const wish = Math.round(k * size + shift + (random() - 0.5) * 2 * spread * size);
      const at = closed ? ((wish % count) + count) % count : Math.min(count - 2, Math.max(1, wish));
      const gap = gapTo(at);
      if (gap > bestGap) [bestGap, best] = [gap, at];
    }
    cuts.push(best);
  }
  cuts.sort((a, b) => a - b);

  if (!closed) {
    const edges = [0, ...cuts, count - 1];
    return edges.slice(1).map((end, i) => points.slice(edges[i], end + 1));
  }
  if (cuts.length === 1) {
    const skip = Math.round(RING_GAP / ROPE_STEP / 2);
    const ring: Point[] = [];
    for (let i = skip; i <= count - skip; i++) ring.push(points[(cuts[0] + i) % count]);
    return [ring];
  }
  return cuts.map((start, k) => {
    const end = k + 1 < cuts.length ? cuts[k + 1] : cuts[0] + count;
    const piece: Point[] = [];
    for (let i = start; i <= end; i++) piece.push(points[i % count]);
    return piece;
  });
}

/**
 * Like `cut`, for lines with more ropes than the artist had in mind. It only cuts where nothing
 * crosses and leaves a cut out if there is no such place, so every rope stays long and readable.
 */
function cutClear(stroke: PictureLine, busy: readonly number[], random: Random): Point[][] {
  const { points, closed } = stroke.path;
  const count = points.length;
  if (stroke.parts < 2) return cut(stroke, busy, random);
  const apart = (a: number, b: number) => {
    const d = Math.abs(a - b);
    return (closed ? Math.min(d, count - d) : d) * ROPE_STEP;
  };
  const clear = points.map((_, i) => i).filter((i) =>
    busy.every((place) => apart(place, i) >= CUT_TO_CROSSING) && (closed || Math.min(i, count - 1 - i) * ROPE_STEP >= CUT_TO_CUT));
  const size = count / stroke.parts;
  const shift = closed ? random() * size : 0;
  const cuts: number[] = [];
  for (let k = closed ? 0 : 1; k < stroke.parts; k++) {
    const wish = (k + (random() - 0.5) * 0.3) * size + shift;
    const room = clear.filter((i) => cuts.every((other) => apart(other, i) >= CUT_TO_CUT));
    if (room.length > 0) cuts.push(room.reduce((best, i) => (apart(i, wish % count) < apart(best, wish % count) ? i : best)));
  }
  if (closed && cuts.length < 2) return cut({ ...stroke, parts: 1 }, busy, random);
  cuts.sort((a, b) => a - b);
  if (!closed) {
    const edges = [0, ...cuts, count - 1];
    return edges.slice(1).map((end, i) => points.slice(edges[i], end + 1));
  }
  return cuts.map((start, k) => {
    const end = k + 1 < cuts.length ? cuts[k + 1] : cuts[0] + count;
    return Array.from({ length: end - start + 1 }, (_, i) => points[(start + i) % count]);
  });
}

function findTouches(ropes: readonly (readonly Point[])[]): Touch[] {
  const touches: Touch[] = [];
  const boxes = ropes.map(boxOf);
  for (let a = 0; a < ropes.length; a++) {
    for (let b = a + 1; b < ropes.length; b++) {
      if (gapBetween(boxes[a], boxes[b]) > 1.2) continue;
      const found: Touch[] = [];
      const add = (touch: Touch) => {
        if (found.every((other) => distance(other.at, touch.at) > JOINT_REACH)) found.push(touch);
      };
      for (const [from, to] of [[a, b], [b, a]]) {
        for (const tip of [ropes[from][0], ropes[from][ropes[from].length - 1]]) {
          const near = nearestTo(ropes[to], tip);
          if (near.distance > 1.2) continue;
          const along = Math.min(near.i, ropes[to].length - 1 - near.i) * ROPE_STEP;
          if (along < JOINT_REACH) add({ a, b, at: tip, kind: 'joint' });
          else add({ a: from, b: to, at: tip, kind: 'rest' });
        }
      }
      for (const hit of crossings(ropes[a], ropes[b], false, false)) add({ a, b, at: hit.at, kind: 'cross' });
      touches.push(...found);
    }
  }
  return touches;
}

/** Picks a random pile in which every resting end lies above the rope it rests on. */
function pile(count: number, touches: readonly Touch[], random: Random): number[] {
  const mustBeBelow = Array.from({ length: count }, () => new Set<number>());
  for (const { a, b, kind } of touches) if (kind === 'rest') mustBeBelow[a].add(b);
  const wish = Array.from({ length: count }, () => random());
  const order: number[] = [];
  const placed = new Set<number>();
  while (order.length < count) {
    let next = -1;
    for (let id = 0; id < count; id++) {
      if (placed.has(id) || [...mustBeBelow[id]].some((lower) => !placed.has(lower))) continue;
      if (next < 0 || wish[id] < wish[next]) next = id;
    }
    // Ropes that rest on each other in a ring: any one of them can go first.
    if (next < 0) next = wish.map((_, id) => id).filter((id) => !placed.has(id)).sort((a, b) => wish[a] - wish[b])[0];
    placed.add(next);
    order.push(next);
  }
  return order;
}

const ALIKE: readonly (readonly [RopeColor, RopeColor])[] = [
  ['red', 'orange'], ['orange', 'yellow'], ['green', 'teal'], ['teal', 'sky'], ['sky', 'blue'],
  ['blue', 'purple'], ['red', 'pink'], ['purple', 'pink'], ['brown', 'red'], ['brown', 'orange'],
];

function chooseColors(
  pieces: readonly { points: Point[]; colors: readonly RopeColor[] }[], touches: readonly Touch[], random: Random,
): RopeColor[] {
  const weight = new Map<string, number>();
  const link = (a: number, b: number, value: number) => {
    const key = a < b ? `${a},${b}` : `${b},${a}`;
    weight.set(key, Math.max(weight.get(key) ?? 0, value));
  };
  for (const { a, b } of touches) link(a, b, 10);
  const boxes = pieces.map(({ points }) => boxOf(points));
  for (let a = 0; a < pieces.length; a++) {
    for (let b = a + 1; b < pieces.length; b++) {
      if (gapBetween(boxes[a], boxes[b]) < NEIGHBOUR && areClose(pieces[a].points, pieces[b].points)) link(a, b, 3);
    }
  }
  const neighbours = pieces.map((): [number, number][] => []);
  for (const [key, value] of weight) {
    const [a, b] = key.split(',').map(Number);
    neighbours[a].push([b, value]);
    neighbours[b].push([a, value]);
  }

  const chosen: RopeColor[] = pieces.map(({ colors }) => colors[Math.floor(random() * colors.length)]);
  for (let round = 0; round < 6; round++) {
    pieces.forEach(({ colors }, id) => {
      let best = chosen[id];
      let lowest = Infinity;
      for (const color of colors) {
        let cost = random() * 0.8;
        for (const [other, value] of neighbours[id]) {
          if (chosen[other] === color) cost += value;
          else if (ALIKE.some(([x, y]) => (x === color && y === chosen[other]) || (y === color && x === chosen[other]))) {
            cost += value * 0.25;
          }
        }
        if (cost < lowest) [lowest, best] = [cost, color];
      }
      chosen[id] = best;
    });
  }
  return chosen;
}

function areClose(a: readonly Point[], b: readonly Point[]): boolean {
  for (let i = 0; i < a.length; i += 5) {
    for (let j = 0; j < b.length; j += 5) if (distance(a[i], b[j]) < NEIGHBOUR) return true;
  }
  return false;
}

export function nearestTo(points: readonly Point[], target: Point): { i: number; distance: number } {
  let i = 0;
  let nearest = Infinity;
  points.forEach((point, k) => {
    const d = distance(point, target);
    if (d < nearest) [nearest, i] = [d, k];
  });
  return { i, distance: nearest };
}

function crossings(
  a: readonly Point[], b: readonly Point[], aClosed: boolean, bClosed: boolean,
): { i: number; at: Point }[] {
  const hits: { i: number; at: Point }[] = [];
  const box: Box = boxOf(b);
  const legsA = aClosed ? a.length : a.length - 1;
  const legsB = bClosed ? b.length : b.length - 1;
  for (let i = 0; i < legsA; i++) {
    const p = a[i];
    if (gapTo(p, box) > 2) continue;
    const p2 = a[(i + 1) % a.length];
    for (let j = 0; j < legsB; j++) {
      const q = b[j];
      if (Math.abs(q[0] - p[0]) > 2 || Math.abs(q[1] - p[1]) > 2) continue;
      const q2 = b[(j + 1) % b.length];
      const rx = p2[0] - p[0];
      const ry = p2[1] - p[1];
      const sx = q2[0] - q[0];
      const sy = q2[1] - q[1];
      const cross = rx * sy - ry * sx;
      if (Math.abs(cross) < 1e-9) continue;
      const t = ((q[0] - p[0]) * sy - (q[1] - p[1]) * sx) / cross;
      const u = ((q[0] - p[0]) * ry - (q[1] - p[1]) * rx) / cross;
      if (t >= 0 && t < 1 && u >= 0 && u < 1) hits.push({ i, at: [p[0] + rx * t, p[1] + ry * t] });
    }
  }
  return hits;
}

