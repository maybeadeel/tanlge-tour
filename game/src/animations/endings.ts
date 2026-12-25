import gsap from 'gsap';
import { AdditiveBlending, Vector3 } from 'three';
import type { Sounds } from '../audio/sounds';
import { buzz } from '../haptics';
import type { BoardView } from '../scene/boardView';
import { Light } from '../scene/lights';
import { ROPE_COLORS } from '../scene/palette';
import type { Particles } from '../scene/particles';
import { rgb, type Rgb } from '../scene/shading';
import { endShot, playShot } from '../scene/shots';
import type { Stage } from '../scene/stage';
import { STAMP_HEIGHT, STAMP_MIDDLE_Y, STAMP_WIDTH } from '../scene/stampArt';
import { makePostmarker } from '../scene/toys';

const CONFETTI = [ROPE_COLORS.red, ROPE_COLORS.yellow, ROPE_COLORS.sky, ROPE_COLORS.green, ROPE_COLORS.pink, 0xffffff].map(rgb);
const DUST: readonly Rgb[] = [[1, 0.99, 0.96], [0.88, 0.9, 0.97]];

/** The solved stamp jumps up, turns over in the air and comes down as a picture. In seconds. */
const JUMP = 0.36;
const AIRBORNE = 0.58;
const TOUCHDOWN = JUMP + AIRBORNE;
/** The rubber stamp hits the paper, and then the stamp leaves for the passport. */
const PRINT = 0.34;
const FAREWELL = 0.64;
/** A new stamp has reached the table after this time. */
const ARRIVAL = 0.42;

/** What happens to a whole stamp: it arrives, comes to life at the end, gets its postmark and leaves. */
export class Endings {
  private readonly stage: Stage;
  private readonly particles: Particles;
  private readonly sounds: Sounds;
  private readonly marker = makePostmarker();
  private readonly markerShade = new Light('shadow', 0x0b1a4b, 5);
  /** Sunbeams on the table around a finished picture. */
  private readonly beams = new Light('rays', 0xb3a26a, -4);
  private running: gsap.core.Timeline | null = null;
  private sway: gsap.core.Animation | null = null;
  private story: gsap.core.Timeline | null = null;
  private shine: gsap.core.Timeline | null = null;
  /** The way of a stamp to its place on the table. It always comes to its end. */
  private landing: gsap.core.Timeline | null = null;
  /** The stamp that jumps for fun right now. */
  private jumping: BoardView | null = null;

  constructor(stage: Stage, particles: Particles, sounds: Sounds) {
    this.stage = stage;
    this.particles = particles;
    this.sounds = sounds;
    stage.air.add(this.marker, this.markerShade);
    // They lie on the table, so the picture covers them.
    this.beams.mesh.material.depthTest = true;
    this.beams.mesh.material.blending = AdditiveBlending;
    stage.scene.add(this.beams.mesh);
  }

