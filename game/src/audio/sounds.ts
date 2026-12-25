import { Howl, Howler } from 'howler';
import type { Melody } from './melodies';
import { Music } from './music';

const VOLUMES = {
  box: 0.36, harp: 0.85, oud: 0.75, koto: 1,
  pop: 0.42, tick: 0.22, button: 0.4, blocked: 0.6, crack: 0.55, unlock: 0.6, whoosh: 0.35,
  flood: 0.5, popup: 0.65, slam: 0.85, star: 0.5, gift: 0.6, lose: 0.55, cheer: 0.45, opening: 0.7,
  fall: 0.4, fuse: 0.4, boom: 1, thunder: 0.75, zap: 0.5, hum: 0.5, clack: 0.55,
} as const;
export type SoundName = keyof typeof VOLUMES;
/** The tone in the recording of the music box. 60 is the middle C. */
const BOX_TONE = 76;

/** Imported by the build tool, so the phone app can pack them into its single file. */
const FILES = import.meta.glob<string>('./files/*.wav', { eager: true, query: '?url', import: 'default' });

export class Sounds {
  readonly music: Music;
  private readonly howls = new Map<SoundName, Howl>();
  private melody: Melody | null = null;
  /** Browsers stay silent until the first touch, the phone app may play at once. */
  private isAllowed = false;
  private isAsleep = false;
  private isMuted = false;

  constructor() {
    for (const [name, volume] of Object.entries(VOLUMES) as [SoundName, number][]) {
      this.howls.set(name, new Howl({ src: [FILES[`./files/${name}.wav`]], volume, pool: 4 }));
    }
    this.music = new Music();
    this.wake();
    document.addEventListener('visibilitychange', () => this.sleep(document.hidden));
    // After a phone call it can stay quiet until a finger comes down.
    document.addEventListener('pointerdown', () => this.music.isSilent || this.wake(), { capture: true, passive: true });
  }

  /** Turns off everything but the music, which has its own volume. */
  set muted(value: boolean) {
    this.isMuted = value;
    Howler.mute(value);
  }

  get muted(): boolean {
    return this.isMuted;
  }

  /** Seconds until something that starts now reaches the ear. */
  get delay(): number {
    const { outputLatency, baseLatency } = (Howler.ctx ?? {}) as Partial<AudioContext>;
    return Math.min(0.2, outputLatency || baseLatency || 0);
  }

  /** Nobody wants to hear a game that is in the background. The music goes on where it was. */
  sleep(isAsleep: boolean): void {
    this.isAsleep = isAsleep;
    if (isAsleep) Howler.ctx?.suspend().catch(() => {});
    else if (!this.music.isSilent) this.wake();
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

  /** One tone of the music box. 60 is the middle C. */
  chime(tone: number): void {
    this.play('box', 2 ** ((tone - BOX_TONE) / 12));
  }

  /** `rate` above 1 plays higher and faster. */
  play(name: SoundName, rate = 1): void {
    if (this.isAsleep) return;
    this.isAllowed ||= !Howler.ctx || Howler.ctx.state === 'running';
    // Skip instead of playing a pile of old sounds at the first touch.
    if (!this.isAllowed) return;
    this.wake();
    const howl = this.howls.get(name)!;
    howl.rate(rate, howl.play());
  }

  /** Waits until a sound can start without delay, but never for long. */
  async ready(name: SoundName): Promise<void> {
    const howl = this.howls.get(name)!;
    if (howl.state() === 'loaded') return;
    await new Promise<void>((resolve) => {
      howl.once('load', () => resolve());
      setTimeout(resolve, 500);
    });
  }

  /** Lets a long sound fade away. */
  hush(name: SoundName): void {
    const howl = this.howls.get(name)!;
    if (howl.playing()) howl.fade(howl.volume(), 0, 250);
  }

  /** Without music, the sound goes to sleep after half a minute of silence to save power. It must be woken up again. */
  private wake(): void {
    if (Howler.ctx && Howler.ctx.state !== 'running') Howler.ctx.resume().catch(() => {});
  }
}
