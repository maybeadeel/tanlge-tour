import { POWER_LIST, POWERS } from '../core/powers';
import type { Specials } from '../core/specials';

/** Everything that is explained once, and the level of the tour in which players meet it first. */
export const TOPICS = {
  ...POWERS,
  look: 4, lock: 8, ice: 12, shield: 16, route: 18, zoom: 19, gate: 20, twins: 21, compass: 23, express: 26, sun: 31, pass: 33,
} as const;
/** Helpers and ways to use the hands. They belong to no board, so their level is a choice. One at a time is enough. */
const FOR_EVERY_BOARD = [...POWER_LIST, 'look', 'zoom'] as const;
export type Topic = keyof typeof TOPICS;

/** Everything special about a board, the more general things first. */
export function topicsOf({ locks, ice, feature }: Specials): Topic[] {
  return [...(locks.length > 0 ? ['lock' as const] : []), ...(ice.length > 0 ? ['ice' as const] : []), ...(feature ? [feature.kind] : [])];
}

/**
 * What this level brings that the player has never seen. Daily puzzles can be ahead of the tour,
 * and whoever is already past the first level with something knows it. Helpers and gestures are different:
 * nothing on a board tells about them, so players hear of them no matter how far they are.
 */
export function newsIn(specials: Specials, number: number, { next, seen }: { next: number; seen: readonly string[] }): Topic[] {
  const general = FOR_EVERY_BOARD.find((topic) => number >= TOPICS[topic] && !seen.includes(topic));
  const things = topicsOf(specials).filter((topic) => next <= TOPICS[topic] && !seen.includes(topic));
  return general ? [general, ...things] : things;
}
