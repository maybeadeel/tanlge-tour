import { DESTINATIONS, type Country } from '../levels/countries';

export interface Melody {
  /** Sound file of the instrument and the pitch it was made with (60 is the middle C). */
  instrument: 'box' | 'harp' | 'oud' | 'koto';
  recorded: number;
  notes: readonly number[];
}

/** The music behind the game is in D major. Moved up by this many half tones, each tune goes with it. */
const up = (steps: number, notes: readonly number[]): number[] => notes.map((note) => note + steps);

// Keep the four existing recordings and note sequences intact across the tour.
const LIBRARY: Record<'welcome' | 'france' | 'egypt' | 'japan', Melody> = {
  // Ah! vous dirai-je, maman
  welcome: {
    instrument: 'box',
    recorded: 76,
    notes: up(2, [
      72, 72, 79, 79, 81, 81, 79, 77, 77, 76, 76, 74, 74, 72,
      79, 79, 77, 77, 76, 76, 74, 79, 79, 77, 77, 76, 76, 74,
    ]),
  },
  // Frère Jacques
  france: {
    instrument: 'harp',
    recorded: 72,
    notes: up(2, [
      72, 74, 76, 72, 72, 74, 76, 72, 76, 77, 79, 76, 77, 79,
      79, 81, 79, 77, 76, 72, 79, 81, 79, 77, 76, 72, 72, 67, 72, 72, 67, 72,
    ]),
  },
  // Written for this game in the Hijaz scale
  egypt: {
    instrument: 'oud',
    recorded: 64,
    notes: up(4, [
      62, 66, 67, 69, 70, 69, 67, 66, 67, 66, 63, 62, 62, 69, 69, 70, 72, 70, 69, 67,
      66, 67, 69, 66, 63, 66, 63, 62, 62, 66, 69, 74, 72, 70, 69, 70, 69, 67, 66, 63, 62,
    ]),
  },
  // Sakura Sakura
  japan: {
    instrument: 'koto',
    recorded: 69,
    notes: up(2, [
      69, 69, 71, 69, 69, 71, 69, 71, 72, 71, 69, 71, 69, 65, 64, 60, 64, 65, 64, 64, 60, 59,
      69, 71, 72, 71, 69, 71, 69, 65, 64, 60, 64, 65, 64, 64, 60, 59, 69, 69, 71, 69, 69, 71, 64, 65, 71, 69, 65, 64,
    ]),
  },
};

const themes = { desert: LIBRARY.egypt, garden: LIBRARY.japan, coast: LIBRARY.welcome, alpine: LIBRARY.france, city: LIBRARY.france };
export const MELODIES = {
  ...LIBRARY,
  ...Object.fromEntries(DESTINATIONS.map(({ id, theme }) => [id, themes[theme]])),
} as Record<Country['id'], Melody>;
