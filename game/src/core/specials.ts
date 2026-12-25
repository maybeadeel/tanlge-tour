import { selectFeature, type Feature } from './features';
import { createRandom } from './random';
import { solve } from './solver';
import { boardOf } from './level';
import { boxOf, distance, gapTo, lengthOf, type Box, type Point } from './geometry';
import type { Tangle } from './tangle';

/** Ropes with a twist. They make a level different without new rules to read. */
export interface Specials {
  /** Ropes in ice: the first tap breaks the ice, the second one clears the rope. */
  ice: readonly number[];
  /** A locked rope waits until the rope with its key is gone. */
  locks: readonly LockPair[];
  feature?: Feature;
}

export interface LockPair {
  lock: number;
  key: number;
  /** Where the padlock and the key hang, in picture units. */
  lockAt: Point;
  keyAt: Point;
}

const ROOM_FOR_ICE = 20;
const ROOM_FOR_LOCK = 24;
/** A lock or key covers about this much around its middle. */
const BADGE_REACH = 6;
const BADGE_GAP = 17;

/** Picks special ropes. The same tangle and seed always give the same ones. */
export function chooseSpecials(tangle: Tangle, wish: { ice: number; locks: number; tutorial?: boolean; number?: number }, seed: number): Specials {
  const random = createRandom(seed * 7 + 3);
  const { ropes, order } = tangle;
  const height = new Map(order.map((id, i) => [id, i]));
  const lengths = ropes.map(({ points }) => lengthOf({ points, closed: false }));
  const long = (id: number, room: number) => lengths[id] >= room;

  const boxes = ropes.map(({ points }) => boxOf(points));
  const spots = new Map((wish.locks > 0 ? order : []).map((id) => [id, quietestPoint(tangle, id, boxes)]));
  const locks: LockPair[] = [];
  const taken = new Set<number>();
  for (let i = 0; i < wish.locks; i++) {
    const rounds = roundsOf(tangle, { ice: [], locks });
    let best: LockPair | null = null;
    let most = 0;
    for (const lock of order) {
      for (const key of order) {
        // The key must lie higher in the pile than the lock, so it can always be reached first.
        if (height.get(key)! <= height.get(lock)! || taken.has(key) || taken.has(lock)) continue;
        if (!long(key, ROOM_FOR_LOCK) || !long(lock, ROOM_FOR_LOCK)) continue;
        const { at: lockAt, room: lockRoom } = spots.get(lock)!;
        const { at: keyAt, room: keyRoom } = spots.get(key)!;
        const badges = [lockAt, keyAt, ...locks.flatMap((pair) => [pair.lockAt, pair.keyAt])];
        const isCrowded = badges.some((a, m) => badges.some((b, n) => n > m && distance(a, b) < BADGE_GAP));
        if (isCrowded || Math.min(lockRoom, keyRoom) < BADGE_REACH) continue;
        // The best lock closes a rope that looks free, with a key that must be dug out.
        // The teaching board should demonstrate a key straight away.
        const depth = rounds.get(key)!;
        const value = wish.tutorial
          ? 500 - 40 * depth - rounds.get(lock)! + Math.min(10, keyRoom) + random()
          : depth * 2 - rounds.get(lock)! + random() * 2.5;
        if (value > most) [most, best] = [value, { lock, key, lockAt, keyAt }];
      }
    }
    if (!best) break;
    locks.push(best);
    taken.add(best.lock).add(best.key);
  }

  const pool = order.filter((id) => !taken.has(id) && long(id, ROOM_FOR_ICE));
  const ice: number[] = [];
  while (ice.length < wish.ice && pool.length > 0) ice.push(...pool.splice(Math.floor(random() * pool.length), 1));
  const feature = selectFeature(tangle, wish.number ?? 0, { ice, locks });
  return { ice, locks, feature };
}

/** The place on a rope that is farthest from all other ropes, and how far that is. */
function quietestPoint({ ropes }: Tangle, id: number, boxes: readonly Box[]): { at: Point; room: number } {
  const { points } = ropes[id];
  let best = { at: points[0], room: -1 };
  points.forEach((point, i) => {
    let room = Math.min(i, points.length - 1 - i) * 0.5;
    for (const other of ropes) {
      if (other.id === id || gapTo(point, boxes[other.id]) >= room) continue;
      for (let j = 0; j < other.points.length && room > best.room; j += 2) room = Math.min(room, distance(point, other.points[j]));
    }
    if (room > best.room) best = { at: point, room };
  });
  return best;
}

/** In which solver round each rope becomes free, starting at 1. */
function roundsOf(tangle: Tangle, specials: Specials): Map<number, number> {
  const { coveredBy } = boardOf(tangle, specials);
  const rounds = new Map<number, number>();
  for (const id of solve(boardOf(tangle, specials)).order) {
    rounds.set(id, 1 + Math.max(0, ...[...coveredBy.get(id)!].map((upper) => rounds.get(upper)!)));
  }
  return rounds;
}
