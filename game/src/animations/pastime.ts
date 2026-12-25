import gsap from 'gsap';
import type { Logo } from '../scene/logo';
import type { Stage } from '../scene/stage';
import { STAMP_HEIGHT, STAMP_MIDDLE_Y, STAMP_WIDTH } from '../scene/stampArt';
import type { Jet } from './jet';
import type { Stop } from './route';

/** Seconds until something happens, and by how much every rest is longer than the one before. */
const REST = 3.4;
const SLEEPIER = 1.4;
const LONGEST = 22;
/** Seconds that the jet needs for its loop. */
const LOOP = 2.9;

/**
 * What happens at home while nobody touches the screen: the name waves, a jet flies a loop around the stamp, the stamp
 * jumps. The rests in between grow, so a phone that was left alone sleeps most of the time.
 */
export class Pastime {
  private readonly stage: Stage;
  private readonly logo: Logo;
  private readonly jet: Jet;
  private next: gsap.core.Tween | null = null;
  private turn = 0;

  constructor(stage: Stage, logo: Logo, jet: Jet) {
    this.stage = stage;
    this.logo = logo;
    this.jet = jet;
  }

  /** `hop` lets the stamp jump. */
  begin(hop: () => void): void {
    this.next?.kill();
    this.turn = 0;
    const acts = [() => this.logo.wave(this.stage), () => this.loop(), hop];
    const wait = () => {
      this.next = gsap.delayedCall(Math.min(LONGEST, REST + this.turn * SLEEPIER), () => {
        acts[this.turn++ % acts.length]();
        wait();
      });
    };
    wait();
  }

  end(): void {
    this.next?.kill();
    this.next = null;
    this.jet.hurry();
  }

  /** The jet comes in from one side, flies a loop in front of the stamp and leaves on the other side. */
  private loop(): void {
    const { stage } = this;
    const { width } = stage.size;
    const middle = stage.toScreen(0, STAMP_MIDDLE_Y, 0);
    const half = { x: (STAMP_WIDTH / 2) * stage.unit, y: (STAMP_HEIGHT / 2) * stage.unit };
    const out = width / 2 + 80 * stage.air.scale;
    // Every other time it comes from the right.
    const side = this.turn % 2 === 0 ? 1 : -1;
    const at = (time: number, x: number, y: number): Stop => ({ at: time * LOOP, x: middle.x + side * x, y: middle.y + half.y * y });
    this.jet.fly([
      at(0, -out, 0.62), at(0.2, half.x * -0.42, 0.42), at(0.38, half.x * 0.62, -0.08), at(0.5, half.x * 0.3, -0.62),
      at(0.62, half.x * -0.42, -0.4), at(0.75, half.x * -0.12, 0.12), at(1, out, -0.16),
    ], (time) => {
      const close = Math.sin((time / LOOP) * Math.PI);
      return { size: 0.62 + 0.3 * close, height: 40 + 150 * close };
    }, stage.invalidate);
  }
}
