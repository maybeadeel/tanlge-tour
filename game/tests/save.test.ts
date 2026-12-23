import { describe, expect, it } from 'vitest';
import { LEVELS } from '../src/levels';
import { dayOf, readSave } from '../src/save';

describe('saved progress', () => {
  it('starts fresh without a save', () => {
    expect(readSave(null)).toMatchObject({ next: 1, miles: 0, hints: 3, skins: [0], sound: true, calm: null });
  });

  it('gives back what was stored', () => {
    const save = { ...readSave(null), next: 7, stars: { globe: 2 }, miles: 230, hints: 0, skins: [0, 1], skin: 1, sound: false, calm: true };
    expect(readSave(JSON.stringify(save))).toEqual(save);
  });

  it.each(['', '{', 'null', '[]', '42', '"text"', '{"next":'])('survives damaged text: %s', (text) => {
    expect(readSave(text)).toEqual(readSave(null));
  });

  it('replaces only the damaged parts', () => {
    const save = readSave('{"next":"9","stars":null,"miles":50,"skins":{},"calm":"yes","sound":false,"unknown":1}');
    expect(save).toEqual({ ...readSave(null), miles: 50, sound: false });
  });

  it('fills in what an older version did not know', () => {
    expect(readSave('{"next":4}')).toEqual({ ...readSave(null), next: 4 });
  });

  it('keeps valid rewards while ignoring invalid IDs and malformed calendar dates', () => {
    const save = readSave(JSON.stringify({
      skin: 99, skins: [0, 1, 1, 99, '3', null, -5], weekClaims: ['all', null], loginDay: '2026-02-31',
      hints: -3, next: 0, miles: 350, loginStreak: 5, dates: { cat: '2026-12-22', foo: 'bad' }, stars: { cat: 2, foo: '3' },
    }));
    expect(save).toMatchObject({
      skin: 0, skins: [0, 1], weekClaims: ['all'], loginDay: '', hints: 3, next: 1, miles: 350, bestStreak: 5,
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

  it('writes days so that they sort and compare', () => {
    expect(dayOf(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(dayOf(new Date(2026, 11, 23, 0, 0))).toBe('2026-12-23');
  });
});
