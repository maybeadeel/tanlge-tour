import { describe, expect, it } from 'vitest';
import {
  challenges, checkIn, claimReward, giftIsReady, MILES_PER_GIFT, milestones, milesFor, openGift, recordWin,
  rewardsReady, SKINS, towardsGift,
} from '../src/rewards';
import { readSave } from '../src/save';

describe('gifts', () => {
  it('gives more miles for more stars', () => {
    expect(milesFor(3)).toBeGreaterThan(milesFor(2));
    expect(milesFor(2)).toBeGreaterThan(milesFor(1));
    expect(milesFor(1)).toBeGreaterThan(0);
  });

  it('brings the first gift with the third perfect level', () => {
    const save = readSave(null);
    save.miles += milesFor(3) * 2;
    expect(giftIsReady(save)).toBe(false);
    save.miles += milesFor(3);
    expect(giftIsReady(save)).toBe(true);
  });

  it('keeps the miles that are left over', () => {
    const save = { ...readSave(null), miles: 105 };
    openGift(save);
    expect(towardsGift(save)).toBe(5);
    expect(giftIsReady(save)).toBe(false);
  });

  it('keeps the original chest order and awards new styles once before returning to hints', () => {
    const save = readSave(null);
    const count = 122;
    save.miles = count * MILES_PER_GIFT;
    const gifts = Array.from({ length: count }, () => openGift(save));
    expect(gifts.slice(0, 5).map((g) => g.kind === 'skin' ? g.skin : null)).toEqual([1, null, 2, null, 3]);
    const chestStyles = SKINS.flatMap((s, i) => s.source === 'chest' ? [i] : []);
    expect(save.skins).toEqual([0, ...chestStyles]);
    expect(save.hints).toBe(3 + (count - chestStyles.length) * 3);
    expect(gifts.slice(120).every((gift) => gift.kind === 'hints')).toBe(true);
    expect(() => openGift(save)).toThrow();
  });

  it('puts new ropes on at once and marks them as new', () => {
    const save = { ...readSave(null), miles: MILES_PER_GIFT };
    expect(openGift(save)).toEqual({ kind: 'skin', skin: 1 });
    expect(save).toMatchObject({ skin: 1, newSkin: true, giftsOpened: 1 });
  });
});

describe('daily check-in', () => {
  it('allows one claim on a local calendar day, survives reload and resets on a gap', () => {
    const save = readSave(null);
    expect(rewardsReady(save, '2026-12-31')).toBe(true);
    expect(claimReward(save, '2026-12-31', 'login')).toEqual({ kind: 'hints', count: 1 });
    expect(rewardsReady(save, '2026-12-31')).toBe(false);
    const loaded = readSave(JSON.stringify(save));
    expect(claimReward(loaded, '2026-12-31', 'login')).toBeNull();
    expect(claimReward(loaded, '2026-12-30', 'login')).toBeNull();
    claimReward(loaded, '2027-01-01', 'login');
    expect(loaded.loginStreak).toBe(2);
    claimReward(loaded, '2027-01-03', 'login');
    expect(loaded).toMatchObject({ loginStreak: 1, bestStreak: 2 });
  });

  it('grants an exclusive rope on day seven and a repeat prize on day fourteen', () => {
    const save = readSave(null);
    const gifts = Array.from({ length: 14 }, (_, i) => claimReward(save, '2026-10-' + String(i + 1).padStart(2, '0'), 'login'));
    expect(gifts[6]?.kind).toBe('skin');
    expect(gifts[13]).toEqual({ kind: 'hints', count: 5 });
    expect(save.skins).toHaveLength(2);
    expect(checkIn(save, '2026-10-15')).toMatchObject({ streak: 15, index: 0, ready: true });
  });
});

describe('challenges and milestones', () => {
  const day = '2026-12-27'; // Sunday
  it('ignores replays, awards each challenge once, and rolls over on Monday', () => {
    const save = readSave(null);
    recordWin(save, day, 3, false, true);
    expect(save.weekWins).toBe(0);
    recordWin(save, '2026-12-26', 3, true, true);
    for (let i = 0; i < 4; i++) recordWin(save, day, i < 2 ? 3 : 2, true, i === 0);
    expect(save).toMatchObject({ weekOf: '2026-12-21', weekWins: 5, weekPerfect: 3, weekDaily: 2 });
    for (const { id } of challenges(save, day)) {
      expect(claimReward(save, day, id)).toBeTruthy();
      expect(claimReward(save, day, id)).toBeNull();
    }
    expect(save.skins.length).toBe(2);
    const tomorrow = '2026-12-28';
    expect(challenges(save, tomorrow).every((g) => !g.taken && g.count === 0)).toBe(true);
    expect(claimReward(save, tomorrow, 'all')).toBeNull();
    recordWin(save, tomorrow, 1, true, false);
    expect(save).toMatchObject({ weekOf: tomorrow, weekWins: 1, weekPerfect: 0, weekDaily: 0, weekClaims: [] });
  });

  it('gives older passports credit for stars, daily completions and already opened chests', () => {
    const save = readSave(JSON.stringify({
      stars: { balloon: 3, cat: 3, camel: 3 }, dailyCount: 3, giftsOpened: 8, miles: 850, skins: [0, 1, 2, 3],
    }));
    expect(claimReward(save, day, 'chest')).toBeNull();
    expect(claimReward(save, day, 'first-perfect')).toEqual({ kind: 'hints', count: 2 });
    expect(claimReward(save, day, 'first-perfect')).toBeNull();
    const available = milestones(save).filter((g) => g.count >= g.target && !g.taken);
    expect(available).toHaveLength(3);
    for (const { id } of available) {
      expect(claimReward(save, day, id)?.kind).toBe('skin');
      expect(claimReward(save, day, id)).toBeNull();
    }
    expect(save.skins).toHaveLength(7);
    expect(save.miles).toBe(850);
  });

  it('has 30+ unique ropes with distinct names and eight patterns', () => {
    expect(SKINS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(SKINS.map((s) => s.name)).size).toBe(SKINS.length);
    expect(new Set(SKINS.map((s) => s.pattern)).size).toBe(8);
  });

  it('lets a player complete the collection using each reward track', () => {
    const save = readSave(null);
    for (let i = 0; i < 500; i++) {
      save.stars['stamp-' + i] = 3;
      save.miles += milesFor(3);
      if (giftIsReady(save)) openGift(save);
    }
    for (let i = 1; i <= 30; i++) {
      const date = '2026-12-' + String(i).padStart(2, '0');
      claimReward(save, date, 'login');
      save.dailyCount++;
      recordWin(save, date, 3, true, true);
      for (const row of challenges(save, date)) claimReward(save, date, row.id);
    }
    for (const row of milestones(save)) claimReward(save, '2026-12-30', row.id);
    expect(save.skins.sort((a, b) => a - b)).toEqual(SKINS.map((_, i) => i));
  });
});
