import gsap from 'gsap';
import type { Air } from '../scene/air';
import { Light } from '../scene/lights';
import type { Rgb } from '../scene/shading';
import { makeJet } from '../scene/toys';
import { poseAt, type Pose, type Stop } from './route';

const RAD = Math.PI / 180;
/** How far it looks ahead to see how sharp its curve is, in seconds. */
const GLANCE = 0.05;
/** Degrees by which it leans over for every degree it turns within two glances. */
const LEAN = 1.15;
const STEEPEST = 58;
/** Its length in pixels. */
export const JET_LENGTH = 91;
/** From its middle to its tail, and the way from one small cloud of its trail to the next, in pixels. */
const TAIL = 44;
const PUFF_STEP = 15;
const TRAIL: readonly Rgb[] = [[1, 1, 1], [0.93, 0.97, 1], [0.8, 0.89, 1]];

export interface Flight {
  /** 1 is as large as on its button. */
  size: number;
  /** How far it is above the table. The shadow tells. */
  height: number;
  /** Leaves small clouds behind. */
  puffs?: boolean;
}

/** A toy plane. It flies over the screen, leans into its curves and throws a shadow on whatever lies below. */
export class Jet {
  private readonly air: Air;
  private readonly toy = makeJet();
  private readonly shade = new Light('shadow', 0x0b1a4b, 5);
  private readonly last = { x: NaN, y: NaN };
  private flight: gsap.core.Tween | null = null;

  constructor(air: Air) {
    this.air = air;
    // First the lean, then the climb, then the turn: that is how planes fly.
    this.toy.group.rotation.order = 'ZYX';
    air.add(this.toy, this.shade);
  }

  /** Shows it on its way through all `stops`. Places are pixels of the screen, times are seconds. */
  show(stops: readonly Stop[], time: number, look: Flight): void {
    const bend = poseAt(stops, time + GLANCE).turn - poseAt(stops, time - GLANCE).turn;
    this.place(poseAt(stops, time), Math.max(-STEEPEST, Math.min(STEEPEST, (((bend + 540) % 360) - 180) * LEAN)), look);
  }

  /** Puts it somewhere. `lean` tells how far it tilts to its side, in degrees. */
  place({ x, y, turn }: Pose, lean: number, { size, height, puffs = true }: Flight): void {
    const { air, last } = this;
    const { group } = this.toy;
    group.visible = true;
    group.position.copy(air.at(x, y, height));
    group.rotation.set(lean * RAD, -0.16, -turn * RAD);
    group.scale.setScalar(size);
    this.shade.alpha = 0.42 / (1 + height * 0.004);
    this.shade.put(air.at(x + (10 + height * 0.16) * air.scale, y + (16 + height * 0.26) * air.scale), size * (46 + height * 0.05));

    const way = Math.hypot(x - last.x, y - last.y) / air.scale;
    if (puffs && way < PUFF_STEP * size) return;
    // A new flight begins somewhere else. There must be no clouds on the way to there.
    if (puffs && way < 170) {
      const back = [Math.cos(turn * RAD), Math.sin(turn * RAD)].map((share) => share * TAIL * size * air.scale);
      air.puffs.add(air.at(x - back[0], y - back[1], height - 20), {
        speed: [(Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, 0], size: (6 + Math.random() * 3) * size, life: 0.42 + Math.random() * 0.2, colors: TRAIL,
      });
    }
    Object.assign(last, { x, y });
  }

  /** Somebody needs the room: it speeds up on its way out. */
  hurry(): void {
    this.flight?.timeScale(3.2);
  }

  /** Flies the whole way by itself and is gone at the end. */
  fly(stops: readonly Stop[], look: (time: number) => Flight, onFrame: () => void): gsap.core.Tween {
    this.hide();
    const [first, end] = [stops[0].at, stops[stops.length - 1].at];
    const clock = { time: first };
    this.flight = gsap.to(clock, {
      time: end, duration: end - first, ease: 'none',
      onUpdate: () => {
        this.show(stops, clock.time, look(clock.time));
        onFrame();
      },
      onComplete: () => {
        this.hide();
        onFrame();
      },
    });
    return this.flight;
  }

  hide(): void {
    this.flight?.kill();
    this.flight = null;
    this.toy.group.visible = false;
    this.shade.alpha = 0;
    this.last.x = NaN;
  }
}
