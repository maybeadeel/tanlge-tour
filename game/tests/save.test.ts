import { describe, expect, it } from 'vitest';
import { POWERS_AT_START } from '../src/core/powers';
import { LEVELS } from '../src/levels';
import { milestones } from '../src/rewards';
import { dayOf, healPassport, readSave, volumeOf } from '../src/save';

describe('saved progress', () => {
  it('starts fresh without a save', () => {
    expect(readSave(null)).toMatchObject({ next: 1, miles: 0, hints: 3, skins: [0], sound: true, buzz: true });
  });

  it('plays the music quietly until the player wants more or less', () => {
    expect(volumeOf(readSave(null))).toBe(10);
    expect(volumeOf(readSave('{"next":9}'))).toBe(10);
    const heard = [0, 5, 35, 100, 400, -3, 2.5, 'loud', null].map((volume) => volumeOf(readSave(JSON.stringify({ volume }))));
    expect(heard).toEqual([0, 5, 35, 100, 100, 10, 10, 10, 10]);
  });

  it('stores a volume only when the player has chosen one', () => {
    const save = readSave('{"next":9}');
    expect(JSON.parse(JSON.stringify(save)).volume, 'a later version may still change the start value').toBeNull();
    save.volume = 0;
    expect(volumeOf(readSave(JSON.stringify(save)))).toBe(0);
  });

  it('forgets the switch for animations of earlier versions', () => {
    for (const old of ['"calm":true', '"motion":false']) expect(readSave(`{"next":4,${old}}`)).toEqual({ ...readSave(null), next: 4 });
  });

  it('gives every player some of each helper and repairs damaged numbers', () => {
    const full = { bomb: POWERS_AT_START, bolt: POWERS_AT_START, magnet: POWERS_AT_START };
    expect(readSave(null).powers).toEqual(full);
    expect(readSave('{"next":80}').powers).toEqual(full);
    expect(readSave('{"powers":{"bomb":0,"bolt":7,"magnet":-2,"rocket":4}}').powers).toEqual({ ...full, bomb: 0, bolt: 7 });
    expect(readSave('{"powers":[1,2]}').powers).toEqual(full);
    const used = readSave(null);
    used.powers.bomb--;
    expect(readSave(null).powers, 'nobody shares a stock').toEqual(full);
  });

  it('gives back what was stored', () => {
    const save = { ...readSave(null), next: 7, stars: { globe: 2 }, miles: 230, hints: 0, skins: [0, 1], skin: 1, sound: false, buzz: false };
    expect(readSave(JSON.stringify(save))).toEqual(save);
  });

  it.each(['', '{', 'null', '[]', '42', '"text"', '{"next":'])('survives damaged text: %s', (text) => {
    expect(readSave(text)).toEqual(readSave(null));
  });

  it('replaces only the damaged parts', () => {
    const save = readSave('{"next":"9","stars":null,"miles":50,"skins":{},"buzz":"yes","sound":false,"unknown":1}');
    expect(save).toEqual({ ...readSave(null), miles: 50, sound: false });
  });

  it('fills in what an older version did not know', () => {
    expect(readSave('{"next":4}')).toEqual({ ...readSave(null), next: 4 });
  });

  it('keeps valid rewards while ignoring invalid IDs and malformed calendar dates', () => {
    const save = readSave(JSON.stringify({
      skin: 99, skins: [0, 1, 1, 99, '3', null, -5], weekClaims: ['all', null], seen: ['lock', 7, null], loginDay: '2026-02-31',
      hints: -3, next: 0, miles: 350, loginStreak: 5, dates: { cat: '2026-12-22', foo: 'bad' }, stars: { cat: 2, foo: '3' },
    }));
    expect(save).toMatchObject({
      skin: 0, skins: [0, 1], weekClaims: ['all'], seen: ['lock'], loginDay: '', hints: 3, next: 1, miles: 350, bestStreak: 5,
    });
    expect(save.stars).toEqual({ cat: 2 });
    expect(save.dates).toEqual({ cat: '2026-12-22' });
  });

  it.each([null, 0, 2.5, -8, 1000000])('recovers a damaged next level (%s) using the passport', (next) => {
    const save = readSave(JSON.stringify({
      next, stars: { 'paper-plane': 3, suitcase: 2 }, miles: 310, giftsOpened: 902, hints: 1.5,
    }));
    expect(save).toMatchObject({ next: 3, miles: 310, giftsOpened: 3, hints: 3 });
  });

  it('preserves the completed tour and an empty hint balance', () => {
    const next = LEVELS.length + 1;
    expect(readSave(JSON.stringify({ next, hints: 0 }))).toMatchObject({ next, hints: 0 });
  });

  it('gives finished levels the stamp of a new drawing and leaves the rest alone', () => {
    const save = healPassport({ ...readSave(null), next: 4, stars: { suitcase: 1 }, dates: { suitcase: '2026-12-23' } });
    expect(save.stars).toEqual({ 'paper-plane': 3, suitcase: 1, globe: 3 });
    expect(save.dates.suitcase).toBe('2026-12-23');
    expect(healPassport(readSave(null)).stars).toEqual({});
  });

  it('does not count the stamps of drawings that are gone or not reached yet', () => {
    const next = 56;
    const old = Object.fromEntries(LEVELS.slice(0, next - 1).map(({ picture }, i) => [i % 4 ? picture.id : `old-${i}`, 2]));
    const later = LEVELS[next + 5].picture.id;
    const save = healPassport({ ...readSave(null), next, stars: { ...old, [later]: 3 }, dates: { [later]: '2026-12-23' } });
    expect(Object.keys(save.stars)).toEqual(LEVELS.slice(0, next - 1).map(({ picture }) => picture.id));
    expect(Object.keys(save.dates)).toEqual(Object.keys(save.stars));
    expect(milestones(save).find(({ title }) => title.startsWith('Collect'))).toMatchObject({ count: next - 1 });
    // Healing again changes nothing, and a finished tour keeps every stamp.
    expect(healPassport(structuredClone(save))).toEqual(save);
    expect(Object.keys(healPassport({ ...readSave(null), next: LEVELS.length + 1 }).stars)).toHaveLength(LEVELS.length);
  });

  it('writes days so that they sort and compare', () => {
    expect(dayOf(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(dayOf(new Date(2026, 11, 23, 0, 0))).toBe('2026-12-23');
  });
});
