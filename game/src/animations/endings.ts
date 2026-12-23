import gsap from 'gsap';
import type { Sounds } from '../audio/sounds';
import { buzz } from '../haptics';
import type { BoardView } from '../scene/boardView';
import { ROPE_COLORS } from '../scene/palette';
import type { Particles } from '../scene/particles';
import { rgb } from '../scene/shading';
import { endShot, playShot } from '../scene/shots';
import type { Stage } from '../scene/stage';
import { reducedMotion } from './motion';

const CONFETTI = [ROPE_COLORS.red, ROPE_COLORS.yellow, ROPE_COLORS.sky, ROPE_COLORS.green, ROPE_COLORS.pink, 0xffffff].map(rgb);

/** What happens to a whole stamp: it arrives, comes to life at the end, gets its postmark and leaves. */
export class Endings {
  private readonly stage: Stage;
  private readonly particles: Particles;
  private readonly sounds: Sounds;
  private running: gsap.core.Timeline | null = null;
  private sway: gsap.core.Tween | null = null;
  private story: gsap.core.Timeline | null = null;

  constructor(stage: Stage, particles: Particles, sounds: Sounds) {
    this.stage = stage;
    this.particles = particles;
    this.sounds = sounds;
  }

  /** Colour floods the stamp from the last rope, then the picture pops up. */
  celebrate(view: BoardView, x: number, y: number, onReveal: () => void): void {
    this.stop();
    const { stamp } = view;
    stamp.floodFrom(x, y);
    const show = () => {
      view.ropes.group.visible = false;
      view.popup.group.visible = true;
    };
    if (reducedMotion()) {
      stamp.flood = stamp.strength = 1;
      show();
      view.popup.rise = 1;
      view.popup.story = 1;
      this.stage.show(endShot);
      this.sounds.play('popup');
      onReveal();
      return;
    }
    const picture = { flood: 0, strength: 0.78, rise: 0 };
    const paint = () => {
      stamp.flood = picture.flood;
      stamp.strength = picture.strength;
      view.popup.rise = picture.rise;
      this.stage.invalidate();
    };
    this.running = gsap.timeline({ onUpdate: paint, onComplete: () => this.lookAlive() })
      .call(() => this.sounds.play('flood'), undefined, 0)
      .to(picture, { flood: 1, duration: 0.8, ease: 'power1.in' }, 0)
      .to(picture, { strength: 1, duration: 0.6 }, 0.1)
      .call(() => void this.stage.show(endShot, 1.15, 'power3.inOut'), undefined, 0.12)
      .call(() => {
        show();
        this.sounds.play('popup');
        buzz('success');
      }, undefined, 0.78)
      .to(picture, { rise: 1, duration: 1.35, ease: 'none' }, 0.78)
      .call(() => {
        this.sounds.play('cheer');
        this.souvenir(view);
      }, undefined, 0.95)
      .call(onReveal, undefined, 0.9);
  }

  /** The final illustration plays a short vignette while the player can still press Next. */
  private souvenir(view: BoardView): void {
    const { picture, country } = view.level;
    const scene = { t: 0 };
    const show = gsap.timeline();
    this.story = show;
    if (picture.id === 'eiffel-tower' || picture.id === 'pyramids') {
      show.to(scene, { t: 1, duration: picture.id === 'pyramids' ? 2.8 : 1.3, ease: 'sine.inOut',
        onUpdate: () => {
          view.popup.story = scene.t;
          this.stage.invalidate();
        } }, 0);
    }
    if (country.theme === 'garden' || country.theme === 'alpine') {
      this.particles.drift(country.id === 'japan' ? [1, 0.7, 0.81] : [1, 0.87, 0.57], country.theme === 'alpine');
    } else if (country.theme === 'desert') {
      for (let i = 0; i < 16; i++) {
        const y = 9 + Math.random() * 53;
        show.call(() => this.particles.sparkle(Math.random() * 84 - 42, y, 5, 2, [1, 0.92, 0.67]), undefined, 1 + i * 0.13);
      }
    } else if (picture.id === 'eiffel-tower' || (country.theme === 'city' && country.id !== 'welcome') || view.level.challenge) {
      show.call(() => this.particles.firework(-31, 33, [1, 0.81, 0.24]), undefined, 0.5);
      show.call(() => this.particles.firework(28, 51, [0.39, 0.97, 1]), undefined, 1.12);
      show.call(() => this.particles.firework(14, 21, [1, 0.36, 0.66]), undefined, 1.81);
    } else {
      this.particles.confetti(-66, -105, 36, CONFETTI, 1.2);
      this.particles.confetti(66, -105, 36, CONFETTI, 1.94);
    }
  }

