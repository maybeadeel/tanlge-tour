import { flip } from '../core/geometry';
import type { Picture } from '../core/picture';
import { countLeaning, inspect } from '../core/quality';
import { chooseSpecials } from '../core/specials';
import { tangle } from '../core/tangle';
import { LEVELS, type Level } from './index';

/** The first pictures are too small for a daily puzzle. */
const POOL = LEVELS.slice(2);
const DAY = 86_400_000;
const TRIES = 3;

/** The same new tangle for everybody in the world on this day. Needs no server. */
export function dailyLevel(day: string): Level {
  const [year, month, date] = day.split('-').map(Number);
  const count = Math.floor(Date.UTC(year, month - 1, date) / DAY);
  const index = daySlot(count);
  return retangled(POOL[index], count * 97, count % 2 === 1);
}

/** Use a stride coprime to the collection, so expanding the atlas never strands any stamps. */
function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}
let stride = 37;
while (gcd(stride, POOL.length) !== 1) stride++;

export function daySlot(count: number): number {
  return ((count * stride) % POOL.length + POOL.length) % POOL.length;
}

/** Endless puzzles for players who have finished the tour. */
export function freeLevel(random = Math.random): Level {
  const level = POOL[Math.floor(random() * POOL.length)];
  return retangled(level, Math.floor(random() * 1e6), random() < 0.5);
}

/** Tries a few seeds and keeps the one that makes the player think the most. */
function retangled(source: Level, firstSeed: number, mirrored: boolean): Level {
  const picture = mirrored ? mirrorOf(source.picture) : source.picture;
  const feature = Math.abs(firstSeed) % 3;
  const plain = { number: 0, country: source.country, thickness: 1, tutorial: false };
  const wish = { ice: feature === 1 ? 4 : 0, locks: feature === 2 ? 2 : 0 };
  let best: Level | undefined;
  let lowest = Infinity;
  for (let i = 0; i < TRIES; i++) {
    const seed = firstSeed + i;
    const result = tangle(picture, seed);
    const q = inspect(result);
    if (q.sameColor || q.hiddenCrossings || q.shortest <= 9 || q.freeAtStart < 2 || q.rounds < 3 || !q.solvable) continue;
    const cost = q.freeAtStart - q.rounds;
    if (cost >= lowest || countLeaning(result)) continue;
    const specials = chooseSpecials(result, wish, seed);
    lowest = cost;
    best = { ...plain, picture, seed, ice: specials.ice.length, locks: specials.locks.length };
  }
  // A verified tour layout is safer than accepting a tiny rope or a hidden crossing.
  return best ?? { ...plain, picture: source.picture, seed: source.seed, density: source.density, ice: source.ice, locks: source.locks };
}

const mirrorOf = (picture: Picture): Picture => ({
  ...picture,
  layers: picture.layers.map((layer) => ({ ...layer, path: flip(layer.path) })),
  lines: picture.lines.map((line) => ({ ...line, path: flip(line.path) })),
});
