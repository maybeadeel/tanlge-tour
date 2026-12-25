import { describe, expect, it } from 'vitest';
import { boardOf } from '../src/core/level';
import { countLeaning, inspect } from '../src/core/quality';
import { createRandom } from '../src/core/random';
import { solve } from '../src/core/solver';
import { chooseSpecials } from '../src/core/specials';
import { tangle } from '../src/core/tangle';
import { LEVELS, type Level } from '../src/levels';
import { dailyLevel, daySlot, freeLevel } from '../src/levels/daily';
import { dayOf } from '../src/save';

const days = Array.from({ length: 28 }, (_, i) => dayOf(new Date(2026, 11, 20 + i)));
const levels = days.map(dailyLevel);

function check(level: Level): void {
  const result = tangle(level.picture, level.seed, level.density);
  const specials = chooseSpecials(result, level, level.seed);
  const name = `${level.picture.id} seed ${level.seed}`;
  expect(solve(boardOf(result, specials)).stuck, name).toEqual([]);
  expect(specials.ice.length, name).toBe(level.ice);
  expect(specials.locks.length, name).toBe(level.locks);
  const report = inspect(result);
  expect(report.sameColor + report.hiddenCrossings + countLeaning(result), name).toBe(0);
  expect(report.shortest, name).toBeGreaterThan(9);
}

describe('daily puzzle', () => {
  it('is the same for everybody on the same day', () => {
    for (const [i, day] of days.slice(0, 5).entries()) {
      const again = dailyLevel(day);
      expect(again).toEqual(levels[i]);
      expect(tangle(again.picture, again.seed, again.density)).toEqual(tangle(levels[i].picture, levels[i].seed, levels[i].density));
    }
  });

  it('is new every day', () => {
    expect(new Set(levels.map((level) => `${level.picture.id} ${level.seed}`)).size).toBe(days.length);
    levels.slice(1).forEach((level, i) => expect(level.picture.id).not.toBe(levels[i].picture.id));
  });

  it('shows every picture before one comes again', () => {
    const count = LEVELS.length - 2;
    expect(new Set(Array.from({ length: count }, (_, i) => daySlot(20100 + i))).size).toBe(count);
    expect(daySlot(20100 + count)).toBe(daySlot(20100));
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
