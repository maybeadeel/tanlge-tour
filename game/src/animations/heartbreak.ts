import gsap from 'gsap';
import type { Stage } from '../scene/stage';
import { makeHeart } from '../scene/toys';

/** It has popped up, and then it cracks. In seconds. */
const CRACK = 0.32;
const FALL = 0.62;
const SIZE = 2.1;
/** How far above the finger it breaks, so the finger does not hide it. */
const ABOVE = 66;

/** A heart breaks right where the mistake was made, so everyone sees what it was for. Both halves tumble off the screen. */
export class Heartbreak {
  private readonly stage: Stage;
  private readonly halves = makeHeart();
  private line: gsap.core.Timeline | null = null;

  constructor(stage: Stage) {
    this.stage = stage;
    stage.air.add(...this.halves);
  }

  /** `x` and `y` are where the finger was. */
  play(x: number, y: number): void {
    this.hide();
    const { stage, halves } = this;
    const { air } = stage;
    const at = air.at(x, y - ABOVE * air.scale, 60);
    const line = gsap.timeline({ onUpdate: stage.invalidate, onComplete: () => this.hide() });
    this.line = line;
    halves.forEach(({ group }, i) => {
      const side = i === 0 ? -1 : 1;
      const { position, rotation, scale } = group;
      group.visible = true;
      position.copy(at);
      line
        .fromTo(scale, { x: 0.2, y: 0.2, z: 0.2 }, { x: SIZE, y: SIZE, z: SIZE, duration: 0.24, ease: 'back.out(2.8)' }, 0)
        .fromTo(rotation, { x: 0, y: -1.5, z: 0 }, { y: 0, duration: 0.26, ease: 'power2.out' }, 0)
        .to(position, { x: at.x + side * 8, duration: 0.05, ease: 'power3.out' }, CRACK)
        .to(rotation, { z: side * -0.24, duration: 0.05, ease: 'power3.out' }, CRACK)
        .to(position, { x: at.x + side * 74, duration: FALL, ease: 'power1.out' }, CRACK + 0.09)
        .to(position, { y: at.y + 34, duration: FALL * 0.28, ease: 'power2.out' }, CRACK + 0.09)
        .to(position, { y: at.y - 900, duration: FALL * 0.95, ease: 'power2.in' }, CRACK + 0.09 + FALL * 0.28)
        .to(rotation, { x: 3.4 + i, y: side * 2.6, z: side * -2.8, duration: FALL * 1.25, ease: 'power1.in' }, CRACK + 0.09);
    });
    line.call(() => {
      const [px, py, pz] = air.grain(at);
      air.particles.embers(px, py, pz + 8, 13, 12, [1, 0.42, 0.42]);
    }, undefined, CRACK);
  }

  hide(): void {
    this.line?.kill();
    this.line = null;
    for (const { group } of this.halves) group.visible = false;
    this.stage.invalidate();
  }
}
