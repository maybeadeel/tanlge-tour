import type { Point } from './geometry';
import type { RopeColor } from './picture';
import { freeRopes, type Board, type GameState } from './rules';
import type { Tangle } from './tangle';

/** Helpers that clear many ropes in one go, and the level of the tour from which players have them. */
export const POWERS = { bomb: 5, bolt: 10, magnet: 14 } as const;
export type Power = keyof typeof POWERS;
export const POWER_LIST = Object.keys(POWERS) as Power[];
/** Every player begins with this many of each. */
export const POWERS_AT_START = 3;

export const hasPower = (power: Power, next: number): boolean => next >= POWERS[power];

/** Two to three of ten ropes: three of ten that are still there, but never less than two of ten of the whole level. */
export const blowSize = (total: number, left: number): number =>
  Math.min(left, Math.max(4, Math.ceil(total * 0.2), Math.floor(left * 0.3)));
/** Lightning strikes whole colours. It takes another colour when the first one was fewer than this. */
const fewestStrikes = (total: number): number => Math.max(3, Math.round(total * 0.15));

export interface Blow {
  /** Ropes in the order in which they go. */
  ids: number[];
  /** Middle of the blast, in picture units, and how far away its last rope is. Only the bomb has them. */
  center?: Point;
  reach?: number;
  state: GameState;
}

/**
 * Plans what a helper does. It may take ropes from under others, because taking a rope away never blocks
 * another one. `skip` holds ropes the player should tap, `value` tells which free rope opens up the most.
 */
export function planBlow(
  power: Power, board: Board, tangle: Tangle, state: GameState, skip: ReadonlySet<number>, value: (id: number) => number,
): Blow {
  const pool = [...state.remaining].filter((id) => !skip.has(id));
  if (pool.length === 0 || state.status !== 'playing') return { ids: [], state };
  const total = board.ropeIds.length;
  const count = blowSize(total, pool.length);
  const plan = power === 'bomb' ? thickestSpot(tangle, pool, count)
    : power === 'bolt' ? { ids: mostCommon(tangle, pool, fewestStrikes(total)) }
      : { ids: topLayers(board, state.remaining, skip, count, value) };
  return { ...plan, state: without(state, plan.ids) };
}

function without(state: GameState, ids: readonly number[]): GameState {
  const remaining = new Set(state.remaining);
  const frozen = new Set(state.frozen);
  for (const id of ids) {
    remaining.delete(id);
    frozen.delete(id);
  }
  return { ...state, remaining, frozen, status: remaining.size === 0 ? 'won' : 'playing' };
}

/** More places than this are not worth a look. The best ones are close to each other anyway. */
const MOST_SPOTS = 70;

/** The place where that many ropes lie closest together, and the ropes from the inside out. */
function thickestSpot({ ropes, contacts }: Tangle, pool: readonly number[], count: number): Required<Pick<Blow, 'ids' | 'center' | 'reach'>> {
  const isThere = new Set(pool);
  const crossings = contacts.filter(({ upper, lower }) => isThere.has(upper) && isThere.has(lower)).map(({ at }) => at);
  const spots = crossings.length > 0 ? crossings : pool.map((id) => ropes[id].points[ropes[id].points.length >> 1]);
  const step = Math.max(1, spots.length / MOST_SPOTS);
  let best = { ids: [] as number[], center: spots[0], reach: Infinity };
  for (let i = 0; i < spots.length; i += step) {
    const center = spots[Math.floor(i)];
    const near = pool.map((id) => ({ id, away: awayFrom(center, ropes[id].points) })).sort((a, b) => a.away - b.away).slice(0, count);
    const reach = near[near.length - 1].away;
    if (reach < best.reach) best = { ids: near.map(({ id }) => id), center, reach };
  }
  return best;
}

function awayFrom([x, y]: Point, points: readonly Point[]): number {
  let least = Infinity;
  for (let i = 0; i < points.length; i += 2) least = Math.min(least, (points[i][0] - x) ** 2 + (points[i][1] - y) ** 2);
  return Math.sqrt(least);
}

/** All ropes of the colour that is there most often, from the top of the picture down. Then the next colour, until it is enough. */
function mostCommon({ ropes }: Tangle, pool: readonly number[], enough: number): number[] {
  const kinds = new Map<RopeColor, number[]>();
  for (const id of pool) kinds.set(ropes[id].color, [...(kinds.get(ropes[id].color) ?? []), id]);
  const height = (id: number) => ropes[id].points[ropes[id].points.length >> 1][1];
  const ids: number[] = [];
  for (const kind of [...kinds.values()].sort((a, b) => b.length - a.length)) {
    if (ids.length >= enough) break;
    ids.push(...kind.sort((a, b) => height(a) - height(b)));
  }
  return ids;
}

/** Ropes with nothing on them, then those that lay right under them, and so on. */
function topLayers(board: Board, remaining: ReadonlySet<number>, skip: ReadonlySet<number>, count: number, value: (id: number) => number): number[] {
  const left = new Set(remaining);
  const ids: number[] = [];
  while (ids.length < count) {
    const layer = freeRopes(board, left).filter((id) => !skip.has(id)).sort((a, b) => value(b) - value(a)).slice(0, count - ids.length);
    if (layer.length === 0) break;
    for (const id of layer) left.delete(id);
    ids.push(...layer);
  }
  return ids;
}
