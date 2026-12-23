import gsap from 'gsap';
import { Vector3 } from 'three';
import type { Sounds } from '../audio/sounds';
import { buzz } from '../haptics';
import type { BoardView } from '../scene/boardView';
import { ROPE_COLORS } from '../scene/palette';
import type { Particles } from '../scene/particles';
import { rgb } from '../scene/shading';
import type { Stage } from '../scene/stage';
import { reducedMotion } from './motion';

const PAINT_REACH = 9.5;
const PAINT_STEP = 3.2;

/** Movement of the ropes on one board. Nothing here ever blocks the next tap. */
export class BoardAnimations {
  private readonly stage: Stage;
  private readonly particles: Particles;
  private readonly sounds: Sounds;
  private readonly view: BoardView;
  private readonly spot = new Vector3();
  private opening: gsap.core.Timeline | null = null;
  private held: number | null = null;
  private hinted: { id: number; tween: gsap.core.Tween } | null = null;
  private stopped = false;

  constructor(stage: Stage, particles: Particles, sounds: Sounds, view: BoardView) {
    this.stage = stage;
    this.particles = particles;
    this.sounds = sounds;
    this.view = view;
  }

  /** The ropes draw themselves onto the stamp, the lowest first. */
  drawRopes(delay = 0): void {
    const { states } = this.view.ropes;
    if (reducedMotion()) return;
    const timeline = gsap.timeline({ onUpdate: this.view.touch, delay });
    const { order } = this.view.tangle;
    const spread = Math.min(0.75, order.length * 0.05);
    order.forEach((id, i) => {
      const state = states[id];
      const { ballA, ballB } = state;
      Object.assign(state, { from: 0, to: 0, ballA: 0, ballB: 0 });
      const at = (i / order.length) * spread;
      // Both balls roll out the rope. Those that end up under another ball shrink away.
      timeline.to(state, { ballA: 1, ballB: 1, duration: 0.12, ease: 'power2.out' }, at);
      timeline.to(state, { to: 1, duration: 0.42, ease: 'power2.out' }, at);
      if (ballA < 1 || ballB < 1) timeline.to(state, { ballA, ballB, duration: 0.14 }, at + 0.34);
    });
    const ticks = Math.min(7, order.length);
    for (let i = 0; i < ticks; i++) {
      timeline.call(() => this.sounds.play('tick', 0.9 + i * 0.06), undefined, (i / ticks) * spread + 0.02);
    }
    this.view.touch();
    this.opening = timeline;
  }

  finishOpening(): void {
    this.opening?.progress(1, true);
    this.view.touch();
    this.opening = null;
  }

  /** A finger rests on a rope but has not decided yet. */
  hold(id: number | null): void {
    if (id === this.held) return;
    const { states } = this.view.ropes;
    if (this.held !== null) this.to(states[this.held], { glow: 0, thickness: 1, duration: 0.16, overwrite: 'auto' });
    this.held = id;
    if (id !== null) this.to(states[id], { glow: 0.55, thickness: 1.16, duration: 0.07, overwrite: 'auto' });
  }

  /** The ends of a free rope run to the finger, meet there and pop. Colour flows out behind them. */
  clear(id: number, meetAt: number, note: number, onPop: (x: number, y: number) => void): void {
    this.stopHint(id);
    if (this.held === id) this.held = null;
    const { states, shapes } = this.view.ropes;
    const state = states[id];
    const shape = shapes[id];
    const color = rgb(ROPE_COLORS[shape.color]);
    const meet = Math.min(0.78, Math.max(0.22, meetAt));
    this.sounds.note(note);
    buzz('light');
    this.unlock(id);

    const pop = () => {
      this.view.ropes.pointAt(id, meet, this.spot);
      const { x, y, z } = this.spot;
      Object.assign(state, { from: meet, to: meet, ballA: 0, ballB: 0 });
      this.view.stamp.paint.drop(x, y, PAINT_REACH + 4);
      if (!reducedMotion()) this.particles.burst(x, y, z, color, 0.85 + Math.min(0.5, shape.length / 160));
      this.sounds.play('pop', 0.92 + Math.random() * 0.2);
      this.view.touch();
      this.stage.invalidate();
      this.uncover(id);
      onPop(x, y);
    };
    if (reducedMotion()) {
      for (let t = 0; t <= 1; t += PAINT_STEP / Math.max(shape.length, PAINT_STEP)) this.paintAt(id, t);
      pop();
      return;
    }

    gsap.killTweensOf(state);
    const timeline = gsap.timeline({ onUpdate: this.view.touch, onComplete: () => !this.stopped && pop() });
    const painted = { from: 0, to: 1 };
    const step = PAINT_STEP / shape.length;
    const paint = () => {
      while (painted.from + step <= state.from) this.paintAt(id, (painted.from += step));
      while (painted.to - step >= state.to) this.paintAt(id, (painted.to -= step));
    };
    this.paintAt(id, 0);
    this.paintAt(id, 1);
    state.flash = 0.75;
    timeline
      .to(state, { lift: 10, thickness: 1.24, duration: 0.12, ease: 'back.out(2)' }, 0)
      .to(state, { flash: 0, glow: 0, duration: 0.18 }, 0.02)
      .to(state, { thickness: 0.76, duration: 0.17, ease: 'sine.inOut' }, 0.1)
      .to(state, { thickness: 1.1, duration: 0.11, ease: 'back.out(3)' }, 0.27)
      .to(state, { from: meet, to: meet, duration: 0.34, ease: 'power2.in', onUpdate: paint }, 0.07)
      .to(state, { ballA: 1.25, ballB: 1.25, duration: 0.14, ease: 'power2.out' }, 0.02)
      .fromTo(state, { swing: meet > 0.5 ? -2.1 : 2.1 }, { swing: 0, duration: 0.37, ease: 'elastic.out(1.1, 0.48)' }, 0.04);
  }

