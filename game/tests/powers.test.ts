import { describe, expect, it } from 'vitest';
import { boardOf } from '../src/core/level';
import { blowSize, hasPower, planBlow, POWER_LIST, POWERS, type Power } from '../src/core/powers';
import { blockersOf, newGame, type Board, type GameState } from '../src/core/rules';
import { solve } from '../src/core/solver';
import { chooseSpecials } from '../src/core/specials';
import { tangle } from '../src/core/tangle';
import { LEVELS } from '../src/levels';

const nothing = new Set<number>();
const alike = () => 0;

function load(number: number) {
  const level = LEVELS[number - 1];
  const pile = tangle(level.picture, level.seed, level.density);
  const specials = chooseSpecials(pile, level, level.seed);
  const board = boardOf(pile, specials);
  return { pile, specials, board, state: newGame(board) };
}

/** The rest of a board, as if it were a level of its own. */
const restOf = (board: Board, { remaining }: GameState): Board =>
  ({ ropeIds: [...remaining], coveredBy: new Map([...remaining].map((id) => [id, new Set(blockersOf(board, remaining, id))])), frozen: nothing });

describe('how strong the helpers are', () => {
  it('takes 20 to 30 percent of a whole level', () => {
    for (let ropes = 19; ropes <= 90; ropes++) {
      expect(blowSize(ropes, ropes) / ropes).toBeGreaterThanOrEqual(0.2);
      expect(blowSize(ropes, ropes) / ropes).toBeLessThanOrEqual(0.3);
    }
  });

  it('stays worth it near the end and never takes more than there is', () => {
    expect(blowSize(40, 12)).toBe(8);
    expect(blowSize(40, 3)).toBe(3);
  });

  it('comes to the players one after the other', () => {
    expect(POWER_LIST.filter((power) => hasPower(power, 4))).toEqual([]);
    expect(POWER_LIST.filter((power) => hasPower(power, POWERS.bolt))).toEqual(['bomb', 'bolt']);
    expect(POWER_LIST.filter((power) => hasPower(power, 500))).toEqual(POWER_LIST);
  });
});

describe.each(POWER_LIST)('%s', (power: Power) => {
  it.each([5, 10, 14, 15, 20, 30, 33, 56, 125, 250, 400, 515])('can clear all of level %i and never breaks it', (number) => {
    const { pile, board, state: start } = load(number);
    let state = start;
    for (let uses = 0; state.status === 'playing'; uses++) {
      expect(uses).toBeLessThan(12);
      const { ids, state: after } = planBlow(power, board, pile, state, nothing, alike);
      expect(ids.length).toBeGreaterThan(0);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(state.remaining.has(id)).toBe(true);
      expect(after.remaining.size).toBe(state.remaining.size - ids.length);
      for (const id of after.frozen) expect(after.remaining.has(id)).toBe(true);
      expect(solve(restOf(board, after)).solvable).toBe(true);
      state = after;
    }
    expect(state).toMatchObject({ status: 'won', hearts: 3 });
  });

  it.each([16, 18, 20, 21, 33])('leaves the marked ropes of level %i to the player', (number) => {
    const { pile, specials, board, state: start } = load(number);
    const marked = new Set(specials.feature!.tags.map(({ id }) => id));
    let state = start;
    for (;;) {
      const { ids, state: after } = planBlow(power, board, pile, state, marked, alike);
      for (const id of ids) expect(marked.has(id)).toBe(false);
      if (ids.length === 0) break;
      state = after;
    }
    expect(state.status).toBe('playing');
    for (const id of marked) expect(state.remaining.has(id)).toBe(true);
  });

  it('does nothing when the game is over', () => {
    const { pile, board, state } = load(5);
    const lost = { ...state, status: 'lost' as const };
    expect(planBlow(power, board, pile, lost, nothing, alike)).toEqual({ ids: [], state: lost });
  });
});

describe('what each of them takes', () => {
  it('bomb: the ropes around one spot, the nearest first', () => {
    const { pile, board, state } = load(40);
    const { ids, center, reach } = planBlow('bomb', board, pile, state, nothing, alike);
    expect(ids).toHaveLength(blowSize(board.ropeIds.length, board.ropeIds.length));
    const away = (id: number) => Math.min(...pile.ropes[id].points.map(([x, y]) => Math.hypot(x - center![0], y - center![1])));
    // The plan looks at every second point of a rope.
    expect(Math.max(...ids.map(away))).toBeLessThanOrEqual(reach! + 0.01);
    for (const id of board.ropeIds) if (!ids.includes(id)) expect(away(id)).toBeGreaterThan(reach! - 1);
    expect(away(ids[0])).toBeLessThan(1);
  });

  it('bolt: whole colours, the most common first', () => {
    const { pile, board, state } = load(40);
    const { ids } = planBlow('bolt', board, pile, state, nothing, alike);
    const struck = new Set(ids.map((id) => pile.ropes[id].color));
    for (const { id, color } of pile.ropes) expect(ids.includes(id)).toBe(struck.has(color));
    const count = (color: string) => pile.ropes.filter((rope) => rope.color === color).length;
    for (const { color } of pile.ropes) if (!struck.has(color)) expect(count(color)).toBeLessThanOrEqual(count(pile.ropes[ids[0]].color));
  });

  it('bolt: at least a seventh of the ropes from the first strike on', () => {
    for (let number = POWERS.bolt; number <= LEVELS.length; number += 23) {
      const { pile, board, state } = load(number);
      const { ids } = planBlow('bolt', board, pile, state, nothing, alike);
      expect(ids.length / board.ropeIds.length).toBeGreaterThan(1 / 7);
      expect(ids.length / board.ropeIds.length).toBeLessThan(0.45);
    }
  });

  it('magnet: only ropes with nothing left on them', () => {
    const { pile, board, state } = load(30);
    const { ids } = planBlow('magnet', board, pile, state, nothing, alike);
    const left = new Set(state.remaining);
    for (const id of ids) {
      expect(blockersOf(board, left, id)).toEqual([]);
      left.delete(id);
    }
  });
});
