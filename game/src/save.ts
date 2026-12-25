import { POWER_LIST, POWERS_AT_START, type Power } from './core/powers';
import { LEVELS } from './levels';
import { MILES_PER_GIFT, SKINS } from './rewards';

/** Everything the game remembers between visits. */
export interface Save {
  /** Number of the level that Play opens. One more than the last level when the tour is done. */
  next: number;
  /** Best result by picture id, 1 to 3 stars. */
  stars: Record<string, number>;
  /** Day on which a stamp was earned, for example 2026-12-23. */
  dates: Record<string, string>;
  miles: number;
  giftsOpened: number;
  hints: number;
  /** How many bombs and other helpers the player has. */
  powers: Record<Power, number>;
  skins: number[];
  skin: number;
  /** The player has won ropes and not looked at them yet. */
  newSkin: boolean;
  /** Day of the last finished daily puzzle. */
  dailyDone: string;
  dailyCount: number;
  /** Local calendar dates. A check-in is independent of finishing the daily puzzle. */
  loginDay: string;
  loginStreak: number;
  bestStreak: number;
  /** New puzzles won one after the other. Running out of hearts ends it. */
  winStreak: number;
  bestWinStreak: number;
  weekOf: string;
  weekWins: number;
  weekPerfect: number;
  weekDaily: number;
  weekClaims: string[];
  /** Permanent milestone IDs, independent of their order in the reward list. */
  awards: string[];
  /** New things that were already explained, see levels/news.ts. */
  seen: string[];
  sound: boolean;
  /** How loud the player wants the music, in percent. 0 is off, `null` is untouched, see `volumeOf`. */
  volume: number | null;
  buzz: boolean;
}

const KEY = 'tangle-tour.save';
/** The music stays in the background until the player wants more or less of it. */
const QUIET = 10;

export const volumeOf = ({ volume }: Save): number => volume ?? QUIET;

const fresh = (): Save => ({
  next: 1, stars: {}, dates: {}, miles: 0, giftsOpened: 0, hints: 3, powers: stock({}), skins: [0], skin: 0, newSkin: false,
  loginDay: '', loginStreak: 0, bestStreak: 0, winStreak: 0, bestWinStreak: 0, weekOf: '', weekWins: 0, weekPerfect: 0, weekDaily: 0,
  weekClaims: [], awards: [], seen: [],
  dailyDone: '', dailyCount: 0, sound: true, volume: null, buzz: true,
});

/** Keeps every number that makes sense. Players from before the helpers begin with as many as new ones. */
function stock(stored: Partial<Record<string, unknown>>): Record<Power, number> {
  const count = (value: unknown) => (Number.isSafeInteger(value) && (value as number) >= 0 ? (value as number) : POWERS_AT_START);
  return Object.fromEntries(POWER_LIST.map((power) => [power, count(stored[power])])) as Record<Power, number>;
}

/** Reads stored text. Anything missing or damaged is replaced by the start value. */
export function readSave(text: string | null): Save {
  const save = fresh();
  if (!text) return save;
  try {
    const stored = JSON.parse(text) as Partial<Record<keyof Save, unknown>> | null;
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return save;
    for (const key of Object.keys(save) as (keyof Save)[]) {
      const value = stored[key];
      const start = save[key];
      const fits = key === 'volume' || typeof start === 'number' ? typeof value === 'number' && Number.isSafeInteger(value) && value >= (key === 'next' ? 1 : 0)
        : typeof start === 'string' ? isDay(value)
        : typeof value === typeof start && value !== null && Array.isArray(value) === Array.isArray(start);
      if (fits) (save as unknown as Record<string, unknown>)[key] = value;
    }
    save.powers = stock(save.powers);
    if (save.volume !== null) save.volume = Math.min(100, save.volume);
    save.stars = Object.fromEntries(Object.entries(save.stars).filter(([, n]) => [1, 2, 3].includes(n)));
    save.dates = Object.fromEntries(Object.entries(save.dates).filter(([, date]) => isDay(date)));
    // If the level pointer is damaged, use the uninterrupted part of the passport.
    if (save.next !== stored.next || save.next > LEVELS.length + 1) {
      save.next = 1;
      while (save.next <= LEVELS.length && save.stars[LEVELS[save.next - 1].picture.id]) save.next++;
    }
    save.giftsOpened = Math.min(save.giftsOpened, Math.floor(save.miles / MILES_PER_GIFT));
    save.skins = [...new Set([0, ...save.skins.filter((id) => Number.isInteger(id) && id >= 0 && id < SKINS.length)])];
    if (!save.skins.includes(save.skin)) save.skin = 0;
    save.weekClaims = save.weekClaims.filter((id) => typeof id === 'string');
    save.awards = save.awards.filter((id) => typeof id === 'string');
    save.seen = save.seen.filter((id) => typeof id === 'string');
    save.bestStreak = Math.max(save.bestStreak, save.loginStreak);
  } catch {
    return fresh();
  }
  return save;
}

function isDay(value: unknown): boolean {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * The passport holds exactly the levels before `next`. A new version may bring other drawings: whoever finished
 * such a level gets its new stamp. The old one goes, or it would count twice, also towards the milestones.
 */
export function healPassport(save: Save): Save {
  const done = LEVELS.slice(0, save.next - 1).map(({ picture }) => picture.id);
  const day = save.loginDay || dayOf(new Date());
  save.stars = Object.fromEntries(done.map((id) => [id, save.stars[id] ?? 3]));
  save.dates = Object.fromEntries(done.map((id) => [id, save.dates[id] ?? day]));
  return save;
}

export function loadSave(): Save {
  try {
    return healPassport(readSave(localStorage.getItem(KEY)));
  } catch {
    return fresh();
  }
}

export function storeSave(save: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Private browsing can refuse storage. Progress then lasts until the page closes.
  }
}

/** The player's own calendar day. */
export function dayOf(date: Date): string {
  const two = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
