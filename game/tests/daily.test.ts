import { describe, expect, it } from 'vitest';
import { boardOf } from '../src/core/level';
import { createRandom } from '../src/core/random';
import { solve } from '../src/core/solver';
import { chooseSpecials } from '../src/core/specials';
import { tangle } from '../src/core/tangle';
import type { Level } from '../src/levels';
import { dailyLevel, freeLevel } from '../src/levels/daily';
import { dayOf } from '../src/save';

const days = Array.from({ length: 28 }, (_, i) => dayOf(new Date(2026, 11, 20 + i)));
const levels = days.map(dailyLevel);

function check(level: Level): void {
  const result = tangle(level.picture, level.seed);
  const specials = chooseSpecials(result, level, level.seed);
  const name = `${level.picture.id} seed ${level.seed}`;
  expect(solve(boardOf(result, specials)).stuck, name).toEqual([]);
  expect(specials.ice.length, name).toBe(level.ice);
}

describe('daily puzzle', () => {
  it('is the same for everybody on the same day', () => {
    for (const [i, day] of days.slice(0, 5).entries()) {
      const again = dailyLevel(day);
      expect(again).toEqual(levels[i]);
      expect(tangle(again.picture, again.seed)).toEqual(tangle(levels[i].picture, levels[i].seed));
    }
  });

  it('is new every day', () => {
    expect(new Set(levels.map((level) => `${level.picture.id} ${level.seed}`)).size).toBe(days.length);
    levels.slice(1).forEach((level, i) => expect(level.picture.id).not.toBe(levels[i].picture.id));
  });

  it('shows every picture before one comes again', () => {
    expect(new Set(levels.slice(0, 13).map((level) => level.picture.id)).size).toBe(13);
  });

  it('can always be solved', () => {
    levels.forEach(check);
  });
});

describe('free play', () => {
  it('can always be solved', () => {
    const random = createRandom(2026);
    for (let i = 0; i < 25; i++) check(freeLevel(random));
  });
});