  /** Colour floods the stamp from the last rope. Then it jumps, turns over, and the picture pops up. */
  celebrate(view: BoardView, x: number, y: number, onReveal: () => void): void {
    this.stop();
    const { group, stamp, popup, ropes, ripples } = view;
    stamp.floodFrom(x, y);
    const picture = { flood: 0, strength: 0.78, rise: 0, lift: 0, turn: 0, size: 1 };
    const paint = () => {
      stamp.flood = picture.flood;
      stamp.strength = picture.strength;
      stamp.lift = picture.lift;
      stamp.turn = picture.turn;
      stamp.size = picture.size;
      // The camera looks at it from below. Without this it would jump out of the screen.
      group.position.y = picture.lift * -0.3;
      popup.rise = picture.rise;
      this.stage.invalidate();
    };
    this.running = gsap.timeline({ onUpdate: paint, onComplete: () => this.lookAlive() })
      .call(() => {
        this.sounds.play('flood');
        ripples.add(x, y, 4.5, 190, 0.7);
      }, undefined, 0)
      .to(picture, { flood: 1, duration: 0.6, ease: 'power1.in' }, 0)
      .to(picture, { strength: 1, duration: 0.5 }, 0.1)
      .call(() => void this.stage.show(endShot, 1.1, 'power3.inOut'), undefined, 0.16)
      // It ducks first, like everything that jumps.
      .to(picture, { size: 0.93, duration: 0.15, ease: 'power2.out' }, JUMP - 0.15)
      .call(() => this.sounds.play('whoosh', 1.2), undefined, JUMP)
      .to(picture, { size: 1, duration: 0.24, ease: 'back.out(3)' }, JUMP)
      .to(picture, { lift: 135, duration: AIRBORNE / 2, ease: 'power2.out' }, JUMP)
      .to(picture, { lift: 0, duration: AIRBORNE / 2, ease: 'power2.in' }, JUMP + AIRBORNE / 2)
      .to(picture, { turn: Math.PI * 2, duration: AIRBORNE, ease: 'sine.inOut' }, JUMP)
      // Nobody sees the change while it shows its back.
      .call(() => {
        ropes.group.visible = false;
        popup.group.visible = true;
      }, undefined, JUMP + AIRBORNE / 2)
      .call(() => {
        this.sounds.play('popup');
        buzz('success');
        this.thud(view, 1);
        this.beam();
      }, undefined, TOUCHDOWN)
      .to(picture, { rise: 1, duration: 1.35, ease: 'none' }, TOUCHDOWN)
      .call(onReveal, undefined, TOUCHDOWN + 0.06)
      .call(() => {
        this.sounds.play('cheer');
        this.souvenir(view);
      }, undefined, TOUCHDOWN + 0.14);
  }

  /** The stamp hits the table: the camera shakes, a wave runs through the paper and dust rolls out from below. */
  private thud({ group, ripples }: BoardView, power: number): void {
    const { stage } = this;
    const { air } = stage;
    stage.shake = Math.max(stage.shake, 1.9 * power);
    stage.kick(0.035 * power, 3.5 * power);
    ripples.add(0, STAMP_MIDDLE_Y, 3.4 * power, 130, 0.5);
    /** A small cloud of five balls that stay close together. */
    const puff = (x: number, y: number, sideX: number, sideY: number) => {
      const { x: seenX, y: seenY } = stage.toScreen(group.position.x + x, group.position.y + y, 0);
      const at = air.at(seenX, seenY);
      const pace = (200 + Math.random() * 230) * power;
      const life = 0.3 + Math.random() * 0.16;
      for (let k = 0; k < 5; k++) {
        const size = (k === 0 ? 17 : 8 + Math.random() * 6) * (0.45 + power * 0.55);
        const [offX, offY] = [Math.cos(k * 1.57 + x) * 13, Math.sin(k * 1.57 + x) * 8].map((off) => (k === 0 ? 0 : off));
        air.puffs.add(at.clone().add(new Vector3(offX, offY, -k)), {
          speed: [sideX * pace + offX * 7, sideY * pace + offY * 7, 0], size, life: life * (0.8 + Math.random() * 0.35), colors: DUST,
        });
      }
    };
    const [halfX, halfY] = [STAMP_WIDTH / 2, STAMP_HEIGHT / 2];
    for (let i = 0; i < 4; i++) {
      const y = STAMP_MIDDLE_Y + ((i + 0.2 + Math.random() * 0.6) / 4 - 0.5) * STAMP_HEIGHT;
      puff(-halfX, y, -1, 0);
      puff(halfX, y, 1, 0);
      puff(((i + 0.2 + Math.random() * 0.6) / 4 - 0.5) * STAMP_WIDTH, STAMP_MIDDLE_Y - halfY, 0, -0.62);
    }
  }

