import { flip } from '../core/geometry';
import type { Picture } from '../core/picture';
import { inspect } from '../core/quality';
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
  // 5 and 13 share no divisor, so every picture comes once before one comes again.
  const { picture, country } = POOL[(count * 5) % POOL.length];
  return retangled(picture, country, count * 97, count % 2 === 1);
}

/** Endless puzzles for players who have finished the tour. */
export function freeLevel(random = Math.random): Level {
  const { picture, country } = POOL[Math.floor(random() * POOL.length)];
  return retangled(picture, country, Math.floor(random() * 1e6), random() < 0.5);
}

/** Tries a few seeds and keeps the one that makes the player think the most. */
function retangled(source: Picture, country: Level['country'], firstSeed: number, mirrored: boolean): Level {
  const picture = mirrored ? mirrorOf(source) : source;
  let seed = firstSeed;
  let lowest = Infinity;
  for (let i = 0; i < TRIES; i++) {
    const { freeAtStart, rounds, sameColor, hiddenCrossings } = inspect(tangle(picture, firstSeed + i));
    const cost = freeAtStart - rounds + sameColor * 3 + hiddenCrossings * 2;
    if (cost < lowest) [lowest, seed] = [cost, firstSeed + i];
  }
  const special = firstSeed % 3;
  return {
    number: 0, country, picture, seed, thickness: 1, tutorial: false, ice: special === 1 ? 4 : 0, locks: special === 2 ? 2 : 0,
  };
}

const mirrorOf = (picture: Picture): Picture => ({
  ...picture,
  layers: picture.layers.map((layer) => ({ ...layer, path: flip(layer.path) })),
  lines: picture.lines.map((line) => ({ ...line, path: flip(line.path) })),
});
