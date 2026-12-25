import { describe, expect, it } from 'vitest';
import { chooseSpecials, type Specials } from '../src/core/specials';
import { tangle } from '../src/core/tangle';
import { LEVELS } from '../src/levels';
import { newsIn, TOPICS, type Topic } from '../src/levels/news';

const plain: Specials = { ice: [], locks: [] };
const lock = { lock: 0, key: 1, lockAt: [0, 0], keyAt: [9, 9] } as const;
/** Everything that belongs to no board. */
const general = ['bomb', 'bolt', 'magnet', 'look', 'zoom'];

describe('news', () => {
  it('knows the first level of everything new', () => {
    const first = new Map<Topic, number>();
    for (const level of LEVELS.slice(0, Math.max(...Object.values(TOPICS)))) {
      const specials = chooseSpecials(tangle(level.picture, level.seed, level.density), level, level.seed);
      for (const topic of newsIn(specials, level.number, { next: level.number, seen: [...first.keys()] })) first.set(topic, level.number);
    }
    expect(Object.fromEntries(first)).toEqual(TOPICS);
    // It tangles many boards, which takes a while on a busy computer.
  }, 30_000);

  it('explains everything once', () => {
    const locked = { ...plain, locks: [lock] } as unknown as Specials;
    expect(newsIn(locked, 8, { next: 8, seen: ['look', 'bomb'] })).toEqual(['lock']);
    expect(newsIn(locked, 8, { next: 8, seen: ['look', 'bomb', 'lock'] })).toEqual([]);
  });

  it('leaves players alone who are already further', () => {
    const locked = { ...plain, locks: [lock], ice: [3] } as unknown as Specials;
    expect(newsIn(locked, 60, { next: 60, seen: general })).toEqual([]);
    expect(newsIn(locked, 12, { next: 30, seen: general }), 'an old stamp, played again').toEqual([]);
  });

  it('shows helpers and gestures to everyone, one at a time', () => {
    general.forEach((topic, i) => expect(newsIn(plain, 60 + i, { next: 60 + i, seen: general.slice(0, i) })).toEqual([topic]));
    expect(newsIn(plain, 4, { next: 60, seen: [] }), 'an early stamp, played again').toEqual(['look']);
    expect(newsIn(plain, 5, { next: 60, seen: ['look', 'bomb'] })).toEqual([]);
    expect(newsIn(plain, 3, { next: 3, seen: [] })).toEqual([]);
  });

  it('helps when a daily puzzle is ahead of the tour', () => {
    const daily = { ...plain, locks: [lock], ice: [3] } as unknown as Specials;
    expect(newsIn(daily, 0, { next: 2, seen: [] })).toEqual(['lock', 'ice']);
    expect(newsIn(daily, 0, { next: 10, seen: [] })).toEqual(['ice']);
  });
});