  /** Sunbeams turn slowly on the table and fade away again. */
  private beam(): void {
    const { beams } = this;
    beams.mesh.position.set(0, STAMP_MIDDLE_Y, -1.2);
    this.shine?.kill();
    this.shine = gsap.timeline({ onUpdate: this.stage.invalidate, onComplete: () => void (beams.alpha = 0) })
      .fromTo(beams.mesh.scale, { x: 60, y: 60 }, { x: 290, y: 290, duration: 0.7, ease: 'back.out(1.5)' }, 0)
      .fromTo(beams, { alpha: 0 }, { alpha: 0.62, duration: 0.3 }, 0)
      .fromTo(beams, { phase: 0 }, { phase: 1.5, duration: 6.4, ease: 'none' }, 0)
      .to(beams, { alpha: 0, duration: 1.6, ease: 'power1.in' }, 4.8);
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
    // Every picture gets some paper from both sides. Its own surprise comes on top.
    const isPlain = !this.surprise(view, show, country.theme);
    for (const side of [-1, 1]) this.particles.confetti(side * 66, -105, isPlain ? 40 : 20, CONFETTI, Math.PI / 2 - side * -0.37);
  }

  /** What only some countries and pictures have. Returns false when there is nothing. */
  private surprise(view: BoardView, show: gsap.core.Timeline, theme: string): boolean {
    const { picture, country } = view.level;
    if (theme === 'garden' || theme === 'alpine') {
      this.particles.drift(country.id === 'japan' ? [1, 0.7, 0.81] : [1, 0.87, 0.57], theme === 'alpine');
    } else if (theme === 'desert') {
      for (let i = 0; i < 16; i++) {
        const y = 9 + Math.random() * 53;
        show.call(() => this.particles.sparkle(Math.random() * 84 - 42, y, 5, 2, [1, 0.92, 0.67]), undefined, 1 + i * 0.13);
      }
    } else if (picture.id === 'eiffel-tower' || (theme === 'city' && country.id !== 'welcome') || view.level.challenge) {
      show.call(() => this.particles.firework(-31, 33, [1, 0.81, 0.24]), undefined, 0.5);
      show.call(() => this.particles.firework(28, 51, [0.39, 0.97, 1]), undefined, 1.12);
      show.call(() => this.particles.firework(14, 21, [1, 0.36, 0.66]), undefined, 1.81);
    } else {
      return false;
    }
    return true;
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
    this.sway?.kill();
    this.stage.lookAround(0, 0, 0.7);
  }

