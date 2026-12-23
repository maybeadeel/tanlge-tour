import { freeRopes, type Board } from './rules';

export interface SolveReport {
  solvable: boolean;
  /** Ropes in an order that clears the board. */
  order: number[];
  /** How many times "clear every free rope" was needed. */
  rounds: number;
  freeAtStart: number;
  /** Ropes that can never be cleared. Empty when the level is solvable. */
  stuck: number[];
}

/**
 * Clears every free rope again and again. Clearing a rope never blocks another
 * one, so if this gets stuck, no other order would work either.
 */
export function solve(board: Board): SolveReport {
  const remaining = new Set(board.ropeIds);
  const order: number[] = [];
  const freeAtStart = freeRopes(board, remaining).length;
  let rounds = 0;

  while (remaining.size > 0) {
    const free = freeRopes(board, remaining);
    if (free.length === 0) break;
    rounds++;
    for (const id of free) remaining.delete(id);
    order.push(...free);
  }

  return { solvable: remaining.size === 0, order, rounds, freeAtStart, stuck: [...remaining] };
}
