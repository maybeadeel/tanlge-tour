import gsap from 'gsap';
import { LETTER_NOTES, OPENING } from '../audio/openingScore';
import type { Sounds } from '../audio/sounds';
import { buzz } from '../haptics';
import type { Desk } from '../scene/desk';
import { LOGO_HEIGHT, LOGO_MIDDLE_Y, LOGO_WIDTH, type Logo } from '../scene/logo';
import { ROPE_COLORS } from '../scene/palette';
import type { Particles } from '../scene/particles';
import { rgb, type Rgb } from '../scene/shading';
import { nameShot } from '../scene/shots';
import type { Stage } from '../scene/stage';
import { byId } from '../ui/dom';
import '../ui/opening.css';
import { JET_LENGTH, type Flight, type Jet } from './jet';
import { poseAt, type Pose, type Stop } from './route';

const { takeOff, music, landing, shine, end } = OPENING;
/** The music is this loud while the name comes in, then it fades to what the player has chosen. 1 is the recording. */
const SHOW_VOLUME = 0.5;
/** A letter pops up this far behind the plane, in picture units. */
const AHEAD = 11;
/** Seconds that a letter needs to grow. It has its full size when its note sounds. */
const EARLY = 0.08;
/** Seconds in which the light runs from the left to the right end of the name. */
const SHINE = 0.24;
/** Width of the flat plane in the first picture, as in opening.css and in phone/App.tsx. */
const FLAT = 52;
/** How large and how high the jet flies while it brings the letters. */
const SIZE = 0.74;
const HEIGHT = 80;
/** Seconds in which it comes down behind the last letter. */
const DESCENT = 0.34;
const CLOUDS: readonly Rgb[] = [[1, 1, 1], [0.86, 0.95, 0.97]];

/**
 * The start of the game. A flat plane waits while the game loads. It turns into a toy jet, takes off, and comes back
 * with the name: on every beat of the song one letter pops up behind it. Afterwards the name lies above the first stamp.
 */
export class Opening {
  private readonly stage: Stage;
  private readonly logo: Logo;
  private readonly desk: Desk;
  private readonly particles: Particles;
  private readonly sounds: Sounds;
  private readonly jet: Jet;
  /** The flat plane. */
  private readonly root = byId('opening');
  private readonly plane = this.root.querySelector('svg')!;
  /** Where the jet has been seen last. */
  private pose: Pose = { x: 0, y: 0, turn: 0 };
  private look: Flight = { size: 0, height: 0 };
  private finish: ((isSkipped: boolean) => void) | null = null;

  constructor(stage: Stage, logo: Logo, desk: Desk, particles: Particles, sounds: Sounds, jet: Jet) {
    this.stage = stage;
    this.logo = logo;
    this.desk = desk;
    this.particles = particles;
    this.sounds = sounds;
    this.jet = jet;
  }

  /** The first picture: the same plane on the same plain colour as in the loading picture of the phone app. */
  prepare(): void {
    this.stage.show(nameShot);
    this.desk.open(0, 0);
    this.logo.group.visible = true;
    for (const { sticker, ropes } of this.logo.letters) {
      sticker.scale.setScalar(0.001);
      for (const rope of ropes) rope.to = 0;
    }
    this.logo.ropes.update();
    this.root.hidden = false;
    this.pose = { x: this.stage.size.width / 2, y: this.stage.size.height / 2, turn: 0 };
    this.look = { size: FLAT / JET_LENGTH / this.stage.air.scale, height: 0 };
    gsap.set(this.plane, { x: this.pose.x, y: this.pose.y });
  }

  /** Resolves when the player has seen the name, or has tapped to go on. */
  async play(): Promise<void> {
    const { sounds } = this;
    await Promise.all([sounds.ready('opening'), sounds.music.ready()]);
    const story = this.story();
    const draw = () => {
      this.logo.ropes.update();
      this.stage.invalidate();
    };
    await new Promise<void>((resolve) => {
      // The song does not wait for slow pictures, so the pictures follow the clock.
      let start = performance.now() / 1000;
      const cue = music - sounds.delay;
      let isPlaying = false;
      const tick = () => {
        let time = performance.now() / 1000 - start;
        if (!isPlaying && time >= cue) {
          isPlaying = true;
          // This picture is a blink too late. From now on both keep the same time.
          start += time - cue;
          time = cue;
          sounds.play('opening');
          // Whoever has turned off the sounds does not want a loud start either.
          sounds.music.begin(sounds.muted ? 0 : SHOW_VOLUME);
        }
        story.time(Math.min(story.duration(), time));
        draw();
        if (story.progress() === 1) this.finish?.(false);
      };
      this.finish = (isSkipped) => {
        this.finish = null;
        gsap.ticker.remove(tick);
        if (!isPlaying) sounds.music.begin();
        sounds.music.settle(isSkipped ? 0.3 : 1.6);
        // Everything in its place, without the bursts on the way. The jet leaves from where it is now.
        story.progress(1, true);
        this.root.hidden = true;
        this.logo.size = 1;
        draw();
        resolve();
      };
      gsap.ticker.add(tick, false, true);
    });
  }

