export const MAX_HEARTS = 3;

/** The part of a level the rules need. */
export interface Board {
  ropeIds: readonly number[];
  /** For every rope, the ropes that must go first: they lie on top of it or carry its key. */
  coveredBy: ReadonlyMap<number, ReadonlySet<number>>;
  /** Ropes in ice need one extra tap. */
  frozen: ReadonlySet<number>;
}

export interface GameState {
  remaining: ReadonlySet<number>;
  /** Ropes that are still in ice. */
  frozen: ReadonlySet<number>;
  hearts: number;
  status: 'playing' | 'won' | 'lost';
}

export type TapResult =
  | { type: 'cleared'; state: GameState }
  | { type: 'cracked'; state: GameState }
  | { type: 'blocked'; state: GameState; blockers: number[] }
  | { type: 'ignored'; state: GameState };

export function newGame(board: Board, hearts = MAX_HEARTS): GameState {
  return { remaining: new Set(board.ropeIds), frozen: board.frozen, hearts, status: 'playing' };
}

/** Remaining ropes that hold the given rope down. */
export function blockersOf(board: Board, remaining: ReadonlySet<number>, id: number): number[] {
  return [...(board.coveredBy.get(id) ?? [])].filter((top) => remaining.has(top));
}

export function freeRopes(board: Board, remaining: ReadonlySet<number>): number[] {
  return board.ropeIds.filter(
    (id) => remaining.has(id) && blockersOf(board, remaining, id).length === 0,
  );
}

/** Ropes that can go now because the given one has just left. */
export function freedBy(board: Board, remaining: ReadonlySet<number>, id: number): number[] {
  return freeRopes(board, remaining).filter((other) => board.coveredBy.get(other)?.has(id));
}

/**
 * The shortest way from a rope that is held down to one that can go right now. Every rope in the
 * list holds down the one before it, so pulling them from the last to the first works.
 */
export function wayOut(board: Board, remaining: ReadonlySet<number>, id: number): number[] {
  const cameFrom = new Map<number, number>([[id, id]]);
  const queue = [id];
  for (const here of queue) {
    const blockers = blockersOf(board, remaining, here);
    if (blockers.length === 0) {
      const way: number[] = [];
      for (let at = here; at !== id; at = cameFrom.get(at)!) way.unshift(at);
      return way;
    }
    for (const next of blockers) {
      if (cameFrom.has(next)) continue;
      cameFrom.set(next, here);
      queue.push(next);
    }
  }
  return [];
}

/** Applies one tap. Never changes the state that was passed in. */
export function tapRope(board: Board, state: GameState, id: number): TapResult {
  if (state.status !== 'playing' || !state.remaining.has(id)) return { type: 'ignored', state };

  const blockers = blockersOf(board, state.remaining, id);
  if (blockers.length > 0) {
    const hearts = state.hearts - 1;
    const status = hearts === 0 ? 'lost' : 'playing';
    return { type: 'blocked', blockers, state: { ...state, hearts, status } };
  }

  if (state.frozen.has(id)) {
    const frozen = new Set(state.frozen);
    frozen.delete(id);
    return { type: 'cracked', state: { ...state, frozen } };
  }

  const remaining = new Set(state.remaining);
  remaining.delete(id);
  const status = remaining.size === 0 ? 'won' : 'playing';
  return { type: 'cleared', state: { ...state, remaining, status } };
}
