import type { Save } from './save';

export const MILES_PER_GIFT = 100;
const HINTS_IN_GIFT = 3;

export type Gift = { kind: 'skin'; skin: number } | { kind: 'hints'; count: number };
type Source = 'starter' | 'chest' | 'stamps' | 'perfect' | 'daily' | 'login' | 'weekly';
interface Skin {
  name: string;
  pattern: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  tint: number;
  rarity: 'Classic' | 'Rare' | 'Epic' | 'Legendary';
  source: Source;
  goal: number;
}

const skin = (name: string, pattern: Skin['pattern'], tint: number, rarity: Skin['rarity'], source: Source, goal: number): Skin =>
  ({ name, pattern, tint, rarity, source, goal });

/** Persistent IDs. Append entries to keep old wardrobes and equipped ropes intact. */
export const SKINS: readonly Skin[] = [
  skin('Candy',        0, 0xf0343f, 'Classic', 'starter', 0),
  skin('Candy cane',   1, 0xff5fa8, 'Classic', 'chest', 1),
  skin('Sailor rope',  2, 0xff8418, 'Classic', 'chest', 3),
  skin('Beads',        3, 0x2aa8f2, 'Classic', 'chest', 5),
  skin('Mint stitch',  4, 0x12c693, 'Classic', 'chest', 8),
  skin('Coral reef',   5, 0xff6656, 'Rare', 'chest', 12),
  skin('Blue lagoon',  6, 0x2482ed, 'Rare', 'chest', 18),
  skin('Firefly',      7, 0xf9ab0c, 'Rare', 'chest', 25),
  skin('Silk road',    0, 0xd464fc, 'Rare', 'chest', 33),
  skin('Citrus twist', 1, 0xffaf13, 'Rare', 'chest', 42),
  skin('Kelp braid',   2, 0x12ac81, 'Epic', 'chest', 52),
  skin('Rose quartz',  3, 0xff558c, 'Epic', 'chest', 65),
  skin('Sunset trail', 4, 0xff6c13, 'Epic', 'chest', 80),
  skin('Royal ruby',   5, 0xc62a81, 'Legendary', 'chest', 100),
  skin('Atlantis',     6, 0x00cdd1, 'Legendary', 'chest', 120),
  skin('Jet stream',   4, 0x388cf2, 'Classic', 'stamps', 5),
  skin('Baguette',     2, 0xe5a457, 'Rare', 'stamps', 15),
  skin('Wild orchid',  1, 0xb94be5, 'Rare', 'stamps', 35),
  skin('Sea glass',    3, 0x29c1ac, 'Rare', 'stamps', 75),
  skin('Topaz',        5, 0xffc734, 'Epic', 'stamps', 150),
  skin('Northern sky', 7, 0x514de5, 'Epic', 'stamps', 300),
  skin('Globetrotter', 6, 0xf39a17, 'Legendary', 'stamps', 500),
  skin('Confetti',     7, 0xf04394, 'Rare', 'perfect', 3),
  skin('Pine braid',   2, 0x368259, 'Rare', 'perfect', 10),
  skin('Black pearl',  3, 0x484678, 'Epic', 'perfect', 25),
  skin('Blue ice',     5, 0x2fa4ee, 'Epic', 'perfect', 60),
  skin('Solar flare',  7, 0xff552e, 'Legendary', 'perfect', 150),
  skin('Aurora',       1, 0x26c6cd, 'Rare', 'daily', 3),
  skin('Daybreak',     4, 0xfd679a, 'Epic', 'daily', 10),
  skin('Moonstone',    0, 0x4783e3, 'Legendary', 'daily', 30),
  skin('Lucky seven',  6, 0x9f57ed, 'Epic', 'login', 7),
  skin('Stardust',     7, 0x17ba95, 'Legendary', 'weekly', 3),
];

const hints = (count: number): Gift => ({ kind: 'hints', count });
const rope = (id: number): Gift => ({ kind: 'skin', skin: id });

function award(save: Save, gift: Gift): Gift {
  if (gift.kind === 'hints') save.hints += gift.count;
  else {
    save.skins.push(gift.skin);
    save.skin = gift.skin;
    save.newSkin = true;
  }
  return gift;
}

/** 35 miles for a perfect win, so the third perfect level earns the first chest. */
export const milesFor = (stars: number): number => 20 + stars * 5;
export const towardsGift = (save: Save): number => Math.max(0, save.miles - save.giftsOpened * MILES_PER_GIFT);
export const giftIsReady = (save: Save): boolean => towardsGift(save) >= MILES_PER_GIFT;

export function nextGift(save: Save): Gift {
  const id = SKINS.findIndex((s, i) => s.source === 'chest' && s.goal === save.giftsOpened + 1 && !save.skins.includes(i));
  return id >= 0 ? rope(id) : hints(HINTS_IN_GIFT);
}

export function openGift(save: Save): Gift {
  if (!giftIsReady(save)) throw new Error('Chest needs 100 miles');
  const gift = nextGift(save);
  save.giftsOpened++;
  return award(save, gift);
}

/** Dates already name a local calendar day. Subtract at UTC midnight to ignore DST. */
const dayNumber = (day: string) => Date.parse(day + 'T00:00:00Z') / 86400000;
const monday = (day: string) => {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return date.toISOString().slice(0, 10);
};

