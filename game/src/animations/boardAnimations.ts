import gsap from 'gsap';
import { Vector3 } from 'three';
import type { Sounds } from '../audio/sounds';
import { buzz } from '../haptics';
import type { BoardView } from '../scene/boardView';
import { ROPE_COLORS } from '../scene/palette';
import type { Particles } from '../scene/particles';
import type { RopeState } from '../scene/ropeBoard';
import { rgb, type Rgb } from '../scene/shading';
import type { Stage } from '../scene/stage';

const PAINT_REACH = 9.5;
const PAINT_STEP = 3.2;
/** A rope falls onto the stamp and has stopped bouncing after this time. */
const DROP = 0.5;
/** A refused rope pulls at the ones on top of it for this long. */
const HEAVE = 0.44;
/** In the first levels gold shows every rope that has just become free. Later players see it by themselves. */
const LEARNING = 5;

/** Movement of the ropes on one board. Nothing here ever blocks the next tap. */
export class BoardAnimations {
  private readonly stage: Stage;
  private readonly particles: Particles;
  private readonly sounds: Sounds;
  private readonly view: BoardView;
  private readonly spot = new Vector3();
  private opening: gsap.core.Timeline | null = null;
  private held: number | null = null;
  /** The golden rope. Advice after a mistake goes away by itself, a hint stays until it is tapped. */
  private hinted: { id: number; tween: gsap.core.Tween; isAdvice: boolean } | null = null;
  private fading: gsap.core.Tween | null = null;
  private beacon: gsap.core.Tween | null = null;
  private shown: readonly number[] = [];
  private stopped = false;

  constructor(stage: Stage, particles: Particles, sounds: Sounds, view: BoardView) {
    this.stage = stage;
    this.particles = particles;
    this.sounds = sounds;
    this.view = view;
  }

