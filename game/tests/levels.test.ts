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
import { planOf, type Mood } from '../src/levels/difficulty';

const boards = LEVELS.map((level) => {
  const result = tangle(level.picture, level.seed, level.density);
  const specials = chooseSpecials(result, level, level.seed);
  return { level, name: `${level.number} ${level.picture.id}`, result, specials, rules: boardOf(result, specials) };
});

describe('the tour', () => {
  it('preserves the original tour and adds 25 destinations of 20 levels each', () => {
    expect(LEVELS.map((level) => level.number)).toEqual(Array.from({ length: 515 }, (_, i) => i + 1));
    expect(Object.values(COUNTRIES).map(({ id }) => levelsOf(id).length)).toEqual([3, 4, 4, 4, ...Array(25).fill(20)]);
    expect(LEVELS[15].country.id).toBe('pakistan');
    expect(levelsOf('pakistan').map((level) => level.picture.name)).toEqual(
      expect.arrayContaining(['K2', 'Minar-e-Pakistan', 'Badshahi Mosque']),
    );
    expect(LEVELS.filter((level) => level.challenge).map((level) => level.number)).toEqual(
      Array.from({ length: 51 }, (_, i) => 10 * (i + 1)),
    );
  });

  it('never repeats a picture', () => {
    expect(new Set(LEVELS.map((level) => level.picture.id)).size).toBe(LEVELS.length);
    // Two countries may both have a kite, but no country has two.
    expect(new Set(LEVELS.map(({ picture }) => `${picture.name}, ${picture.place}`)).size).toBe(LEVELS.length);
  });

  it('starts tiny and increases the difficulty within the original chapters', () => {
    expect(boards[0].result.ropes.length).toBeLessThanOrEqual(5);
    for (const country of [boards.slice(0, 3), boards.slice(3, 7), boards.slice(7, 11), boards.slice(11, 15)]) {
      const first = solve(country[0].rules);
      const last = solve(country[country.length - 1].rules);
      expect(last.order.length + last.rounds).toBeGreaterThan(first.order.length + first.rounds);
    }
  });

  it('breathes: hard levels rise above steady ones, calm ones let go, and all of them climb', () => {
    const average = (from: number, to: number, mood: Mood) => {
      const some = boards.filter(({ level }) => level.number >= from && level.number <= to && level.mood === mood);
      return some.reduce((sum, board) => sum + board.result.ropes.length, 0) / some.length;
    };
    for (const [from, to] of [[16, 115], [116, 315], [316, 515]]) {
      const [calm, steady, hard, boss] = (['calm', 'steady', 'hard', 'boss'] as const).map((mood) => average(from, to, mood));
      expect(steady).toBeGreaterThan(calm + 2);
      expect(hard).toBeGreaterThan(steady + 3);
      expect(boss).toBeGreaterThan(hard + 5);
    }
    for (const mood of ['calm', 'steady', 'hard', 'boss'] as const) expect(average(376, 515, mood)).toBeGreaterThan(average(16, 75, mood) + 4);
    // The first level of a new country welcomes the player.
    for (let number = 16; number <= 515; number += 20) expect(planOf(number).mood).toBe('calm');
  });

  it('does not show the same drawing twice within a few levels', () => {
    const last = new Map<string, number>();
    for (const { number, picture } of LEVELS.slice(15)) {
      const drawing = picture.id.split('-').slice(1).join('-');
      expect(number - (last.get(drawing) ?? -99), picture.id).toBeGreaterThan(4);
      last.set(drawing, number);
    }
    expect(last.size).toBeGreaterThanOrEqual(50);
  });

  it('shows ice and locks for the first time in a level with a finger', () => {
    expect(LEVELS.find((level) => level.ice > 0)?.tutorial).toBe(true);
    expect(LEVELS.find((level) => level.locks > 0)?.tutorial).toBe(true);
    const first = boards[7];
    expect(first.rules.coveredBy.get(first.specials.locks[0].key)?.size).toBe(0);
  });

  it('deploys each new twist and retains a challenge in every chapter', () => {
    const features = boards.slice(15).map((b) => b.specials.feature?.kind).filter(Boolean);
    expect(features.length).toBe(250);
    expect(new Set(features).size).toBe(8);
    for (let i = 15; i < boards.length; i += 20) {
      const chapter = boards.slice(i, i + 20);
      expect(chapter.filter((b) => b.level.challenge)).toHaveLength(2);
      expect(chapter[19].specials.locks).toHaveLength(2);
      expect(chapter[15].specials.feature?.kind).toBe('sun');
    }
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
      expect(points.every(([x, y]) => x >= 1 && x <= 99 && y >= 1 && y <= 139)).toBe(true);
    }
  });
});
