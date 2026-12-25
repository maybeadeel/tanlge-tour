import type { FeatureKind } from '../core/features';

/** What the pins on marked ropes show. The drawings are 24 units wide. */
const MARKS: Record<Exclude<FeatureKind, 'route'> | 'flag', string> = {
  shield: '<path d="M12 2 3 6v5q0 7 9 11 9-4 9-11V6Z" fill="currentColor"/><path d="m8 12 3 3 5-6" stroke="#1867a6"/>',
  twins: '<path d="m9 6 2-2a6 6 0 0 1 9 8l-3 3M7 9l-3 3a6 6 0 0 0 8 9l3-3m-7-2 8-8"/>',
  compass: '<circle cx="12" cy="12" r="10"/><path d="m7 17 3-7 7-3-3 7Z" fill="currentColor"/>',
  express: '<path d="m3 7 9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5m-9 5v10m-4-18 9 5v5"/>',
  gate: '<path d="M3 21V9a9 8 0 0 1 18 0v12M3 10h18M8 5v16m8-16v16M3 16h18"/>',
  sun: '<circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  pass: '<path d="M2 6h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4ZM16 7v2m0 6v2M6 12h6"/>',
  flag: '<path d="M5 22V3m0 1Q9 1 13 4t8 0v10q-4 3-8 0t-8 0Z" fill="currentColor"/>',
};
export type Mark = keyof typeof MARKS;

export const markArt = (mark: Mark): string =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">${MARKS[mark]}</svg>`;
