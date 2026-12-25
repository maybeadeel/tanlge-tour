import { describe, expect, it } from 'vitest';
import { blockersOf, freedBy, freeRopes, MAX_HEARTS, newGame, tapRope, wayOut, type Board, type GameState } from '../src/core/rules';

/** Rope 2 lies on rope 1, and rope 1 lies on rope 0. Rope 3 is alone. */
const board = (frozen: number[] = []): Board => ({
  ropeIds: [0, 1, 2, 3],
  coveredBy: new Map([[0, new Set([1])], [1, new Set([2])], [2, new Set<number>()], [3, new Set<number>()]]),
  frozen: new Set(frozen),
});

const play = (rules: Board, ids: number[], hearts?: number): GameState =>
  ids.reduce((state, id) => tapRope(rules, state, id).state, newGame(rules, hearts));

describe('rules', () => {
  it('starts with every rope and three hearts', () => {
    const state = newGame(board());
    expect(state.remaining.size).toBe(4);
    expect(state.hearts).toBe(MAX_HEARTS);
    expect(state.status).toBe('playing');
  });

  it('only calls ropes free when nothing lies on them', () => {
    expect(freeRopes(board(), new Set([0, 1, 2, 3]))).toEqual([2, 3]);
    expect(freeRopes(board(), new Set([0, 1, 3]))).toEqual([1, 3]);
    expect(blockersOf(board(), new Set([0, 1, 2, 3]), 0)).toEqual([1]);
    expect(blockersOf(board(), new Set([0]), 0)).toEqual([]);
  });

  it('tells which ropes a pull has set free', () => {
    expect(freedBy(board(), new Set([0, 1, 3]), 2)).toEqual([1]);
    expect(freedBy(board(), new Set([0, 1, 2]), 3), 'nothing lay under it').toEqual([]);
    const pair: Board = { ...board(), coveredBy: new Map([[0, new Set([1, 2])]]) };
    expect(freedBy(pair, new Set([0, 1, 3]), 2), 'another rope still lies on it').toEqual([]);
    expect(freedBy(pair, new Set([0, 3]), 1)).toEqual([0]);
  });

  it('leads from a covered rope to one that can go', () => {
    expect(wayOut(board(), new Set([0, 1, 2, 3]), 0)).toEqual([1, 2]);
    expect(wayOut(board(), new Set([0, 1, 3]), 0)).toEqual([1]);
    expect(wayOut(board(), new Set([0, 1, 2, 3]), 3), 'a free rope needs no help').toEqual([]);
  });

  it('takes the shortest of several ways out', () => {
    const maze: Board = {
      ropeIds: [0, 1, 2, 3, 4], frozen: new Set(),
      coveredBy: new Map([[0, new Set([1, 4])], [1, new Set([2])], [2, new Set([3])]]),
    };
    expect(wayOut(maze, new Set([0, 1, 2, 3, 4]), 0)).toEqual([4]);
    expect(wayOut(maze, new Set([0, 1, 2, 3]), 0)).toEqual([1, 2, 3]);
  });

  it('clears a free rope and costs nothing', () => {
    const start = newGame(board());
    const result = tapRope(board(), start, 2);
    expect(result.type).toBe('cleared');
    expect([...result.state.remaining]).toEqual([0, 1, 3]);
    expect(result.state.hearts).toBe(3);
    expect(start.remaining.size, 'the old state stays as it was').toBe(4);
  });

  it('takes one heart for a blocked rope and names the blockers', () => {
    const result = tapRope(board(), newGame(board()), 0);
    expect(result).toMatchObject({ type: 'blocked', blockers: [1], state: { hearts: 2, status: 'playing' } });
    expect(result.state.remaining.size).toBe(4);
  });

  it('is lost at zero hearts and then ignores taps', () => {
    const lost = play(board(), [0, 1, 0]);
    expect(lost).toMatchObject({ hearts: 0, status: 'lost' });
    expect(tapRope(board(), lost, 2)).toEqual({ type: 'ignored', state: lost });
  });

  it('is won when the board is empty', () => {
    const won = play(board(), [3, 2, 1, 0]);
    expect(won).toMatchObject({ hearts: 3, status: 'won' });
    expect(won.remaining.size).toBe(0);
  });

  it('ignores ropes that are gone or never existed', () => {
    const state = play(board(), [2]);
    expect(tapRope(board(), state, 2).type).toBe('ignored');
    expect(tapRope(board(), state, 99).type).toBe('ignored');
  });

  it('needs two taps for a rope in ice', () => {
    const icy = board([2]);
    const first = tapRope(icy, newGame(icy), 2);
    expect(first.type).toBe('cracked');
    expect(first.state.remaining.has(2)).toBe(true);
    expect(first.state.hearts).toBe(3);
    expect(freeRopes(icy, first.state.remaining), 'it still holds down the rope below').not.toContain(1);
    const second = tapRope(icy, first.state, 2);
    expect(second.type).toBe('cleared');
    expect(newGame(icy).frozen.has(2), 'a new game starts with fresh ice').toBe(true);
  });

  it('does not break the ice of a blocked rope', () => {
    const icy = board([0]);
    const result = tapRope(icy, newGame(icy), 0);
    expect(result.type).toBe('blocked');
    expect(result.state.frozen.has(0)).toBe(true);
  });

  it('cannot be lost with endless hearts', () => {
    const state = play(board(), Array.from({ length: 20 }, () => 0), Infinity);
    expect(state).toMatchObject({ hearts: Infinity, status: 'playing' });
  });
});