/** Credit each fresh puzzle once. Passport replays can still improve stamp records. */
export function recordWin(save: Save, day: string, stars: number, fresh: boolean, daily: boolean): void {
  if (!fresh) return;
  const week = monday(day);
  if (save.weekOf > week) return;
  if (save.weekOf !== week) {
    save.weekOf = week;
    save.weekClaims = [];
    save.weekWins = save.weekPerfect = save.weekDaily = 0;
  }
  save.weekWins++;
  if (stars === 3) save.weekPerfect++;
  if (daily) save.weekDaily++;
}

const exclusive = (save: Save, source: 'login' | 'weekly'): Gift => {
  const id = SKINS.findIndex((s, i) => s.source === source && !save.skins.includes(i));
  return id >= 0 ? rope(id) : hints(5);
};

export function checkIn(save: Save, day: string) {
  const distance = dayNumber(day) - dayNumber(save.loginDay);
  const ready = save.loginDay < day;
  const streak = ready ? (distance === 1 ? save.loginStreak + 1 : 1) : save.loginStreak;
  const index = Math.max(0, streak - 1) % 7;
  const prizes = [1, 1, 2, 1, 2, 3].map(hints);
  prizes.push(exclusive(save, 'login'));
  return { ready, index, prizes, streak };
}

export interface Goal {
  id: string;
  title: string;
  count: number;
  target: number;
  gift: Gift;
  taken: boolean;
}

export const canCollect = (goal: Goal): boolean => !goal.taken && goal.count >= goal.target;

export function challenges(save: Save, day: string): Goal[] {
  const active = monday(day) === save.weekOf;
  const goal = (id: string, title: string, count: number, target: number, gift: Gift): Goal =>
    ({ id, title, count: active ? count : 0, target, gift, taken: active && save.weekClaims.includes(id) });
  const rows = [
    goal('wins', 'Solve 5 new puzzles', save.weekWins, 5, hints(2)),
    goal('perfect', 'Get 3 perfect wins', save.weekPerfect, 3, hints(2)),
    goal('daily', 'Finish 2 daily puzzles', save.weekDaily, 2, hints(3)),
  ];
  const completed = rows.filter((row) => row.count >= row.target).length;
  return [...rows, goal('all', 'Finish all 3 challenges', completed, 3, exclusive(save, 'weekly'))];
}

export function unlockText({ source, goal }: Skin): string {
  switch (source) {
    case 'starter': return 'Your first rope';
    case 'chest': return `Earn ${goal * MILES_PER_GIFT} miles`;
    case 'stamps': return `Collect ${goal} stamps`;
    case 'perfect': return `Get ${goal} perfect stamps`;
    case 'daily': return `Finish ${goal} daily puzzles`;
    case 'login': return 'Check in 7 days in a row';
    case 'weekly': return 'Finish all 3 challenges in a week';
  }
}

/** Derive totals from the passport. Old saves and improved replay scores count, too. */
export function milestones(save: Save): Goal[] {
  const stars = Object.values(save.stars);
  const counts = { perfect: stars.filter((n) => n === 3).length, stamps: stars.length, daily: save.dailyCount, chest: save.giftsOpened };
  const rows: Goal[] = [{
    id: 'first-perfect', title: 'Get your first perfect stamp', count: counts.perfect, target: 1, gift: hints(2),
    taken: save.awards.includes('first-perfect'),
  }];
  SKINS.forEach((s, i) => {
    if (s.source === 'starter' || s.source === 'login' || s.source === 'weekly') return;
    // Already-opened chests in older saves can predate these new rewards.
    if (s.source === 'chest' && (s.goal > save.giftsOpened || save.skins.includes(i))) return;
    rows.push({
      id: 'rope-' + i, title: unlockText(s), count: counts[s.source], target: s.goal,
      gift: rope(i), taken: save.skins.includes(i),
    });
  });
  return rows.sort((a, b) => Number(a.taken) - Number(b.taken) || Math.max(0, a.target - a.count) - Math.max(0, b.target - b.count));
}

export function rewardsReady(save: Save, day: string): boolean {
  return save.loginDay < day || giftIsReady(save) || challenges(save, day).some(canCollect) || milestones(save).some(canCollect);
}

/** Always recompute eligibility here so stale screens and double taps cannot pay twice. */
export function claimReward(save: Save, day: string, id: string): Gift | null {
  if (id === 'chest') return giftIsReady(save) ? openGift(save) : null;
  if (id === 'login') {
    const { ready, index, streak, prizes } = checkIn(save, day);
    if (!ready) return null;
    save.loginDay = day;
    save.loginStreak = streak;
    save.bestStreak = Math.max(save.bestStreak, streak);
    return award(save, prizes[index]);
  }
  const challenge = challenges(save, day).find((row) => row.id === id);
  const goal = challenge ?? milestones(save).find((row) => row.id === id);
  if (!goal || !canCollect(goal)) return null;
  if (challenge) save.weekClaims.push(id);
  else if (goal.gift.kind !== 'skin') save.awards.push(id);
  return award(save, goal.gift);
}
