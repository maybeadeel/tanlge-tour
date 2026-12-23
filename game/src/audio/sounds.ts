import { Howl, Howler } from 'howler';
import type { Melody } from './melodies';

const VOLUMES = {
  box: 0.36, harp: 0.85, oud: 0.75, koto: 1,
  pop: 0.42, tick: 0.22, button: 0.4, blocked: 0.6, crack: 0.55, unlock: 0.6, whoosh: 0.35,
  flood: 0.5, popup: 0.65, slam: 0.85, star: 0.5, gift: 0.6, lose: 0.55, cheer: 0.45,
} as const;
export type SoundName = keyof typeof VOLUMES;

/** Imported by the build tool, so the phone app can pack them into its single file. */
const FILES = import.meta.glob<string>('./files/*.wav', { eager: true, query: '?url', import: 'default' });

export class Sounds {
  private readonly howls = new Map<SoundName, Howl>();
  private melody: Melody | null = null;

  constructor() {
    for (const [name, volume] of Object.entries(VOLUMES) as [SoundName, number][]) {
      this.howls.set(name, new Howl({ src: [FILES[`./files/${name}.wav`]], volume, pool: 4 }));
    }
  }

  set muted(value: boolean) {
    Howler.mute(value);
  }

  /** The tune for the next ropes. */
  useMelody(melody: Melody): void {
    this.melody = melody;
  }

  /** Plays the tune's note with this number. The tune starts again after its end. */
  note(index: number): void {
    if (!this.melody) return;
    const { instrument, recorded, notes } = this.melody;
    this.play(instrument, 2 ** ((notes[index % notes.length] - recorded) / 12));
  }

  /** Harmonise the last note of each clean run with a quieter fifth and octave. */
  chord(index: number): void {
    if (!this.melody || (Howler.ctx && Howler.ctx.state !== 'running')) return;
    const { instrument, recorded, notes } = this.melody;
    const sample = this.howls.get(instrument)!;
    for (const interval of [7, 12]) {
      const id = sample.play();
      sample.volume(VOLUMES[instrument] * 0.35, id);
      sample.rate(2 ** ((notes[index % notes.length] + interval - recorded) / 12), id);
    }
  }

  /** `rate` above 1 plays higher and faster. */
  play(name: SoundName, rate = 1): void {
    // Browsers stay silent until the first touch. Skip instead of playing a pile of old sounds then.
    if (Howler.ctx && Howler.ctx.state !== 'running') return;
    const howl = this.howls.get(name)!;
    howl.rate(rate, howl.play());
  }
}