  /** Ice breaks off with the first tap. The rope is still there. */
  crack(id: number, silent = false): void {
    const state = this.view.ropes.states[id];
    this.held = this.held === id ? null : this.held;
    if (!silent) {
      this.sounds.play('crack');
      buzz('medium');
    }
    gsap.killTweensOf(state);
    Object.assign(state, { ice: 0, glow: 0, thickness: 1 });
    if (!reducedMotion()) {
      for (let t = 0.04; t < 1; t += 0.12) {
        this.view.ropes.pointAt(id, t, this.spot);
        this.particles.shatter(this.spot.x, this.spot.y, this.spot.z);
      }
      this.fromTo(state, { flash: 0.9, lift: 3, thickness: 1.3 }, { flash: 0, lift: 0, thickness: 1, duration: 0.45, ease: 'back.out(2)' });
    }
    this.view.touch();
  }

  /** The key leaves with its rope and opens the lock. */
  private unlock(id: number): void {
    this.view.specials.locks.forEach(({ lock, key }, i) => {
      if (key !== id) return;
      this.view.locks[i].open(reducedMotion(), this.stage.invalidate, () => {
        if (this.stopped) return;
        this.sounds.play('unlock');
        buzz('medium');
        const { x, y, z } = this.view.locks[i].lock.position;
        for (let k = 0; k < 7; k++) this.particles.sparkle(x, y, z, 9, [1, 0.9, 0.5]);
        const state = this.view.ropes.states[lock];
        if (state.to > state.from) this.fromTo(state, { glow: 0.9 }, { glow: 0, duration: 0.6 });
      });
    });
  }

  /** Ropes that lay under a cleared rope show their hidden balls and swing with relief. */
  private uncover(id: number): void {
    const { states } = this.view.ropes;
    for (const contact of this.view.contactsBelow(id)) {
      const state = states[contact.lower];
      if (state.to <= state.from) continue;
      const ball = this.view.coveredBall(contact);
      const stillCovered = ball !== null && this.view.tangle.contacts.some((other) =>
        other.lower === contact.lower && other.upper !== id && this.view.coveredBall(other) === ball
        && states[other.upper].to > states[other.upper].from);
      if (ball && !stillCovered) this.to(state, { [ball]: 1, duration: 0.32, ease: 'back.out(3)' });
      if (!reducedMotion()) {
        this.fromTo(state, { swing: 1.1 }, { swing: 0, duration: 0.55, ease: 'elastic.out(1.4, 0.22)' });
      }
    }
  }

  /** The rope cannot leave yet: it shakes, and whatever lies on it lights up. */
  blocked(id: number, blockers: readonly number[]): void {
    const { states } = this.view.ropes;
    this.sounds.play('blocked');
    buzz('error');
    if (this.held === id) this.held = null;
    const state = states[id];
    gsap.killTweensOf(state, 'glow,thickness,shiftX,flash');
    this.to(state, { glow: 0, thickness: 1, duration: 0.3 });
    if (!reducedMotion()) {
      this.stage.shake = 1.1;
      this.to(state, { keyframes: { shiftX: [0, 1.8, -1.8, 1.4, -1.2, 0.7, 0] }, duration: 0.42, ease: 'none' });
    }
    this.view.specials.locks.forEach(({ lock, key }, i) => {
      if (lock === id && blockers.includes(key)) this.view.locks[i].wiggle(this.stage.invalidate);
    });
    for (const blocker of blockers) {
      const top = states[blocker];
      this.fromTo(top, { glow: 1, flash: 0.55 }, { glow: 0, flash: 0, duration: 0.95, ease: 'power2.in' });
      if (!reducedMotion()) this.to(top, { keyframes: { lift: [0, 3.4, 0, 1.4, 0] }, duration: 0.6, ease: 'sine.inOut' });
      for (const contact of this.view.contactsBetween(blocker, id)) {
        const { x, y } = this.view.toScene(contact.at);
        this.particles.sparkle(x, y, 8, 2, [1, 1, 1]);
      }
    }
  }

  /** Makes a free rope pulse until it is tapped. */
  hint(id: number): void {
    if (this.hinted?.id === id) return;
    this.stopHint();
    const state = this.view.ropes.states[id];
    this.hinted = {
      id,
      tween: gsap.to(state, {
        glow: 1, flash: 0.22, lift: reducedMotion() ? 0 : 2.6, duration: 0.42, yoyo: true, repeat: -1, ease: 'sine.inOut',
        onUpdate: this.view.touch,
      }),
    };
  }

  stopHint(id = this.hinted?.id): void {
    if (!this.hinted || this.hinted.id !== id) return;
    this.hinted.tween.kill();
    this.to(this.view.ropes.states[this.hinted.id], { glow: 0, flash: 0, lift: 0, duration: 0.15 });
    this.hinted = null;
  }

  /** Stops everything, for example when the level is left. */
  stop(): void {
    this.stopped = true;
    this.opening?.kill();
    this.hinted?.tween.kill();
    for (const state of this.view.ropes.states) gsap.killTweensOf(state);
  }

  private paintAt(id: number, t: number): void {
    this.view.ropes.pointAt(id, t, this.spot);
    this.view.stamp.paint.drop(this.spot.x, this.spot.y, PAINT_REACH);
  }

  private to(target: object, vars: gsap.TweenVars): void {
    gsap.to(target, { ...vars, onUpdate: this.view.touch });
  }

  private fromTo(target: object, from: gsap.TweenVars, to: gsap.TweenVars): void {
    gsap.fromTo(target, from, { ...to, onUpdate: this.view.touch });
  }
}
