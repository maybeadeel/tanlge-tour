/**
 * The score of the opening. The pictures move to it and `make-sounds.mjs` plays it on top of the music, so all
 * three keep the same time. Times are seconds since the first picture. No imports here: the sound script reads
 * this file without a build.
 */

/** Now the song starts. It takes a breath of 0.4615 seconds before its first beat. */
const MUSIC = 0.29;
/** An eighth note at the pace of the song, 160 beats a minute. */
const EIGHTH = 0.1875;
const eighth = (number: number): number => MUSIC + 0.4615 + number * EIGHTH;

export const OPENING = {
  /** The waiting plane leaves the screen on the right. */
  takeOff: 0.27,
  music: MUSIC,
  /** It touches down behind the last letter. */
  landing: eighth(13),
  /** The finished name shines. */
  shine: eighth(14),
  /** The third bar of the song begins, and with it the game. */
  end: eighth(16),
} as const;

/**
 * When each letter pops up, and its note (60 is the middle C). TANGLE takes the first bar and climbs up its
 * D major chord. TOUR comes with the second bar, which is in F sharp minor.
 */
export const LETTER_NOTES: readonly (readonly [at: number, note: number])[] = [
  [eighth(0), 74], [eighth(1), 76], [eighth(2), 78], [eighth(3), 81], [eighth(4), 83], [eighth(5), 86],
  [eighth(8), 81], [eighth(9), 85], [eighth(10), 88], [eighth(11), 90],
];
