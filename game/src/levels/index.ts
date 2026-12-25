import { WORLD } from './world';
import type { Picture } from '../core/picture';
import { COUNTRIES, type Country } from './countries';
import { planOf, type Mood } from './difficulty';
import {
  balloon, bicycle, camel, cat, croissant, eiffelTower, fan, felucca, fuji, globe, koi, paperPlane, pyramids, suitcase, sushi,
} from './pictures';

export interface Level {
  /** Position in the tour, starting at 1. */
  number: number;
  country: Country;
  picture: Picture;
  /** Chooses the tangle. Found with: node game/scripts/find-seeds.mjs */
  seed: number;
  /** Ropes are thicker in the first levels, where there are only a few. */
  thickness: number;
  /** A finger shows what to do. */
  tutorial: boolean;
  /** Every tenth stamp is a challenge with a denser tangle and a separate bonus. */
  challenge?: boolean;
  /** Place in the rhythm of the tour: hard levels are announced and pay more. */
  mood?: Mood;
  /** Cuts the picture into more ropes, see `tangle`. */
  density?: number;
  /** Number of ropes in ice and number of locks with a key. */
  ice: number;
  locks: number;
}

type Extras = Partial<Pick<Level, 'thickness' | 'tutorial' | 'ice' | 'locks'>>;

const level = (country: Country['id'], picture: Picture, seed: number, extras: Extras = {}): Omit<Level, 'number'> =>
  ({ country: COUNTRIES[country], picture, seed, thickness: 1, tutorial: false, ice: 0, locks: 0, ...extras });

/** Difficulty comes in waves: a hard level is followed by an easy one in a new country. */
export const LEVELS: readonly Level[] = [
  level('welcome', paperPlane, 6, { thickness: 1.55, tutorial: true }),
  level('welcome', suitcase, 38, { thickness: 1.3, tutorial: true }),
  level('welcome', globe, 44, { thickness: 1.15 }),
  level('france', croissant, 1),
  level('france', balloon, 2),
  level('france', bicycle, 49),
  level('france', eiffelTower, 127),
  // Something new comes with an easy level: the first lock.
  level('egypt', pyramids, 39, { locks: 1, tutorial: true }),
  level('egypt', felucca, 1, { locks: 1 }),
  level('egypt', cat, 36, { locks: 1 }),
  level('egypt', camel, 82, { locks: 2 }),
  // The first ropes in ice.
  level('japan', sushi, 5, { ice: 3, tutorial: true }),
  level('japan', fan, 114, { ice: 4 }),
  level('japan', fuji, 14, { ice: 4, locks: 1 }),
  level('japan', koi, 60, { ice: 4, locks: 2 }),
  ...WORLD,
].map((entry, i) => {
  return { ...entry, number: i + 1, challenge: (i + 1) % 10 === 0, mood: planOf(i + 1).mood };
});

export const levelsOf = (country: Country['id']): Level[] => LEVELS.filter((entry) => entry.country.id === country);
