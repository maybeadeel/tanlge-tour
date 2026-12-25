import { describe, expect, it } from 'vitest';
import { freshPerks, playMove, type FeatureKind } from '../src/core/features';
import { boardOf } from '../src/core/level';
import { newGame, type Board } from '../src/core/rules';
import { chooseSpecials, type Specials } from '../src/core/specials';
import { tangle } from '../src/core/tangle';
import { LEVELS } from '../src/levels';

function fixture(kind: FeatureKind) {
  const specials: Specials = {
    feature: { kind, tags: [0, 1, 2].map((id) => ({ id, at: [id * 10, 10] })) },
    ice: kind === 'sun' ? [3, 4] : [], locks: [],
  };
  const board: Board = {
    ropeIds: [0, 1, 2, 3, 4, 5, 6],
    coveredBy: new Map([[4, new Set([3])]]), frozen: new Set(specials.ice),
  };
  let state = newGame(board);
  let perks = freshPerks();
  const tap = (id: number) => {
    const move = playMove(board, specials, state, id, perks);
    state = move.result.state;
    perks = move.perks;
    return move;
  };
  return { tap };
}

describe('travel powers', () => {
  it('a shield protects exactly one blocked tap', () => {
    const { tap } = fixture('shield');
    expect(tap(0).perks.shield).toBe(true);
    expect(tap(4).result.state.hearts).toBe(3);
    expect(tap(4).result.state.hearts).toBe(2);
  });

  it('a travel pass can release a buried rope once', () => {
    const { tap } = fixture('pass');
    expect(tap(0).perks.pass).toBe(true);
    const pulled = tap(4);
    expect(pulled.result.type).toBe('cleared');
    expect(pulled.perks.pass).toBe(false);
    expect(pulled.result.state.hearts).toBe(3);
  });

  it('the compass covers three successful moves and ignores mistakes', () => {
    const { tap } = fixture('compass');
    expect(tap(0).perks.guides).toBe(3);
    expect(tap(4).perks.guides).toBe(3);
    expect([tap(5), tap(6), tap(3)].map((m) => m.perks.guides)).toEqual([2, 1, 0]);
  });

  it('the parcel bonus expires after the fourth move', () => {
    const a = fixture('express');
    [5, 6, 3].forEach(a.tap);
    expect(a.tap(0).perks.bonus).toBe(10);
    const b = fixture('express');
    [5, 6, 3, 4].forEach(b.tap);
    expect(b.tap(0).perks.bonus).toBe(0);
  });

  it('sun melts the remaining ice and leaves the ropes intact', () => {
    const { tap } = fixture('sun');
    const melted = tap(0);
    expect(melted.thawed).toEqual([3, 4]);
    expect(melted.result.state.frozen.size).toBe(0);
    expect(tap(3).result.type).toBe('cleared');
  });

  for (const n of [18, 21, 28]) {
    it('honours the real board constraints at stop ' + n, () => {
      const level = LEVELS[n - 1];
      const pile = tangle(level.picture, level.seed, level.density);
      const specials = chooseSpecials(pile, level, level.seed);
      const board = boardOf(pile, specials);
      const { kind, tags } = specials.feature!;
      const [a, b, c] = tags.map((tag) => tag.id);
      if (n === 21) {
        expect(kind).toBe('twins');
        for (const id of [a, b]) {
          const move = playMove(board, specials, newGame(board), id, freshPerks());
          expect(move.second).toBe(id === a ? b : a);
          expect(move.result.state.remaining.size).toBe(board.ropeIds.length - 2);
        }
      } else {
        expect(kind).toBe(n === 18 ? 'route' : 'gate');
        expect(board.coveredBy.get(c)?.has(b)).toBe(true);
        expect(board.coveredBy.get(kind === 'route' ? b : c)?.has(a)).toBe(true);
      }
    });
  }
});