  /** The player does not want to wait. */
  skip(): void {
    if (!this.finish) return;
    this.sounds.hush('opening');
    this.finish(true);
  }

  /** The jet flies on and the table turns to the country where the player is. */
  leave(): void {
    const away = { home: 0 };
    const show = () => {
      this.desk.open(1, away.home);
      this.stage.invalidate();
    };
    const { pose, look } = this;
    const plane = { ...pose, ...look, lean: 0 };
    const fly = () => this.jet.place(plane, plane.lean, plane);
    this.sounds.play('whoosh', 1.15);
    const { scale } = this.stage.air;
    gsap.timeline({ onComplete: () => this.jet.hide() })
      .to(plane, { x: `-=${9 * scale}`, y: `+=${6 * scale}`, duration: 0.12, ease: 'power1.out', onUpdate: fly }, 0)
      // It pulls up towards the player, rolls over once and is gone.
      .to(plane, { x: `+=${330 * scale}`, y: `-=${330 * scale}`, turn: -48, height: 420, size: SIZE * 1.3, duration: 0.5, ease: 'power2.in', onUpdate: fly }, 0.12)
      .to(plane, { lean: -360, duration: 0.42, ease: 'power1.in' }, 0.16)
      .to(away, { home: 1, duration: 0.65, ease: 'power1.inOut', onUpdate: show }, 0);
  }

  private story(): gsap.core.Timeline {
    const { width, height } = this.stage.size;
    const flights = this.flights();
    const sky = { light: 0 };
    const name = { size: 1 };
    const plane = { ...this.pose, ...this.look, lean: 0 };
    const fly = () => this.show(plane, plane.lean, plane);
    // It is there from the beginning, below the flat one.
    fly();
    const resize = () => {
      this.logo.size = name.size;
    };
    const story = gsap.timeline({ paused: true })
      .to(sky, { light: 1, duration: 0.6, ease: 'power1.inOut', onUpdate: () => this.desk.open(sky.light, 0) }, 0.12)
      .call(() => this.sounds.play('whoosh'), undefined, takeOff - 0.08)
      // The flat plane fades away on top of the toy, which has the same place and size.
      .to(this.plane, { opacity: 0, duration: 0.14, ease: 'none' }, 0.02)
      // A short run-up, and it is gone.
      .to(plane, { x: width / 2 - 15, duration: 0.14, ease: 'power1.out', onUpdate: fly }, takeOff - 0.14)
      .to(plane, { x: width + 70, y: height / 2 - 60, turn: -14, lean: -34, size: 1.1, height: 190, duration: flights[0][0].at - takeOff - 0.01, ease: 'power2.in', onUpdate: fly }, takeOff);

    for (const stops of flights) {
      const [first, last] = [stops[0].at, stops[stops.length - 1].at];
      const clock = { time: first };
      const look = (): Flight => ({ size: SIZE, height: HEIGHT * Math.min(1, Math.max(0, (landing - clock.time) / DESCENT)) });
      story.to(clock, {
        time: last, duration: last - first, ease: 'none',
        onUpdate: () => {
          this.jet.show(stops, clock.time, look());
          this.pose = poseAt(stops, clock.time);
          this.look = look();
        },
      }, first);
    }

    this.logo.letters.forEach((letter, i) => {
      const { sticker, ropes, color } = letter;
      const { x, y } = this.logo.placeOf(letter);
      const [at] = LETTER_NOTES[i];
      const side = i % 2 === 0 ? 1 : -1;
      story
        // The paper springs open, and the ropes fall onto it like plucked strings.
        .to(sticker.scale, { x: 1, y: 1, z: 1, duration: 0.42, ease: 'back.out(3)' }, at - EARLY)
        .fromTo(sticker.rotation, { z: side * 0.5 }, { z: 0, duration: 0.5, ease: 'back.out(2.6)' }, at - EARLY)
        .fromTo(ropes, { to: 0 }, { to: 1, duration: 0.2, stagger: 0.05, ease: 'power2.out' }, at - EARLY)
        .fromTo(ropes, { lift: 24, thickness: 1.7, flash: 0.9 }, { lift: 0, thickness: 1, flash: 0, duration: 0.38, ease: 'bounce.out' }, at - EARLY)
        .fromTo(ropes, { swing: side * 2.6 }, { swing: 0, duration: 0.7, ease: 'elastic.out(1.2, 0.26)' }, at)
        .call(() => {
          this.particles.burst(x, y, 3, rgb(ROPE_COLORS[color]), 0.72);
          // Every letter lands with some weight: those before it feel it.
          this.logo.ripple(letter, 2.2, 74);
          this.stage.kick(0.007 + i * 0.0012);
          buzz('light');
        }, undefined, at)
        // The whole name nods to the beat.
        .fromTo(name, { size: 1.024 }, { size: 1, duration: 0.17, ease: 'power1.out', immediateRender: false, onUpdate: resize }, at)
        // In the end, light runs over it.
        .to(ropes, { keyframes: { flash: [0, 0.6, 0] }, duration: 0.2, ease: 'none' }, shine + (x / LOGO_WIDTH + 0.4) * SHINE);
    });

    return story
      .call(() => {
        buzz('medium');
        this.stage.air.puffs.dust(this.stage.air.at(this.pose.x, this.pose.y + 12), 46, 8, CLOUDS, 8);
      }, undefined, landing)
      .to(name, { size: 1.07, duration: 0.09, ease: 'power2.out', onUpdate: resize }, shine)
      .to(name, { size: 1, duration: 0.34, ease: 'back.out(2.6)', onUpdate: resize }, shine + 0.09)
      .call(() => this.celebrate(), undefined, shine)
      .to({}, { duration: 0.01 }, end - 0.01);
  }

