import { distance, type Point } from './geometry';
import { blockersOf, tapRope, type Board, type GameState, type TapResult } from './rules';
import type { Specials } from './specials';
import type { Tangle } from './tangle';

export type FeatureKind = 'shield' | 'route' | 'twins' | 'compass' | 'express' | 'gate' | 'sun' | 'pass';
export interface Tag {
  id: number;
  at: Point;
}
export interface Feature {
  kind: FeatureKind;
  tags: readonly Tag[];
}

export const DIRECTIONS: Record<FeatureKind, string> = {
  shield: 'Collect the shield to protect one heart',
  route: 'Clear the stops in order • 1, 2, 3',
  twins: 'Tap either link to pull both ropes',
  compass: 'Collect the compass for 3 guided moves',
  express: 'Clear the parcel in 4 moves for +10 miles',
  gate: 'Both flags open the gate',
  sun: 'Clear the sun to melt all ice',
  pass: 'Collect a pass to pull one covered rope',
};
const FEATURES: Partial<Record<number, FeatureKind>> = {
  1: 'shield', 3: 'route', 6: 'twins', 8: 'compass', 11: 'express', 13: 'gate', 16: 'sun', 18: 'pass',
};

/** A single new idea at a time. Prefer visible free ropes with space for a small badge. */
export function selectFeature(tangle: Tangle, number: number, specials: Specials): Feature | undefined {
  if (number < 16) return;
  const kind = FEATURES[(number - 15) % 20] ?? (number % 10 === 0 ? (number % 20 ? 'route' : 'gate') : undefined);
  if (!kind || (kind === 'sun' && !specials.ice.length)) return;
  const { order, ropes, contacts } = tangle;
  const skip = new Set([...specials.ice, ...specials.locks.flatMap((pair) => [pair.key, pair.lock])]);
  const taken = specials.locks.flatMap((pair) => [pair.keyAt, pair.lockAt]);
  const covered = new Set(contacts.map((c) => c.lower));
  const count = kind === 'gate' || kind === 'route' ? 3 : kind === 'twins' ? 2 : 1;
  const candidates: (Tag & { score: number })[] = [];
  for (const id of order) {
    const buried = covered.has(id);
    if (skip.has(id) || (buried && kind !== 'gate' && kind !== 'route')) continue;
    const points = ropes[id].points;
    let score = 0;
    let at = points[0];
    for (let i = 2; i < points.length - 2; i += 3) {
      const p = points[i];
      if (taken.some((other) => distance(p, other) < 15)) continue;
      let room = Math.min(9, i * 0.8, (points.length - i) * 0.8, p[0], 100 - p[0], p[1], 140 - p[1]);
      for (const other of ropes) {
        if (other.id === id || room <= score) continue;
        for (let j = 0; j < other.points.length && room > score; j += 3) {
          const dx = other.points[j][0] - p[0], dy = other.points[j][1] - p[1];
          room = Math.min(room, Math.sqrt(dx * dx + dy * dy));
        }
      }
      if (room > score) [score, at] = [room, p];
    }
    if (score >= 2.4) candidates.push({ id, at, score: score + (buried ? 0 : 3) });
  }
  const tags: Tag[] = [];
  for (const { id, at } of candidates.sort((a, b) => b.score - a.score)) {
    if (tags.every((other) => distance(at, other.at) >= 14)) tags.push({ id, at });
    if (tags.length === count) break;
  }
  if (tags.length !== count) return;
  tags.sort((a, b) => order.indexOf(b.id) - order.indexOf(a.id));
  return { kind, tags };
}

/** Per-attempt bonuses never carry over to a retry or a replay. */
export interface Perks {
  shield: boolean;
  pass: boolean;
  guides: number;
  moves: number;
  bonus: number;
}
export const freshPerks = (): Perks => ({ shield: false, pass: false, guides: 0, moves: 0, bonus: 0 });

export interface Move {
  result: TapResult;
  perks: Perks;
  second?: number;
  thawed?: readonly number[];
  notice?: string;
}

/** Apply optional power-ups outside the base rules. The plain solver can always finish without any. */
export function playMove(board: Board, specials: Specials, state: GameState, id: number, before: Perks): Move {
  const feature = specials.feature;
  const perks = { ...before };
  const marked = feature?.tags.some((t) => t.id === id);
  let result = tapRope(board, state, id);
  if (result.type === 'ignored') return { result, perks };
  let notice: string | undefined;
  if (result.type === 'blocked') {
    if (perks.shield) {
      perks.shield = false;
      return { result: { ...result, state }, perks, notice: 'Shield used • heart saved' };
    }
    if (!perks.pass || specials.locks.some((pair) => pair.lock === id && state.remaining.has(pair.key))) return { result, perks };
    const open = new Map(board.coveredBy);
    open.delete(id);
    result = tapRope({ ...board, coveredBy: open }, state, id);
    perks.pass = false;
    notice = 'Pass used';
  }
  perks.moves++;
  if (perks.guides) perks.guides--;
  if (result.type !== 'cleared' || !feature || !marked) return { result, perks, notice };
  switch (feature.kind) {
    case 'shield':
      perks.shield = true;
      notice = 'Shield ready • one safe mistake';
      break;
    case 'pass':
      perks.pass = true;
      notice = 'Pass ready • pick a covered rope';
      break;
    case 'compass':
      perks.guides = 3;
      notice = 'Compass ready • 3 guided moves';
      break;
    case 'express':
      if (perks.moves <= 4) {
        perks.bonus = 10;
        notice = 'Express delivery • +10 miles';
      }
      break;
    case 'twins': {
      const other = feature.tags.find((tag) => tag.id !== id)!.id;
      if (!blockersOf(board, result.state.remaining, other).length) {
        const extra = tapRope(board, result.state, other);
        if (extra.type === 'cleared') return { result: extra, perks, second: other, notice: 'Double pickup!' };
      }
      break;
    }
    case 'sun': {
      const thawed = [...result.state.frozen];
      return {
        result: { ...result, state: { ...result.state, frozen: new Set() } }, perks, thawed,
        notice: thawed.length ? 'Ice melted!' : undefined,
      };
    }
    case 'gate':
      if (feature.tags.slice(0, 2).every((tag) => !result.state.remaining.has(tag.id))) notice = 'Gate open';
      break;
    case 'route': {
      const next = feature.tags.findIndex((tag) => result.state.remaining.has(tag.id));
      notice = next === -1 ? 'Route complete!' : 'Next stop • ' + (next + 1);
      break;
    }
  }
  return { result, perks, notice };
}