  /** The picture folds flat, a rubber stamp comes down on it, and it flies off into the passport. */
  leave(view: BoardView, day: string): Promise<void> {
    this.stop();
    const { stage, marker, markerShade } = this;
    const { group, popup, stamp, ripples } = view;
    const mark = view.addPostmark(day);
    const picture = { rise: 1, lift: 0, turn: 0 };
    /** Where the rubber stamp is, seen from the place of the postmark, in pixels. */
    const hand = { x: 290, y: 60, z: 520, lean: -1.1, roll: -0.6 };
    const follow = () => {
      const at = stage.toScreen(mark.position.x, mark.position.y, 0);
      const { x, y } = stage.air.at(at.x, at.y);
      marker.group.position.set(x + hand.x, y + hand.y, hand.z);
      marker.group.rotation.set(hand.lean, 0, hand.roll);
      markerShade.put(marker.group.position.clone().set(x + hand.x + 8 + hand.z * 0.12, y + hand.y - 10 - hand.z * 0.2, 0), 62 + hand.z * 0.05);
      markerShade.alpha = marker.group.visible ? 0.5 / (1 + hand.z * 0.006) : 0;
      stamp.lift = picture.lift;
      stamp.turn = picture.turn;
    };
    return new Promise((resolve) => {
      const timeline = gsap.timeline({ onUpdate: stage.invalidate, onComplete: resolve });
      if (view.level.picture.id === 'paper-plane') {
        const plane = { flight: 0 };
        timeline.call(() => this.sounds.play('whoosh', 1.35), undefined, 0.05)
          .to(plane, { flight: 1, duration: 0.74, ease: 'power1.in',
            onUpdate: () => { popup.takeoff = plane.flight; } }, 0);
      }
      marker.group.visible = true;
      follow();
      timeline.add(gsap.timeline({ onUpdate: follow })
        .call(() => void stage.show(playShot, 0.4, 'power2.out'), undefined, 0)
        .to(picture, { rise: 0, duration: 0.24, ease: 'power2.in', onUpdate: () => (popup.rise = picture.rise) }, 0)
        // It swings in from the side, takes aim and comes down with all its weight.
        .to(hand, { x: 12, y: 20, duration: 0.2, ease: 'power2.out' }, 0.03)
        .to(hand, { z: 330, lean: -0.95, roll: -0.25, duration: 0.2, ease: 'power2.out' }, 0.03)
        .to(hand, { x: 0, y: 0, z: 0, lean: -0.5, roll: -0.12, duration: PRINT - 0.23, ease: 'power3.in' }, 0.23)
        .set(mark, { visible: true }, PRINT)
        .call(() => {
          this.sounds.play('slam');
          buzz('heavy');
          stage.shake = 3;
          stage.kick(0.05, 5, -2);
          ripples.add(mark.position.x, mark.position.y, 6, 150, 0.6);
          const { x, y } = marker.group.position;
          stage.air.puffs.dust(marker.group.position.clone().set(x, y - 14, 0), 122, 13, DUST, 13);
        }, undefined, PRINT)
        .fromTo(marker.group.scale, { x: 1.14, y: 1.14, z: 0.7 }, { x: 1, y: 1, z: 1, duration: 0.14, ease: 'back.out(3)', immediateRender: false }, PRINT)
        .to(hand, { z: 480, x: 330, y: 150, lean: -1.2, roll: -0.8, duration: 0.24, ease: 'power2.in' }, PRINT + 0.12)
        .set(marker.group, { visible: false }, PRINT + 0.36)
        .call(() => this.sounds.play('whoosh'), undefined, FAREWELL)
        // Up it goes, in a wide curve and turning like a leaf.
        .to(picture, { lift: 150, turn: -1, duration: 0.42, ease: 'power1.in' }, FAREWELL)
        .to(group.position, { x: -235, duration: 0.42, ease: 'power2.in' }, FAREWELL)
        .to(group.position, { y: 120, duration: 0.42, ease: 'power3.in' }, FAREWELL)
        .to(group.rotation, { z: 0.62, duration: 0.42, ease: 'power2.in' }, FAREWELL),
      view.level.picture.id === 'paper-plane' ? 0.51 : 0);
    });
  }

  /** Out of sight below the screen, where the graphics chip can already get to know it. */
  hide({ group }: BoardView): void {
    group.position.y = -420;
  }

  /** The first stamp comes up while the name of the game makes room for it, and drops onto the table. */
  rise(view: BoardView): void {
    const { group, stamp } = view;
    this.landing = gsap.timeline({ onUpdate: this.stage.invalidate })
      .fromTo(group.position, { y: -200 }, { y: 0, duration: 0.56, ease: 'power3.out' }, 0.06)
      .fromTo(group.rotation, { z: -0.24 }, { z: 0, duration: 0.7, ease: 'back.out(1.7)' }, 0.06)
      .fromTo(stamp, { turn: -0.7 }, { turn: 0, duration: 0.6, ease: 'power2.out' }, 0.06)
      .fromTo(stamp, { lift: 110 }, { lift: 0, duration: 0.56, ease: 'power2.in' }, 0.06)
      .call(() => this.thud(view, 0.6), undefined, 0.62);
  }

  /** A new stamp sails in from the side and lands on the table. */
  arrive(view: BoardView): void {
    const { group, stamp } = view;
    group.position.set(235, 80, 0);
    group.rotation.z = -0.55;
    stamp.lift = 150;
    stamp.turn = 1.05;
    this.sounds.play('whoosh', 1.2);
    this.landing = gsap.timeline({ onUpdate: this.stage.invalidate })
      .to(group.position, { x: 0, y: 0, duration: ARRIVAL, ease: 'power2.out' }, 0)
      .to(group.rotation, { z: 0, duration: ARRIVAL + 0.12, ease: 'back.out(1.6)' }, 0)
      .to(stamp, { turn: 0, duration: ARRIVAL, ease: 'power2.out' }, 0)
      .to(stamp, { lift: 0, duration: ARRIVAL, ease: 'power2.in' }, 0)
      .call(() => {
        this.sounds.play('button', 0.62);
        buzz('light');
        this.thud(view, 0.6);
      }, undefined, ARRIVAL);
  }

