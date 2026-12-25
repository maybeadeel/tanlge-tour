import { describe, expect, it } from 'vitest';
import file from '../src/audio/files/opening.wav?inline';
import { LETTER_NOTES, OPENING } from '../src/audio/openingScore';

const wav = Uint8Array.from(atob(file.split(',')[1]), (letter) => letter.charCodeAt(0));
/** Bytes 28 to 31 of a wave file say how many bytes make one second. */
const seconds = (wav.length - 44) / new DataView(wav.buffer).getUint32(28, true);

describe('the opening', () => {
  it('is over before anyone gets tired of it', () => {
    expect(OPENING.end).toBeGreaterThanOrEqual(3);
    expect(OPENING.end).toBeLessThanOrEqual(4);
  });

  it('gives every letter of the name its own moment, in the order in which people read', () => {
    expect(LETTER_NOTES).toHaveLength('TANGLETOUR'.length);
    const times = LETTER_NOTES.map(([at]) => at);
    expect(times).toEqual([...new Set(times)].sort((a, b) => a - b));
    expect(times[0]).toBeGreaterThan(OPENING.music);
    expect(times[times.length - 1]).toBeLessThan(OPENING.landing);
  });

  it('keeps time with the song', () => {
    // 160 beats a minute, and 0.4615 seconds of silence before the first one.
    for (const at of [...LETTER_NOTES.map(([time]) => time), OPENING.landing, OPENING.shine, OPENING.end]) {
      const beats = ((at - OPENING.music - 0.4615) * 160) / 60;
      expect(beats * 2).toBeCloseTo(Math.round(beats * 2), 6);
    }
  });

  it('has a sound that rings on after the pictures', () => {
    expect(seconds).toBeGreaterThan(OPENING.end - OPENING.music);
    expect(seconds).toBeLessThan(OPENING.end - OPENING.music + 2);
  });
});