  /** The ropes rain down onto the stamp, the lowest first. Each one unrolls on its way and bounces when it lands. */
  drawRopes(delay = 0): void {
    const { ropes, ripples } = this.view;
    const { states } = ropes;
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
      timeline.to(state, { to: 1, duration: 0.36, ease: 'power2.out' }, at);
      timeline.fromTo(state, { lift: 74, thickness: 1.5 }, { lift: 0, thickness: 1, duration: DROP, ease: 'bounce.out', immediateRender: false }, at);
      if (ballA < 1 || ballB < 1) timeline.to(state, { ballA, ballB, duration: 0.14 }, at + 0.34);
    });
    const ticks = Math.min(7, order.length);
    for (let i = 0; i < ticks; i++) {
      timeline.call(() => {
        this.sounds.play('tick', 0.9 + i * 0.06);
        const { x, y } = ropes.pointAt(order[Math.floor((i / ticks) * order.length)], 0.5, this.spot);
        ripples.add(x, y, 1.7, 30, 0.36);
      }, undefined, (i / ticks) * spread + DROP * 0.36);
    }
    this.view.touch();
    this.opening = timeline;
  }

  finishOpening(): void {
    this.opening?.progress(1, true);
    this.view.touch();
    this.opening = null;
  }

  /** A finger lies on a rope but has not decided yet. The rope swells, no matter whether it can go. */
  hold(id: number | null): void {
    if (id === this.held) return;
    const { states } = this.view.ropes;
    if (this.held !== null) this.to(states[this.held], { flash: 0, lift: 0, thickness: 1, duration: 0.16, overwrite: 'auto' });
    this.held = id;
    if (id !== null) this.to(states[id], { flash: 0.16, thickness: 1.22, duration: 0.07, overwrite: 'auto' });
  }

  /** Only these ropes keep their colour, so the eye finds them at once. */
  focus(...ids: readonly number[]): void {
    this.fade(new Set(ids));
  }

  /** The finger stays on a rope that can go: it rises, ready to leave. */
  rise(id: number): void {
    this.focus(id);
    this.sounds.play('tick', 1.5);
    buzz('light');
    this.to(this.view.ropes.states[id], { lift: 6, duration: 0.24, ease: 'back.out(2.4)', overwrite: 'auto' });
  }

  /** The finger stays on a rope that is held down: the ropes on top of it come forward. */
  strain(id: number, blockers: readonly number[]): void {
    this.focus(id, ...blockers);
    this.sounds.play('tick', 0.65);
    buzz('medium');
    for (const blocker of blockers) this.to(this.view.ropes.states[blocker], { keyframes: { lift: [0, 3, 0] }, duration: 0.36, ease: 'sine.inOut' });
  }

  /** The finger is gone, or the advice has been on long enough: the board looks as usual again. */
  settle(): void {
    this.hold(null);
    this.fade(null);
    if (this.hinted?.isAdvice) this.stopHint();
  }

  /** The ends of a free rope run to the finger, meet there and pop. Colour flows out behind them. */
  clear(id: number, meetAt: number, note: number, freed: readonly number[], onPop: (x: number, y: number) => void): void {
    this.stopHint(id);
    if (this.held === id) this.held = null;
    const { states, shapes } = this.view.ropes;
    const state = states[id];
    const shape = shapes[id];
    const color = this.colorOf(id);
    const meet = Math.min(0.78, Math.max(0.22, meetAt));
    this.sounds.note(note);
    buzz('light');
    this.unlock(id);

    const pop = () => {
      this.view.ropes.pointAt(id, meet, this.spot);
      const { x, y, z } = this.spot;
      Object.assign(state, { from: meet, to: meet, ballA: 0, ballB: 0 });
      this.view.stamp.paint.drop(x, y, PAINT_REACH + 4);
      // A longer rope and a longer run make a bigger splash.
      const power = 1 + Math.min(0.45, shape.length / 170) + Math.min(0.35, note * 0.012);
      this.particles.burst(x, y, z, color, power);
      this.particles.embers(x, y, z + 2, 9 * power, 5, color);
      this.view.ripples.add(x, y, 2.5 * power, 44, 0.46);
      this.sounds.play('pop', 0.92 + Math.random() * 0.2);
      this.view.touch();
      this.stage.invalidate();
      this.uncover(id, freed);
      onPop(x, y);
    };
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
      .to(state, { lift: 26, thickness: 1.3, duration: 0.17, ease: 'back.out(2.2)' }, 0)
      .to(state, { lift: 7, duration: 0.2, ease: 'power2.in' }, 0.21)
      .to(state, { flash: 0, glow: 0, duration: 0.18 }, 0.02)
      .to(state, { thickness: 0.76, duration: 0.17, ease: 'sine.inOut' }, 0.1)
      .to(state, { thickness: 1.35, duration: 0.13, ease: 'power2.in' }, 0.28)
      .to(state, { from: meet, to: meet, duration: 0.34, ease: 'power2.in', onUpdate: paint }, 0.07)
      .to(state, { ballA: 1.32, ballB: 1.32, duration: 0.14, ease: 'back.out(3)' }, 0.02)
      .fromTo(state, { swing: meet > 0.5 ? -3 : 3 }, { swing: 0, duration: 0.37, ease: 'elastic.out(1.1, 0.48)' }, 0.04);
  }

  /** The jet does not wait for ice: it breaks off while the rope is already being pulled. */
  pull(id: number, note: number, freed: readonly number[], onPop: (x: number, y: number) => void): void {
    if (this.stopped) return;
    if (this.view.ropes.states[id].ice > 0) this.crack(id, true);
    this.clear(id, 0.5, note, freed, onPop);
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
    this.splinter(id, 0.12);
    this.view.ropes.pointAt(id, 0.5, this.spot);
    this.view.ripples.add(this.spot.x, this.spot.y, 2, 34, 0.4);
    this.fromTo(state, { flash: 0.9, lift: 12, thickness: 1.35 }, { flash: 0, lift: 0, thickness: 1, duration: 0.5, ease: 'bounce.out' });
    this.view.touch();
  }

  /** Helpers have hold of these ropes: they rise and tremble. */
  lure(ids: readonly number[], seconds: number): void {
    ids.forEach((id, i) => {
      const state = this.view.ropes.states[id];
      this.to(state, { lift: 11, flash: 0.2, duration: seconds, ease: 'power2.in', overwrite: 'auto' });
      this.to(state, { keyframes: { shiftX: [0, 0.8, -0.8, 0.8, -0.8, 0] }, duration: seconds, delay: (i % 3) * 0.02, ease: 'none' });
    });
  }

  /** The blast throws the rope into the air, away from a place: what is left of it shoots to its far end and bursts there. */
  blast(id: number, x: number, y: number, onGone: () => void): void {
    const near = this.placeNear(id, x, y);
    const isUpwards = near < 0.5;
    const state = this.release(id);
    const end = () => {
      this.view.ropes.pointAt(id, isUpwards ? 1 : 0, this.spot);
      this.particles.scraps(this.spot.x, this.spot.y, this.spot.z, this.colorOf(id), x, y);
      this.gone(id, onGone);
    };
    state.flash = 1;
    gsap.timeline({ onUpdate: this.view.touch, onComplete: () => !this.stopped && end() })
      .to(state, { [isUpwards ? 'from' : 'to']: near, duration: 0.05, ease: 'none' }, 0)
      .to(state, { [isUpwards ? 'from' : 'to']: isUpwards ? 1 : 0, duration: 0.24, ease: 'power1.in' }, 0.05)
      .to(state, { lift: 88, duration: 0.29, ease: 'power2.out' }, 0)
      .to(state, { thickness: 1.4, duration: 0.12, ease: 'power2.out' }, 0)
      .to(state, { flash: 0, duration: 0.16 }, 0.03)
      .to(state, { thickness: 0.7, duration: 0.16 }, 0.13)
      .fromTo(state, { swing: id % 2 ? 6 : -6 }, { swing: 0, duration: 0.29, ease: 'power1.in' }, 0);
  }

  /** The rope rolls up to its middle. Lightning burns it white, the magnet only lifts it. */
  rollUp(id: number, isBurnt: boolean, onGone: (x: number, y: number, z: number) => void): void {
    const state = this.release(id);
    const end = () => {
      this.view.ropes.pointAt(id, 0.5, this.spot);
      const { x, y, z } = this.spot;
      if (isBurnt) {
        this.particles.burst(x, y, z, this.colorOf(id), 0.62);
        for (let i = 0; i < 3; i++) this.particles.sparkle(x, y, z, 11, [0.8, 0.93, 1]);
      }
      this.gone(id, () => onGone(x, y, z));
    };
    state.flash = isBurnt ? 1 : 0.35;
    gsap.timeline({ onUpdate: this.view.touch, onComplete: () => !this.stopped && end() })
      .to(state, { from: 0.5, to: 0.5, duration: 0.2, ease: 'power2.in' }, isBurnt ? 0.06 : 0)
      .to(state, { lift: isBurnt ? 9 : 40, thickness: 1.3, duration: isBurnt ? 0.14 : 0.2, ease: 'power2.out' }, 0)
      .to(state, { flash: 0, duration: 0.12 }, 0.14);
  }

  /** These ropes have just become free. All of them hop, but only a few are heard. */
  wake(ids: readonly number[]): void {
    const { number } = this.view.level;
    ids.forEach((id, i) => this.hop(id, i * 0.035, number > 0 && number <= LEARNING, i < 5 ? 1.15 + i * 0.12 : 0));
  }

  /** The rope no longer belongs to the player. All of its colour flows out at once, and its ice and its lock break. */
  private release(id: number): RopeState {
    this.stopHint(id);
    if (this.held === id) this.held = null;
    const state = this.view.ropes.states[id];
    gsap.killTweensOf(state);
    const { length } = this.view.ropes.shapes[id];
    for (let t = 0; t <= 1; t += (PAINT_STEP * 1.5) / Math.max(length, PAINT_STEP * 1.5)) this.paintAt(id, t);
    if (state.ice > 0) this.splinter(id, 0.24);
    Object.assign(state, { ice: 0, glow: 0, ready: 0, dim: 0, shiftX: 0 });
    this.view.specials.locks.forEach(({ lock }, i) => {
      if (lock === id) this.view.locks[i].smash(this.stage.invalidate);
    });
    this.unlock(id);
    return state;
  }

  private gone(id: number, onGone: () => void): void {
    Object.assign(this.view.ropes.states[id], { from: 0, to: 0, ballA: 0, ballB: 0 });
    this.uncover(id, []);
    this.view.touch();
    this.stage.invalidate();
    onGone();
  }

  private splinter(id: number, step: number): void {
    for (let t = 0.04; t < 1; t += step) {
      this.view.ropes.pointAt(id, t, this.spot);
      this.particles.shatter(this.spot.x, this.spot.y, this.spot.z);
    }
  }

  private colorOf(id: number): Rgb {
    return rgb(ROPE_COLORS[this.view.ropes.shapes[id].color]);
  }

  /** The place on a rope that is closest to a place on the board, from 0 to 1. */
  private placeNear(id: number, x: number, y: number): number {
    const { points, count } = this.view.ropes.shapes[id];
    let best = 0;
    let least = Infinity;
    for (let i = 0; i < count; i++) {
      const away = (points[i * 3] - x) ** 2 + (points[i * 3 + 1] - y) ** 2;
      if (away < least) [least, best] = [away, i];
    }
    return best / (count - 1);
  }

  /** The key leaves with its rope and opens the lock. */
  private unlock(id: number): void {
    this.view.specials.locks.forEach(({ lock, key }, i) => {
      if (key !== id || this.view.locks[i].isSmashed) return;
      this.view.locks[i].open(this.stage.invalidate, () => {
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

  /** Ropes that lay under a cleared rope show their hidden balls. Those that can go now hop, the others only swing. */
  private uncover(id: number, freed: readonly number[]): void {
    const { states } = this.view.ropes;
    for (const contact of this.view.contactsBelow(id)) {
      const state = states[contact.lower];
      if (state.to <= state.from) continue;
      const ball = this.view.coveredBall(contact);
      const stillCovered = ball !== null && this.view.tangle.contacts.some((other) =>
        other.lower === contact.lower && other.upper !== id && this.view.coveredBall(other) === ball
        && states[other.upper].to > states[other.upper].from);
      if (ball && !stillCovered) this.to(state, { [ball]: 1, duration: 0.32, ease: 'back.out(3)' });
      this.fromTo(state, { swing: 1.7 }, { swing: 0, duration: 0.6, ease: 'elastic.out(1.4, 0.22)' });
      // The weight on it is gone, so it springs up a little.
      if (!freed.includes(contact.lower)) this.to(state, { keyframes: { lift: [0, 2.6, 0, 0.8, 0] }, duration: 0.42, ease: 'sine.inOut' });
    }
    const { number } = this.view.level;
    freed.forEach((rope, i) => this.hop(rope, 0.05 + i * 0.07, number > 0 && number <= LEARNING, 1.15 + i * 0.12));
  }

  /** A free rope jumps up for a moment. `isGolden` also lights its balls. A `pitch` of 0 is silent. */
  hop(id: number, delay = 0, isGolden = false, pitch = 1): void {
    const state = this.view.ropes.states[id];
    if (this.stopped || state.to <= state.from) return;
    if (isGolden) this.fromTo(state, { ready: 1 }, { ready: 0, duration: 1.1, delay, ease: 'power2.in' });
    gsap.timeline({ delay, onStart: () => void (this.stopped || !pitch || this.sounds.play('tick', pitch)), onUpdate: this.view.touch })
      .to(state, { lift: 11, thickness: 1.24, duration: 0.15, ease: 'power2.out' })
      .to(state, { lift: 0, thickness: 1, duration: 0.46, ease: 'bounce.out' });
  }

  /** While players learn the rule, the balls of every free rope breathe in gold. */
  showFree(ids: readonly number[]): void {
    const { states } = this.view.ropes;
    for (const id of this.shown) if (!ids.includes(id)) states[id].ready = 0;
    this.shown = ids;
    const light = { ready: 1 };
    const apply = () => {
      for (const id of this.shown) states[id].ready = light.ready;
      this.view.touch();
    };
    apply();
    this.beacon ??= gsap.fromTo(light, { ready: 0.12 }, { ready: 1, duration: 0.75, yoyo: true, repeat: -1, ease: 'sine.inOut', onUpdate: apply });
  }

  /**
   * The rope cannot leave yet: it strains against what lies on it, and all others step back except the way out.
   * `way` leads from a rope on top of it to one that can go right now.
   */
  blocked(id: number, blockers: readonly number[], way: readonly number[]): void {
    const { states } = this.view.ropes;
    this.sounds.play('blocked');
    buzz('error');
    if (this.held === id) this.held = null;
    const state = states[id];
    gsap.killTweensOf(state, 'lift,thickness,shiftX,flash');
    this.to(state, { flash: 0, duration: 0.3 });
    this.to(state, { keyframes: { thickness: [1.3, 0.92, 1.12, 1] }, duration: 0.42, ease: 'sine.inOut' });
    // All of them heave together, so everyone sees what holds it down.
    for (const tied of [id, ...blockers]) this.to(states[tied], { keyframes: { lift: [0, 7, 1, 4, 0] }, duration: HEAVE, ease: 'sine.inOut', overwrite: 'auto' });
    this.view.ropes.pointAt(id, 0.5, this.spot);
    this.view.ripples.add(this.spot.x, this.spot.y, -2.4, 34, 0.4);
    this.stage.shake = 1.1;
    this.to(state, { keyframes: { shiftX: [0, 1.8, -1.8, 1.4, -1.2, 0.7, 0] }, duration: 0.42, ease: 'none' });
    this.view.specials.locks.forEach(({ lock, key }, i) => {
      if (lock === id && blockers.includes(key)) this.view.locks[i].wiggle(this.stage.invalidate);
    });
    this.focus(id, ...blockers, ...way);
    // The last one is golden and moves by itself.
    way.slice(0, -1).forEach((step, i) => this.to(states[step], { keyframes: { lift: [0, 3.4, 0, 1.4, 0] }, duration: 0.6, delay: HEAVE + i * 0.14, ease: 'sine.inOut' }));
    if (!this.hinted || this.hinted.isAdvice) this.hint(way[way.length - 1], true);
  }

  /** Out of hearts: all ropes shrug and turn pale. */
  slump(): void {
    this.stopHint();
    this.fade(new Set());
    this.view.ropes.states.forEach((state, id) => {
      if (state.to <= state.from) return;
      const side = id % 2 === 0 ? 1 : -1;
      this.to(state, { keyframes: { lift: [0, 9, 0, 2, 0], swing: [0, side * 3, side * -1.6, side * 0.8, 0] }, duration: 0.62, delay: (id % 6) * 0.035, ease: 'sine.inOut' });
    });
  }

  /** Makes a free rope pulse in gold. */
  hint(id: number, isAdvice = false): void {
    if (this.hinted?.id === id) {
      this.hinted.isAdvice &&= isAdvice;
      return;
    }
    this.stopHint();
    const state = this.view.ropes.states[id];
    this.hinted = {
      id,
      isAdvice,
      tween: gsap.to(state, {
        glow: 1, flash: 0.22, lift: 2.6, duration: 0.42, yoyo: true, repeat: -1, ease: 'sine.inOut',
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

  /** Everything but the `bright` ropes and the golden one fades into the paper. `null` brings all of them back. */
  private fade(bright: ReadonlySet<number> | null): void {
    const { states } = this.view.ropes;
    const from = states.map(({ dim }) => dim);
    const goal = states.map((_, id) => (bright && !bright.has(id) && id !== this.hinted?.id ? 1 : 0));
    this.fading?.kill();
    if (goal.every((dim, id) => dim === from[id])) return;
    const way = { t: 0 };
    const apply = () => {
      states.forEach((state, id) => (state.dim = from[id] + (goal[id] - from[id]) * way.t));
      this.view.touch();
    };
    this.fading = gsap.to(way, { t: 1, duration: 0.2, ease: 'power1.out', onUpdate: apply });
  }

  /** Stops everything, for example when the level is left. */
  stop(): void {
    this.stopped = true;
    this.opening?.kill();
    this.hinted?.tween.kill();
    this.beacon?.kill();
    this.fading?.kill();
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
