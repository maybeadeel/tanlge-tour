import { describe, expect, it } from 'vitest';
import type { Board } from '../src/core/rules';
import { solve } from '../src/core/solver';

const board = (rows: number[][]): Board => ({
  ropeIds: rows.map((_, id) => id),
  coveredBy: new Map(rows.map((above, id) => [id, new Set(above)])),
  frozen: new Set(),
});

describe('solver', () => {
  it('finds an order from the top to the bottom', () => {
    expect(solve(board([[1], [2], []]))).toEqual({ solvable: true, order: [2, 1, 0], rounds: 3, freeAtStart: 1, stuck: [] });
  });

  it('clears loose ropes in one round', () => {
    expect(solve(board([[], [], []]))).toMatchObject({ solvable: true, rounds: 1, freeAtStart: 3 });
  });

  it('notices ropes that hold each other down', () => {
    expect(solve(board([[1], [0], []]))).toMatchObject({ solvable: false, order: [2], stuck: [0, 1] });
  });

  it('notices ropes that wait for a stuck rope', () => {
    expect(solve(board([[1], [2], [1], []]))).toMatchObject({ solvable: false, stuck: [0, 1, 2] });
  });
});
