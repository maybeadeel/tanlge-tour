export type Mood = 'calm' | 'steady' | 'hard' | 'boss';

export interface Plan {
  mood: Mood;
  /** Wished number of ropes. The seed chooser cuts the picture until it has about that many. */
  ropes: number;
  /** Wished share of ropes that are free at the start. */
  free: number;
  /** Wished number of solver rounds. */
  depth: number;
}

/** Levels that were set by hand before the world tour begins. */
export const INTRO = 15;

/**
 * One chapter of 20 levels. Tension builds up over three or four levels, breaks on a hard one and is
 * followed by a calm level, so players can catch their breath and feel how much they have improved.
 */
const RHYTHM: readonly Mood[] = [
  'calm', 'steady', 'steady', 'hard', 'boss',
  'calm', 'steady', 'steady', 'hard', 'steady',
  'calm', 'steady', 'steady', 'hard', 'boss',
  'calm', 'steady', 'steady', 'hard', 'hard',
];
const PUSH: Record<Mood, number> = { calm: -0.2, steady: 0, hard: 0.24, boss: 0.36 };
/** Ropes at the start and at the end of the world tour. */
const ROPES: Record<Mood, readonly [number, number]> = { calm: [20, 28], steady: [24, 35], hard: [30, 46], boss: [40, 54] };
const INTRO_MOODS: Partial<Record<number, Mood>> = { 7: 'hard', 10: 'boss', 11: 'hard', 15: 'hard' };

/** Extra miles for the levels that ask for more. */
export const MOOD_MILES: Record<Mood, number> = { calm: 0, steady: 0, hard: 5, boss: 15 };

/** The whole tour climbs quickly for the first 150 levels and gently after that. */
export function planOf(number: number): Plan {
  if (number <= INTRO) return { mood: INTRO_MOODS[number] ?? 'steady', ropes: 24, free: 0.4, depth: 5 };
  const mood = RHYTHM[(number - INTRO - 1) % RHYTHM.length];
  const climb = 1 - Math.exp(-(number - INTRO) / 130);
  const heat = Math.min(1, Math.max(0, 0.2 + 0.5 * climb + PUSH[mood]));
  const [from, to] = ROPES[mood];
  return {
    mood,
    ropes: Math.round(from + (to - from) * climb),
    free: 0.46 - 0.26 * heat,
    depth: Math.round(4 + 8 * heat),
  };
}
