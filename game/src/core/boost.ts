import { freeRopes, tapRope, type Board, type GameState } from './rules';

/** Clean taps that fill the jet. */
export const BOOST_FULL = 8;

/** Players on a run of wins begin with a part of the jet already filled. */
export const startCharge = (winStreak: number): number => [0, 2, 5][winStreak] ?? BOOST_FULL;

export const charged = (charge: number): number => Math.min(BOOST_FULL, charge + 1);

/** A mistake costs half of what was saved up. A jet that is ready stays ready. */
export const cooled = (charge: number): number => (charge >= BOOST_FULL ? charge : Math.floor(charge / 2));

/** How many ropes one flight pulls. Dense boards get longer flights. */
export const boostReach = (ropes: number): number => (ropes < 14 ? 2 : ropes < 28 ? 3 : ropes < 42 ? 4 : 5);

export interface JetFlight {
  /** Ropes in the order in which the jet pulls them. */
  ids: number[];
  state: GameState;
}

/**
 * Plans a flight over the board. Every rope is free when the jet reaches it, and ropes that the
 * jet has just uncovered come first, so one pull visibly leads to the next. Ice does not stop it.
 * `value` tells which free rope is worth the most, `skip` holds ropes the player should tap.
 */
export function planJet(board: Board, state: GameState, reach: number, skip: ReadonlySet<number>, value: (id: number) => number): JetFlight {
  const ids: number[] = [];
  let now = state;
  while (ids.length < reach && now.status === 'playing') {
    const last = ids[ids.length - 1];
    const free = freeRopes(board, now.remaining).filter((id) => !skip.has(id));
    if (free.length === 0) break;
    const score = (id: number) => value(id) + (last !== undefined && board.coveredBy.get(id)?.has(last) ? 1000 : 0);
    const next = free.reduce((best, id) => (score(id) > score(best) ? id : best));
    if (now.frozen.has(next)) now = tapRope(board, now, next).state;
    now = tapRope(board, now, next).state;
    ids.push(next);
  }
  return { ids, state: now };
}

/** Hints that a second chance costs. It gets dearer within one attempt. */
export const rescueCost = (rescues: number): number => 2 * 2 ** rescues;
export const RESCUE_HEARTS = 2;

/** Puts a lost game back on its feet. Everything cleared so far stays cleared. */
export function rescue(state: GameState): GameState {
  return state.status === 'lost' ? { ...state, hearts: RESCUE_HEARTS, status: 'playing' } : state;
}