  private celebrate(): void {
    buzz('success');
    this.stage.kick(0.05, 4);
    this.logo.ripple(this.logo.letters[2], 4.5, 150);
    const colors = this.logo.letters.map(({ color }) => rgb(ROPE_COLORS[color]));
    for (const side of [-1, 1]) {
      this.particles.confetti(side * LOGO_WIDTH * 0.42, LOGO_MIDDLE_Y - LOGO_HEIGHT * 0.72, 26, colors, Math.PI / 2 + side * 0.12, 0.85);
    }
    for (let i = 0; i < 18; i++) {
      this.particles.sparkle((Math.random() - 0.5) * LOGO_WIDTH, LOGO_MIDDLE_Y + (Math.random() - 0.5) * LOGO_HEIGHT * 1.2, 6, 5, [1, 0.97, 0.8]);
    }
  }

  /** One flight along every word. The last one ends in the free corner behind the last letter. */
  private flights(): Stop[][] {
    const { letters } = this.logo;
    const { width } = this.stage.size;
    const corner = this.stage.toScreen(0.475 * LOGO_WIDTH, LOGO_MIDDLE_Y - 0.36 * LOGO_HEIGHT, 0);
    return [...new Set(letters.map(({ word }) => word))].map((word, row, words): Stop[] => {
      const stops = letters.flatMap((letter, i): Stop[] => {
        if (letter.word !== word) return [];
        const { x, y } = this.logo.placeOf(letter);
        // Not dead straight, or it would look like a train.
        return [{ at: LETTER_NOTES[i][0], ...this.stage.toScreen(x + AHEAD, y + (i % 2 === 0 ? 1.6 : -1.6), 0) }];
      });
      const [first, last] = [stops[0], stops[stops.length - 1]];
      const isLast = row === words.length - 1;
      return [
        { at: first.at - 0.21, x: -44, y: first.y + 26 },
        ...stops,
        ...(isLast ? [
          { at: landing - 0.19, x: corner.x - 12, y: corner.y + 17 },
          { at: landing, ...corner, brakes: true },
        ] : [{ at: last.at + 0.32, x: width + 60, y: last.y - 34 }]),
      ];
    });
  }

  private show(pose: Pose, lean: number, look: Flight): void {
    this.jet.place(pose, lean, look);
    this.pose = { x: pose.x, y: pose.y, turn: pose.turn };
    this.look = { size: look.size, height: look.height };
  }
}
