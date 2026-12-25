import gsap from 'gsap';
import { Group, type Vector3 } from 'three';
import { arc, box, circle, join, line, ribbon, shape, type Path } from '../core/geometry';
import { print, sheet, type PictureLayer } from '../core/picture';
import { Cutouts } from './cutouts';

/** Lock and key of a pair have the same metal. */
const METALS = [
  { face: '#ffc531', dark: '#c77700', hole: '#6b3400' },
  { face: '#5b8dff', dark: '#2a4fc4', hole: '#13235e' },
];
const PAPER = '#fffdf7';
/** The shapes are drawn around the middle of a picture sheet, which is the origin of the scene. */
const X = 50;
const Y = 70;

const cut = (...layers: PictureLayer[][]): Cutouts => {
  const cutouts = new Cutouts(layers.flat(), 1);
  cutouts.renderOrder = 6;
  return cutouts;
};

/** A padlock on one rope and its key on another. */
export class LockAndKey {
  readonly lock = new Group();
  readonly key = new Group();
  private readonly shackle: Cutouts;
  private readonly parts: Cutouts[];
  /** The lock was torn off together with its rope, so its key has nothing left to open. */
  isSmashed = false;
  /** The way in which lock and key leave. */
  private leaving: gsap.core.Timeline | null = null;

  constructor(pair: number) {
    const { face, dark, hole } = METALS[pair % METALS.length];
    const bow: Path = join(line(0, [X - 3.7, Y + 1], [X - 3.7, Y - 4]), arc(X, Y - 4, 3.7, 180, 360), line(0, [X + 3.7, Y - 4], [X + 3.7, Y + 1]));
    this.shackle = cut(sheet(0.4, PAPER, ribbon(bow, 5)), sheet(1, dark, ribbon(bow, 2.5)));
    const body = cut(
      sheet(0.8, PAPER, box(X - 7.7, Y - 2.7, 15.4, 13.4, 3.6)),
      sheet(1.5, face, box(X - 6.2, Y - 1.2, 12.4, 10.4, 2.4)),
      print(1.52, dark, box(X - 6.2, Y + 6.8, 12.4, 2.4, 1.2)),
      print(1.6, hole, circle(X, Y + 2.7, 1.75), shape(0.2, [X - 0.7, Y + 3], [X + 0.7, Y + 3], [X + 1.2, Y + 6.4], [X - 1.2, Y + 6.4])),
    );
    const shaft = line(0, [X - 1, Y], [X + 9, Y]);
    const key = cut(
      sheet(0.8, PAPER, circle(X - 4.6, Y, 5.6), ribbon(shaft, 5.2), box(X + 3, Y - 1, 7.4, 5.6, 1.4)),
      sheet(1.5, face, ribbon(circle(X - 4.6, Y, 2.9), 2.5), ribbon(shaft, 2.3), box(X + 4, Y, 1.9, 3.4, 0.4), box(X + 7.2, Y, 1.9, 3.4, 0.4)),
    );
    this.parts = [this.shackle, body, key];
    this.lock.add(this.shackle.group, body.group);
    this.key.add(key.group);
    this.key.rotation.z = 0.45;
  }

  place(lockAt: Vector3, keyAt: Vector3): void {
    this.rest();
    this.lock.position.set(lockAt.x, lockAt.y + 3, lockAt.z + 1.5);
    this.key.position.set(keyAt.x, keyAt.y, keyAt.z + 1.5);
    this.isSmashed = false;
    this.shackle.group.position.y = 0;
    this.lock.rotation.z = 0;
    this.key.rotation.z = 0.45;
    for (const group of [this.lock, this.key]) {
      group.scale.setScalar(1);
      group.visible = true;
    }
  }

  private rest(): void {
    this.leaving?.kill();
    this.leaving = null;
    gsap.killTweensOf([this.lock.position, this.lock.scale, this.lock.rotation, this.key.position, this.key.scale, this.key.rotation, this.shackle.group.position]);
  }

  dispose(): void {
    for (const part of this.parts) part.dispose();
    this.lock.removeFromParent();
    this.key.removeFromParent();
  }

  /** The key flies to the lock, the bow springs open and both are gone. */
  open(onFrame: () => void, onOpen: () => void): void {
    const done = () => {
      this.lock.visible = this.key.visible = false;
      onFrame();
    };
    const { x, y, z } = this.lock.position;
    this.leaving = gsap.timeline({ onUpdate: onFrame, onComplete: done })
      .to(this.key.position, { x, y: y - 3, duration: 0.42, ease: 'power2.inOut' }, 0)
      .to(this.key.position, { keyframes: { z: [this.key.position.z, z + 26, z + 5] }, duration: 0.42, ease: 'sine.inOut' }, 0)
      .to(this.key.scale, { keyframes: { x: [1, 1.5, 1], y: [1, 1.5, 1] }, duration: 0.42 }, 0)
      .to(this.key.rotation, { z: Math.PI / 2, duration: 0.42 }, 0)
      .to(this.key.scale, { x: 0.01, y: 0.01, duration: 0.1 }, 0.44)
      .call(onOpen, undefined, 0.46)
      .to(this.shackle.group.position, { y: 4.5, duration: 0.18, ease: 'back.out(4)' }, 0.46)
      .to(this.lock.scale, { keyframes: { x: [1, 1.35, 0.01], y: [1, 1.35, 0.01] }, duration: 0.42, ease: 'power1.in' }, 0.54)
      .to(this.lock.rotation, { z: -0.5, duration: 0.42 }, 0.54);
  }

  /** Both burst. Nobody needs the key any more. */
  smash(onFrame: () => void): void {
    this.rest();
    this.isSmashed = true;
    const signs = [this.lock, this.key].filter((sign) => sign.visible);
    const done = () => {
      this.lock.visible = this.key.visible = false;
      onFrame();
    };
    if (signs.length === 0) {
      done();
      return;
    }
    this.leaving = gsap.timeline({ onUpdate: onFrame, onComplete: done })
      .to(signs.map((sign) => sign.scale), { keyframes: { x: [1, 1.45, 0.01], y: [1, 1.45, 0.01] }, duration: 0.3, ease: 'power1.in' }, 0)
      .to(signs.map((sign) => sign.rotation), { z: '+=1.2', duration: 0.3 }, 0);
  }

  /** Shows what is missing when the player taps a locked rope. */
  wiggle(onFrame: () => void): void {
    gsap.fromTo(this.lock.rotation, { z: 0 }, { keyframes: { z: [0, 0.35, -0.35, 0.22, -0.2, 0] }, duration: 0.5, ease: 'none', onUpdate: onFrame });
    gsap.fromTo(this.key.scale, { x: 1, y: 1 }, { keyframes: { x: [1, 1.5, 1, 1.3, 1], y: [1, 1.5, 1, 1.3, 1] }, duration: 0.8, ease: 'sine.inOut', onUpdate: onFrame });
  }
}
