import { Howler } from 'howler';

/** The same two numbers as in make-music.ps1: seconds in one piece, and by how much its file is longer at both ends. */
const PIECE = 12;
const LAP = 0.1;
/** Seconds in which one piece takes over from the other. */
const BLEND = 0.03;
/** A piece is unpacked this long before its turn. A slow phone needs about half a second for it. */
const AHEAD = 5;

const FILES = Object.entries(import.meta.glob<string>('./files/music-*.m4a', { eager: true, query: '?url', import: 'default' }))
  .sort(([a], [b]) => (a < b ? -1 : 1))
  .map(([, url]) => url);

/**
 * The song behind the game. Its pieces are unpacked one after the other, because the whole song at once would
 * need 70 MB of memory. It runs on the same clock as all other sounds, so pictures can move to its beat.
 */
export class Music {
  private readonly ctx: AudioContext | null = Howler.ctx ?? null;
  private readonly voice: GainNode | null = null;
  /** What the player has chosen, from 0 to 1. */
  private volume = 0;
  private piece = 0;
  private sources: AudioBufferSourceNode[] = [];
  /** Grows with every start and stop, so work from before can tell that nobody waits for it any more. */
  private version = 0;
  private isOn = false;
  private first: Promise<AudioBuffer> | null = null;

  constructor() {
    if (!this.ctx) return;
    // Past the switch for the other sounds, which only turns those off.
    this.voice = this.ctx.createGain();
    this.voice.connect(this.ctx.destination);
  }

  get isSilent(): boolean {
    return this.volume === 0 || !this.voice;
  }

  /** 0 is off and 100 is as loud as the recording. */
  setVolume(percent: number): void {
    this.volume = percent / 100;
    // Sounds go to sleep when it is quiet for a while. Not with music.
    Howler.autoSuspend = this.isSilent;
    if (!this.isOn) return;
    this.settle(0.15);
    if (this.isSilent) this.rest();
    else if (this.sources.length === 0) this.run(this.voiceNow + 0.05);
  }

  /** Unpacks the first piece, so that `begin` can start on the spot. Never takes long. */
  async ready(patience = 900): Promise<void> {
    if (this.isSilent) return;
    this.first = this.unpack(0);
    await Promise.race([this.first, new Promise((resolve) => setTimeout(resolve, patience))]).catch(() => undefined);
  }

  /** Plays from the first note. The opening wants it louder than the player does later, see `settle`. */
  begin(level = this.volume): void {
    this.isOn = true;
    this.piece = 0;
    if (this.isSilent) return;
    // A browser keeps still until the first touch. Nobody hears the opening then.
    this.voice!.gain.value = this.ctx!.state === 'running' ? Math.max(level, this.volume) : this.volume;
    this.run(this.voiceNow);
  }

  /** Slides to what the player has chosen. */
  settle(seconds: number): void {
    if (!this.voice) return;
    const { gain } = this.voice;
    gain.cancelScheduledValues(this.voiceNow);
    gain.setValueAtTime(gain.value, this.voiceNow);
    gain.linearRampToValueAtTime(this.volume, this.voiceNow + seconds);
  }

  private get voiceNow(): number {
    return this.ctx!.currentTime;
  }

  /** Turned off. The song goes on with its next piece when it comes back. */
  private rest(): void {
    this.version++;
    for (const source of this.sources) source.stop(this.voiceNow + 0.2);
    this.sources = [];
  }

  /** Lets the pieces follow each other, the first one at `start`. */
  private async run(start: number): Promise<void> {
    const version = ++this.version;
    const ctx = this.ctx!;
    let at = start;
    try {
      for (;;) {
        const buffer = await (this.piece === 0 && this.first ? this.first : this.unpack(this.piece));
        this.first = null;
        if (version !== this.version) return;
        // Too late after all? Then it comes after a short break.
        at = Math.max(at, this.voiceNow + (this.piece === 0 ? 0 : BLEND));
        const source = place(ctx, this.voice!, buffer, this.piece, at);
        this.sources = [...this.sources.slice(-1), source];
        at += lengthOf(buffer, this.piece);
        this.piece = (this.piece + 1) % FILES.length;
        while (this.voiceNow < at - AHEAD) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          if (version !== this.version) return;
        }
      }
    } catch (error) {
      // The game is fine without music.
      console.warn('No music', error);
    }
  }

  private async unpack(piece: number): Promise<AudioBuffer> {
    return this.ctx!.decodeAudioData(await bytesOf(FILES[piece]));
  }
}

/** Seconds until the next piece begins. The last one is shorter. */
const lengthOf = (buffer: AudioBuffer, piece: number): number =>
  piece === FILES.length - 1 ? buffer.duration - LAP : PIECE;

/** Plays one piece of the song, which begins at `at`. Both neighbours sound at once for a blink, so nobody hears the seam. */
function place(ctx: BaseAudioContext, voice: AudioNode, buffer: AudioBuffer, piece: number, at: number): AudioBufferSourceNode {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const blend = ctx.createGain();
  source.connect(blend).connect(voice);
  const half = BLEND / 2;
  if (piece === 0) {
    source.start(at);
  } else {
    // Silent from the very first sample on, or there would be a click.
    blend.gain.value = 0;
    blend.gain.setValueAtTime(0, at - half);
    blend.gain.linearRampToValueAtTime(1, at + half);
    source.start(at - half, LAP - half);
  }
  if (piece < FILES.length - 1) {
    const end = at + PIECE;
    blend.gain.setValueAtTime(1, end - half);
    blend.gain.linearRampToValueAtTime(0, end + half);
    source.stop(end + half);
  }
  return source;
}

/** In the phone app the files are part of the page, written as text. */
async function bytesOf(url: string): Promise<ArrayBuffer> {
  if (!url.startsWith('data:')) return (await fetch(url)).arrayBuffer();
  const text = atob(url.slice(url.indexOf(',') + 1));
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
  return bytes.buffer;
}
