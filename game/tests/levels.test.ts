import { describe, expect, it } from 'vitest';
import { lengthOf } from '../src/core/geometry';
import { boardOf } from '../src/core/level';
import { countLeaning, inspect } from '../src/core/quality';
import { newGame, tapRope } from '../src/core/rules';
import { solve } from '../src/core/solver';
import { chooseSpecials } from '../src/core/specials';
import { tangle } from '../src/core/tangle';
import { LEVELS, levelsOf } from '../src/levels';
import { COUNTRIES } from '../src/levels/countries';

const boards = LEVELS.map((level) => {
  const result = tangle(level.picture, level.seed);
  const specials = chooseSpecials(result, level, level.seed);
  return { level, name: `${level.number} ${level.picture.id}`, result, specials, rules: boardOf(result, specials) };
});

describe('the tour', () => {
  it('has 15 levels, 3 to learn and 4 in every country', () => {
    expect(LEVELS.map((level) => level.number)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
    expect(Object.keys(COUNTRIES).map((id) => levelsOf(id as keyof typeof COUNTRIES).length)).toEqual([3, 4, 4, 4]);
  });

  it('never repeats a picture', () => {
    expect(new Set(LEVELS.map((level) => level.picture.id)).size).toBe(LEVELS.length);
    expect(new Set(LEVELS.map((level) => level.picture.name)).size).toBe(LEVELS.length);
  });

  it('starts tiny and gets longer inside every country', () => {
    expect(boards[0].result.ropes.length).toBeLessThanOrEqual(5);
    for (const country of [boards.slice(0, 3), boards.slice(3, 7), boards.slice(7, 11), boards.slice(11)]) {
      const first = solve(country[0].rules);
      const last = solve(country[country.length - 1].rules);
      expect(last.order.length + last.rounds).toBeGreaterThan(first.order.length + first.rounds);
    }
  });

  it('shows ice and locks for the first time in a level with a finger', () => {
    expect(LEVELS.find((level) => level.ice > 0)?.tutorial).toBe(true);
    expect(LEVELS.find((level) => level.locks > 0)?.tutorial).toBe(true);
  });
});

describe.each(boards)('level $name', ({ level, result, specials, rules }) => {
  it('can be finished without losing a heart', () => {
    const { solvable, order, stuck } = solve(rules);
    expect(stuck).toEqual([]);
    expect(solvable).toBe(true);
    let state = newGame(rules);
    for (const id of order) {
      if (state.frozen.has(id)) {
        const cracked = tapRope(rules, state, id);
        expect(cracked.type).toBe('cracked');
        state = cracked.state;
      }
      const cleared = tapRope(rules, state, id);
      expect(cleared.type).toBe('cleared');
      state = cleared.state;
    }
    expect(state).toMatchObject({ status: 'won', hearts: 3 });
  });

  it('is easy to read', () => {
    const report = inspect(result);
    expect(report.sameColor, 'touching ropes of the same colour').toBe(0);
    expect(report.hiddenCrossings, 'crossings under a ball').toBe(0);
    expect(countLeaning(result), 'ropes that touch without lying on each other').toBe(0);
    expect(report.shortest, 'shortest rope').toBeGreaterThan(9);
  });

  it('lets the player begin and still think', () => {
    const { freeAtStart, rounds } = solve(rules);
    // In the first level the finger shows the only free rope, and nobody can lose.
    expect(freeAtStart).toBeGreaterThanOrEqual(level.number === 1 ? 1 : 2);
    expect(rounds).toBeGreaterThanOrEqual(level.number === 1 ? 2 : 3);
  });

  it('has the ice and locks it promises', () => {
    expect(specials.ice.length).toBe(level.ice);
    expect(specials.locks.length).toBe(level.locks);
  });

  it('stays inside the picture', () => {
    for (const { points } of result.ropes) {
      expect(lengthOf({ points, closed: false })).toBeGreaterThan(0);
      for (const [x, y] of points) {
        expect(x).toBeGreaterThanOrEqual(1);
        expect(x).toBeLessThanOrEqual(99);
        expect(y).toBeGreaterThanOrEqual(1);
        expect(y).toBeLessThanOrEqual(139);
      }
    }
  });
});
