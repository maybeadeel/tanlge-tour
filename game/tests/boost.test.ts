import { describe, expect, it } from 'vitest';
import { BOOST_FULL, boostReach, charged, cooled, planJet, rescue, RESCUE_HEARTS, rescueCost, startCharge } from '../src/core/boost';
import { boardOf } from '../src/core/level';
import { blockersOf, newGame, tapRope, type Board } from '../src/core/rules';
import { chooseSpecials } from '../src/core/specials';
import { tangle } from '../src/core/tangle';
import { LEVELS } from '../src/levels';

const board: Board = {
  ropeIds: [0, 1, 2, 3, 4],
  coveredBy: new Map([[1, new Set([0])], [2, new Set([1])]]), frozen: new Set([1]),
};
const nothing = new Set<number>();

describe('charging the jet', () => {
  it('fills with clean taps and never runs over', () => {
    let charge = 0;
    for (let i = 0; i < BOOST_FULL + 3; i++) charge = charged(charge);
    expect(charge).toBe(BOOST_FULL);
  });

  it('loses half after a mistake, but a full jet is safe', () => {
    expect(cooled(5)).toBe(2);
    expect(cooled(0)).toBe(0);
    expect(cooled(BOOST_FULL)).toBe(BOOST_FULL);
  });

  it('starts fuller the longer the run of wins, and full from the third win on', () => {
    const starts = [0, 1, 2, 3, 40].map(startCharge);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    expect(starts[0]).toBe(0);
    expect(starts.slice(3)).toEqual([BOOST_FULL, BOOST_FULL]);
  });
});

describe('the flight', () => {
  it('follows the ropes it uncovers, through ice', () => {
    const { ids, state } = planJet(board, newGame(board), 3, nothing, (id) => (id === 0 ? 1 : 0));
    expect(ids).toEqual([0, 1, 2]);
    expect([...state.remaining]).toEqual([3, 4]);
    expect(state.frozen.size).toBe(0);
    expect(state.hearts).toBe(3);
  });

  it('leaves marked ropes to the player and stops when nothing is free', () => {
    const { ids, state } = planJet(board, newGame(board), 9, new Set([0]), () => 0);
    expect([...ids].sort()).toEqual([3, 4]);
    expect(state.status).toBe('playing');
    expect(planJet(board, state, 9, new Set([0]), () => 0)).toEqual({ ids: [], state });
  });

  it('can win the level', () => {
    expect(planJet(board, newGame(board), 9, nothing, () => 0).state.status).toBe('won');
  });

  it.each([2, 20, 30, 35, 121, 250, 370, 515])('only pulls free ropes on level %i', (number) => {
    const level = LEVELS[number - 1];
    const pile = tangle(level.picture, level.seed, level.density);
    const rules = boardOf(pile, chooseSpecials(pile, level, level.seed));
    let state = newGame(rules);
    while (state.status === 'playing') {
      const { ids, state: after } = planJet(rules, state, boostReach(rules.ropeIds.length), nothing, () => 0);
      expect(ids.length).toBeGreaterThan(0);
      for (const id of ids) {
        expect(blockersOf(rules, state.remaining, id)).toEqual([]);
        state = tapRope(rules, state, id).state;
        if (state.remaining.has(id)) state = tapRope(rules, state, id).state;
      }
      expect(state).toEqual(after);
    }
    expect(state).toMatchObject({ status: 'won', hearts: 3 });
  });
});

describe('a second chance', () => {
  it('keeps every cleared rope and gives hearts back', () => {
    let state = tapRope(board, newGame(board, 1), 3).state;
    state = tapRope(board, state, 2).state;
    expect(state.status).toBe('lost');
    const again = rescue(state);
    expect(again).toMatchObject({ status: 'playing', hearts: RESCUE_HEARTS });
    expect(again.remaining).toEqual(state.remaining);
  });

  it('does nothing for a game that is still on, and gets dearer', () => {
    const state = newGame(board);
    expect(rescue(state)).toBe(state);
    expect([0, 1, 2].map(rescueCost)).toEqual([2, 4, 8]);
  });
});