  /** Jumps to the finished picture. Returns false when it was already there. */
  skip(): boolean {
    if (!this.running?.isActive()) return false;
    this.running.progress(1);
    this.stage.finishFlight();
    return true;
  }

  /** The player turns the picture with a finger. */
  look(dx: number, dy: number): void {
    this.sway?.kill();
    const limit = (value: number, most: number) => most * Math.tanh(value / most);
    this.stage.lookAround(limit(-dx * 70, 34), limit(-dy * 50, 22), 0.12);
  }

  lookEnd(): void {
    this.stage.lookAround(0, 0, 0.7);
  }

  /** The picture folds flat, the postmark slams down and the stamp flies off into the passport. */
  leave(view: BoardView, day: string): Promise<void> {
    this.stop();
    if (reducedMotion()) return Promise.resolve();
    const { group, popup, stamp } = view;
    const mark = view.addPostmark(day);
    const picture = { rise: 1, lift: 0 };
    return new Promise((resolve) => {
      const timeline = gsap.timeline({ onUpdate: this.stage.invalidate, onComplete: resolve });
      if (view.level.picture.id === 'paper-plane') {
        const plane = { flight: 0 };
        timeline.call(() => this.sounds.play('whoosh', 1.35), undefined, 0.05)
          .to(plane, { flight: 1, duration: 0.74, ease: 'power1.in',
            onUpdate: () => { popup.takeoff = plane.flight; } }, 0);
      }
      timeline.add(gsap.timeline()
        .call(() => void this.stage.show(playShot, 0.4, 'power2.out'), undefined, 0)
        .to(picture, { rise: 0, duration: 0.24, ease: 'power2.in', onUpdate: () => (popup.rise = picture.rise) }, 0)
        .set(mark, { visible: true }, 0.16)
        .fromTo(mark.scale, { x: 2.8, y: 2.8 }, { x: 1, y: 1, duration: 0.15, ease: 'power3.in' }, 0.16)
        .call(() => {
          this.sounds.play('slam');
          buzz('heavy');
          this.stage.shake = 3.2;
        }, undefined, 0.31)
        .call(() => this.sounds.play('whoosh'), undefined, 0.62)
        .to(picture, { lift: 14, duration: 0.3, onUpdate: () => (stamp.lift = picture.lift) }, 0.62)
        .to(group.position, { x: -190, y: 70, z: 40, duration: 0.36, ease: 'power2.in' }, 0.62)
        .to(group.rotation, { z: 0.5, duration: 0.36, ease: 'power2.in' }, 0.62),
      view.level.picture.id === 'paper-plane' ? 0.51 : 0);
    });
  }

  /** A new stamp slides onto the table. */
  arrive(view: BoardView): void {
    if (reducedMotion()) return;
    const { group, stamp } = view;
    const picture = { lift: 14 };
    stamp.lift = picture.lift;
    group.position.set(190, 40, 0);
    group.rotation.z = -0.42;
    this.sounds.play('whoosh', 1.2);
    gsap.timeline({ onUpdate: this.stage.invalidate })
      .to(group.position, { x: 0, y: 0, duration: 0.42, ease: 'power3.out' }, 0)
      .to(group.rotation, { z: 0, duration: 0.5, ease: 'back.out(1.6)' }, 0)
      .to(picture, { lift: 0, duration: 0.3, ease: 'power2.in', onUpdate: () => (stamp.lift = picture.lift) }, 0.16);
  }

  stop(): void {
    this.story?.kill();
    this.story = null;
    this.running?.kill();
    this.running = null;
    this.sway?.kill();
    this.sway = null;
  }

  /** A slow turn of the camera shows the depth of the picture. Then the phone may rest. */
  private lookAlive(): void {
    const view = { turn: 0 };
    this.sway = gsap.to(view, {
      turn: 26, duration: 2.8, ease: 'sine.inOut', yoyo: true, repeat: 1,
      onUpdate: () => this.stage.lookAround(view.turn, 0, 0),
    });
  }
}