  stop(): void {
    this.story?.kill();
    this.story = null;
    this.running?.kill();
    this.running = null;
    this.sway?.kill();
    this.sway = null;
    this.shine?.kill();
    this.shine = null;
    this.beams.alpha = this.markerShade.alpha = 0;
    this.marker.group.visible = false;
    if (this.jumping) {
      const { stamp } = this.jumping;
      stamp.lift = stamp.turn = 0;
      stamp.size = 1;
      this.jumping = null;
      this.stage.invalidate();
    }
  }

  /** At home the stamp floats in front of the player for a while. Then the phone may rest. */
  float({ stamp }: BoardView): void {
    this.sway?.kill();
    const pose = { turn: 0, tilt: 0, lift: 0 };
    this.sway = gsap.timeline({
      delay: 0.72,
      // It may still be on its way when this is called.
      onStart: () => void (pose.lift = stamp.lift),
      onUpdate: () => {
        stamp.lift = pose.lift;
        this.stage.lookAround(pose.turn, pose.tilt, 0);
      },
    })
      .to(pose, { lift: 13, duration: 0.8, ease: 'back.out(1.6)' }, 0)
      .to(pose, { lift: 6, duration: 1.55, ease: 'sine.inOut', repeat: 7, yoyo: true }, 0.8)
      .to(pose, { turn: 8, tilt: -3, duration: 1.9, ease: 'sine.inOut' }, 0.5)
      .to(pose, { turn: -8, tilt: 3, duration: 3.4, ease: 'sine.inOut', repeat: 2, yoyo: true })
      .to(pose, { turn: 0, tilt: 0, duration: 1.9, ease: 'sine.inOut' });
  }

  /** The stamp has waited long enough: it jumps up and turns over in the air. */
  hop(view: BoardView): void {
    if (this.landing?.isActive()) return;
    // It may still float. The camera comes back to its middle meanwhile.
    this.sway?.kill();
    this.stage.lookAround(0, 0, 0.6);
    const { stamp } = view;
    const pose = { lift: stamp.lift, turn: 0, size: 1 };
    this.jumping = view;
    this.sway = gsap.timeline({
      onUpdate: () => {
        stamp.lift = pose.lift;
        stamp.turn = pose.turn;
        stamp.size = pose.size;
        this.stage.invalidate();
      },
      onComplete: () => {
        stamp.turn = 0;
        this.jumping = null;
      },
    })
      .to(pose, { lift: 0, size: 0.95, duration: 0.16, ease: 'power2.out' }, 0)
      .to(pose, { size: 1, duration: 0.24, ease: 'back.out(3)' }, 0.16)
      .to(pose, { lift: 88, duration: 0.31, ease: 'power2.out' }, 0.16)
      .to(pose, { lift: 0, duration: 0.29, ease: 'power2.in' }, 0.47)
      .to(pose, { turn: Math.PI * 2, duration: 0.6, ease: 'sine.inOut' }, 0.16)
      .call(() => this.thud(view, 0.5), undefined, 0.76)
      .to(pose, { lift: 8, duration: 0.8, ease: 'back.out(1.6)' }, 1.1);
  }

  /** The stamp comes down onto the table, because the player wants to play or looks at something else. */
  land(view: BoardView, seconds: number): void {
    this.sway?.kill();
    if (this.landing?.isActive()) return;
    const { stamp } = view;
    const pose = { lift: stamp.lift, turn: stamp.turn, size: stamp.size };
    this.jumping = null;
    // It may be in the middle of a jump. Then it finishes its turn.
    gsap.to(pose, {
      lift: 0, turn: Math.round(pose.turn / (Math.PI * 2)) * Math.PI * 2, size: 1, duration: seconds * 0.55, ease: 'bounce.out',
      onUpdate: () => {
        stamp.lift = pose.lift;
        stamp.turn = pose.turn;
        stamp.size = pose.size;
        this.stage.invalidate();
      },
      onComplete: () => void (stamp.turn = 0),
    });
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
