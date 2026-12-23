import { describe, expect, it } from 'vitest';
import { distance } from '../src/core/geometry';
import { boardOf } from '../src/core/level';
import { solve } from '../src/core/solver';
import { chooseSpecials } from '../src/core/specials';
import { tangle } from '../src/core/tangle';
import { LEVELS } from '../src/levels';

const pictures = LEVELS.slice(3).map((level) => level.picture);
const samples = Array.from({ length: 60 }, (_, i) => ({ result: tangle(pictures[i % pictures.length], 1000 + i * 17), seed: i }));

describe('ropes in ice and locked ropes', () => {
  it('never make a tangle impossible', () => {
    for (const { result, seed } of samples) {
      const specials = chooseSpecials(result, { ice: 5, locks: 3 }, seed);
      expect(solve(boardOf(result, specials)).stuck).toEqual([]);
    }
  });

  it('give one rope one job only', () => {
    for (const { result, seed } of samples) {
      const { ice, locks } = chooseSpecials(result, { ice: 5, locks: 3 }, seed);
      const all = [...ice, ...locks.flatMap(({ lock, key }) => [lock, key])];
      expect(new Set(all).size).toBe(all.length);
    }
  });

  it('keep locks and keys apart so that each can be seen', () => {
    for (const { result, seed } of samples) {
      const places = chooseSpecials(result, { ice: 0, locks: 3 }, seed).locks.flatMap(({ lockAt, keyAt }) => [lockAt, keyAt]);
      places.forEach((a, i) => places.slice(i + 1).forEach((b) => expect(distance(a, b)).toBeGreaterThanOrEqual(17)));
    }
  });

  it('are the same every time', () => {
    const { result, seed } = samples[0];
    const wish = { ice: 4, locks: 2 };
    expect(chooseSpecials(result, wish, seed)).toEqual(chooseSpecials(result, wish, seed));
  });

  it('make the key matter: the locked rope waits for it', () => {
    const { result, seed } = samples[1];
    const specials = chooseSpecials(result, { ice: 0, locks: 1 }, seed);
    const [{ lock, key }] = specials.locks;
    const { order } = solve(boardOf(result, specials));
    expect(order.indexOf(key)).toBeLessThan(order.indexOf(lock));
  });
});
