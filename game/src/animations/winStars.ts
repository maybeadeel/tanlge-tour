import { Vector3 } from 'three';
import { Beads, Light } from '../scene/lights';
import { ROPE_COLORS } from '../scene/palette';
import { rgb, type Rgb } from '../scene/shading';
import type { Stage } from '../scene/stage';
import { makeStar } from '../scene/toys';

/** From the eye of the player to its place, in seconds. */
const FLIGHT = 0.38;
/** Width of a star at its own size, in pixels. */
const STAR_WIDTH = 66;
export const COINS = 8;
const COIN_FLIGHT = 0.46;
const GOLD: Rgb = [1, 0.79, 0.16];
const CONFETTI = [ROPE_COLORS.red, ROPE_COLORS.yellow, ROPE_COLORS.sky, ROPE_COLORS.green, ROPE_COLORS.pink, 0xffffff].map(rgb);

/** A place on the screen, in pixels. */
export interface Place {
  x: number;
  y: number;
  /** Its width. */
  size: number;
}

/** Golden stars that shoot past the player and hit their places on the win screen, and coins for the way to the gift. */
export class WinStars {
  private readonly stage: Stage;
  private readonly stars = [0, 1, 2].map(() => makeStar());
  private readonly rings = [0, 1, 2].map(() => new Light('ring', 0xffd54a, 50));
  private readonly coins = new Beads(COINS, 42, 2.2);

  constructor(stage: Stage) {
    this.stage = stage;
    stage.air.add(...this.stars, ...this.rings, this.coins);
  }

  /** Star `i` of three hits its place `at` this second of the `line`. */
  shoot(line: gsap.core.Timeline, i: number, place: Place, at: number, lean: number): void {
    const { stage } = this;
    const { air } = stage;
    const star = this.stars[i].group;
    const ring = this.rings[i];
    const goal = air.at(place.x, place.y);
    const start = at - FLIGHT;
    const size = place.size / air.scale / STAR_WIDTH;
    const turns = Math.PI * (i === 1 ? -3 : 3);
    // Its way is written down as it is seen on the screen, so it never leaves it.
    const way = { x: 0, y: 0, z: 0 };
    const follow = () => star.position.copy(air.at(way.x, way.y, way.z));
    line
      .set(star, { visible: true }, start)
      .set(star.scale, { x: size, y: size, z: size }, start)
      .fromTo(way, { x: stage.size.width / 2 + (i - 1) * 90 * air.scale }, { x: place.x, duration: FLIGHT, ease: 'sine.inOut', immediateRender: false }, start)
      .fromTo(way, { y: stage.size.height + 130 * air.scale }, { y: place.y, duration: FLIGHT, ease: 'power2.out', immediateRender: false }, start)
      .fromTo(way, { z: 980 }, { z: 0, duration: FLIGHT, ease: 'power2.in', immediateRender: false, onUpdate: follow }, start)
      .fromTo(star.rotation, { x: -0.9, y: turns, z: -1.2 }, { x: 0, y: 0, z: (-lean * Math.PI) / 180, duration: FLIGHT, ease: 'power1.in', immediateRender: false }, start)
      .set(star, { visible: false }, at)
      .call(() => {
        const [x, y, z] = air.grain(goal);
        air.particles.embers(x, y, z, 15 + i * 3, 9 + i * 4, GOLD);
        for (let k = 0; k < 5; k++) air.particles.sparkle(x, y, z, 13, [1, 0.97, 0.8]);
        stage.shake = Math.max(stage.shake, 0.8 + i * 0.5);
        stage.kick(0.012 + i * 0.009);
        ring.put(goal, 1);
      }, undefined, at)
      .fromTo(ring, { alpha: 0.9, phase: 0.2 }, { alpha: 0, phase: 1, duration: 0.42, ease: 'power1.in', immediateRender: false }, at)
      .fromTo(ring.mesh.scale, { x: 20, y: 20 }, { x: 78 + i * 12, y: 78 + i * 12, duration: 0.42, ease: 'power3.out', immediateRender: false }, at);
  }

  /** Paper shoots up from both lower corners. */
  party(line: gsap.core.Timeline, at: number): void {
    line.call(() => {
      const { air, size: { width, height } } = this.stage;
      for (const side of [-1, 1]) {
        const [x, y] = air.grain(air.at(width / 2 + side * (width / 2 + 12), height * 0.86));
        air.particles.confetti(x, y, 34, CONFETTI, Math.PI / 2 + side * 0.42, 0.95);
      }
    }, undefined, at);
  }

  /** Coins jump out of the picture and roll into the bar, one after the other. */
  pay(line: gsap.core.Timeline, from: Place, to: Place, at: number, onLand: (i: number) => void): number {
    const { air } = this.stage;
    const start = air.at(from.x, from.y);
    const goal = air.at(to.x, to.y);
    const step = 0.065;
    for (let i = 0; i < COINS; i++) {
      const coin = { place: new Vector3(), size: 0 };
      const angle = (i / COINS) * Math.PI * 2 + 0.5;
      const out = start.clone().add(new Vector3(Math.cos(angle) * from.size * 0.5, Math.sin(angle) * from.size * 0.34, 120));
      const show = () => this.coins.set(i, coin.place.x, coin.place.y, coin.place.z, coin.size, GOLD);
      const begin = at + i * step;
      line
        .call(() => void (this.coins.mesh.visible = true), undefined, begin)
        .fromTo(coin.place, { x: start.x, y: start.y, z: 0 }, { x: out.x, y: out.y, z: out.z, duration: COIN_FLIGHT * 0.45, ease: 'power2.out', immediateRender: false, onUpdate: show }, begin)
        .fromTo(coin, { size: 0 }, { size: 10.5, duration: 0.12, immediateRender: false }, begin)
        .to(coin.place, { x: goal.x, duration: COIN_FLIGHT * 0.55, ease: 'power1.in', onUpdate: show }, begin + COIN_FLIGHT * 0.45)
        .to(coin.place, { y: goal.y, z: 0, duration: COIN_FLIGHT * 0.55, ease: 'power2.in' }, begin + COIN_FLIGHT * 0.45)
        .call(() => {
          coin.size = 0;
          show();
          onLand(i);
        }, undefined, begin + COIN_FLIGHT);
    }
    const end = at + (COINS - 1) * step + COIN_FLIGHT;
    line.call(() => this.coins.clear(), undefined, end + 0.01);
    return end;
  }

  hide(): void {
    for (const star of this.stars) star.group.visible = false;
    for (const ring of this.rings) ring.alpha = 0;
    this.coins.clear();
    this.stage.invalidate();
  }
}
