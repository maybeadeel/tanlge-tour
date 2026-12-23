import { DESTINATIONS, type Country } from '../levels/countries';

export interface Melody {
  /** Sound file of the instrument and the pitch it was made with (60 is the middle C). */
  instrument: 'box' | 'harp' | 'oud' | 'koto';
  recorded: number;
  notes: readonly number[];
}

// Original 24-note phrases. Each stop combines a theme, an instrument and an answering phrase.
const THEMES = [
  [0, 4, 7, 9, 7, 4, 2, 4], [0, 3, 5, 7, 10, 8, 7, 5], [0, 2, 7, 9, 12, 9, 7, 2],
  [0, 4, 5, 7, 5, 9, 7, 4], [0, 7, 5, 3, 5, 7, 10, 7],
];
const TONICS: Record<Melody['instrument'], number> = { harp: 76, koto: 72, box: 76, oud: 64 };
function song(index: number): Melody {
  const instrument = (['oud', 'harp', 'box', 'koto'] as const)[index % 4];
  const recorded = TONICS[instrument];
  const [a, b, c, d, e, f, g, h] = THEMES[index % THEMES.length];
  const root = recorded - 8 + Math.floor(index / 5);
  const notes = [a, b, c, d, e, f, g, h, c, b, a, d, c, e, f, d, e, g, f, d, b, c, b, a];
  return { instrument, recorded, notes: notes.map((pitch) => root + pitch) };
}

/** Every cleared rope plays the next note. All tunes are old folk songs or written for this game. */
export const MELODIES: Record<Country['id'], Melody> = {
  ...Object.fromEntries(DESTINATIONS.map(({ id }, i) => [id, song(i)])) as Record<Country['id'], Melody>,
  // Ah! vous dirai-je, maman
  welcome: {
    instrument: 'box',
    recorded: 76,
    notes: [
      72, 72, 79, 79, 81, 81, 79, 77, 77, 76, 76, 74, 74, 72,
      79, 79, 77, 77, 76, 76, 74, 79, 79, 77, 77, 76, 76, 74,
    ],
  },
  // Frère Jacques
  france: {
    instrument: 'harp',
    recorded: 72,
    notes: [
      72, 74, 76, 72, 72, 74, 76, 72, 76, 77, 79, 76, 77, 79,
      79, 81, 79, 77, 76, 72, 79, 81, 79, 77, 76, 72, 72, 67, 72, 72, 67, 72,
    ],
  },
  // Written for this game in the Hijaz scale
  egypt: {
    instrument: 'oud',
    recorded: 64,
    notes: [
      62, 66, 67, 69, 70, 69, 67, 66, 67, 66, 63, 62, 62, 69, 69, 70, 72, 70, 69, 67,
      66, 67, 69, 66, 63, 66, 63, 62, 62, 66, 69, 74, 72, 70, 69, 70, 69, 67, 66, 63, 62,
    ],
  },
  // Sakura Sakura
  japan: {
    instrument: 'koto',
    recorded: 69,
    notes: [
      69, 69, 71, 69, 69, 71, 69, 71, 72, 71, 69, 71, 69, 65, 64, 60, 64, 65, 64, 64, 60, 59,
      69, 71, 72, 71, 69, 71, 69, 65, 64, 60, 64, 65, 64, 64, 60, 59, 69, 69, 71, 69, 69, 71, 64, 65, 71, 69, 65, 64,
    ],
  },
};
