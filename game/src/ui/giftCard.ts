import gsap from 'gsap';
import { Vector3 } from 'three';
import { bringBack, sendOff } from '../animations/motion';
import type { Sounds } from '../audio/sounds';
import { buzz } from '../haptics';
import { SKINS, type Gift } from '../rewards';
import { Beads, Light } from '../scene/lights';
import type { Rgb } from '../scene/shading';
import type { Stage } from '../scene/stage';
import { makeTrunk } from '../scene/toys';
import { byId, icon } from './dom';
import { drawRopeSample, SKIN_NAMES } from './ropeSample';
import './giftCard.css';

/** The trunk drops, something inside wants to get out, and the lid flies open. In seconds. */
const DROP = 0.4;
const RATTLE = 0.62;
const OPEN = 1.22;
/** Width of the trunk at its own size, in pixels. */
const TRUNK_WIDTH = 166;
/** The player looks into it a little from above. */
const VIEW = 0.44;
const LID_OPEN = -1.95;
const COINS = 14;
const GOLD: readonly Rgb[] = [[1, 0.8, 0.18], [1, 0.93, 0.6]];
const DUST: readonly Rgb[] = [[1, 0.98, 0.94], [0.8, 0.8, 0.92]];

/** A present: a trunk falls onto the screen, bursts open, and the prize jumps out of it. */
export class GiftCard {
  private readonly stage: Stage;
  private readonly sounds: Sounds;
  private readonly root = byId('gift');
  private readonly prize = byId('gift-prize');
  private readonly title = byId('gift-title');
  private readonly take = byId('gift-take');
  private readonly spot = byId('gift-trunk');
  private readonly trunk = makeTrunk();
  private readonly shadow = new Light('shadow', 0x080a2e, 5);
  private readonly rays = new Light('rays', 0xffdc7a, 7);
  private readonly glow = new Light('glow', 0xffc83a, 8);
  private readonly coins = new Beads(COINS, 38, 2.2);
  /** The pages below, while they make room for the trunk. */
  private aside: Animation[] = [];
  private show: gsap.core.Timeline | null = null;
  private rest: gsap.core.Timeline | null = null;

  constructor(stage: Stage, sounds: Sounds) {
    this.stage = stage;
    this.sounds = sounds;
    stage.air.add(this.shadow, this.rays, this.glow, this.trunk, this.coins);
  }

  /** Reveals a reward that was saved before the animation began. Resolves when the player has taken it. */
  open(gift: Gift): Promise<void> {
    this.fill(gift);
    this.stop();
    bringBack(this.root);
    // The toys are drawn below all pages, so the pages step aside.
    this.aside = [...document.querySelectorAll<HTMLElement>('.screen:not([hidden]):not(#gift), #nav:not([hidden])')]
      .map((page) => page.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }));
    gsap.set([this.title, this.take, this.prize], { clearProps: 'all' });
    this.take.focus({ preventScroll: true });
    const opening = this.unpack();
    this.show = opening;
    return new Promise((resolve) => {
      const listening = new AbortController();
      this.root.addEventListener('click', (event) => {
        // The first tap opens the trunk at once, the next one takes what is inside.
        if (opening.progress() < 1) {
          opening.progress(1);
          return;
        }
        if (!this.take.contains(event.target as Node)) return;
        listening.abort();
        this.close();
        resolve();
      }, { signal: listening.signal });
    });
  }

  private fill(gift: Gift): void {
    const { prize, title } = this;
    if (gift.kind === 'skin') {
      const canvas = document.createElement('canvas');
      drawRopeSample(canvas, gift.skin, 170, 150);
      prize.replaceChildren(canvas);
      title.textContent = SKIN_NAMES[gift.skin];
      const label = document.createElement('small');
      label.textContent = `${SKINS[gift.skin].rarity} rope`;
      title.prepend(label);
    } else {
      prize.innerHTML = icon('bulb');
      title.textContent = `+${gift.count} ${gift.count === 1 ? 'hint' : 'hints'}`;
    }
  }

  private unpack(): gsap.core.Timeline {
    const { stage, sounds, trunk, shadow, rays, glow, prize, title, take } = this;
    const { air } = stage;
    const { left, top, width, height } = this.spot.getBoundingClientRect();
    const place = air.at(left + width / 2, top + height / 2);
    const size = width / air.scale / TRUNK_WIDTH;
    const { position, rotation, scale } = trunk.group;
    // The prize comes out of the trunk, which stands below its place.
    const { top: prizeTop, height: prizeHeight } = prize.getBoundingClientRect();
    const down = top + height * 0.3 - (prizeTop + prizeHeight / 2);
    const mouth = new Vector3(place.x, place.y + 24 * size, 0);
    trunk.group.visible = true;
    trunk.lid.rotation.x = 0;
    scale.setScalar(size);
    rotation.set(VIEW, 0, 0);
    shadow.put(new Vector3(place.x + 10, place.y - 58 * size, 0), 1);
    rays.put(mouth, 1);
    glow.put(mouth, 1);
    const shake = { turn: 0 };

    const line = gsap.timeline({ onUpdate: stage.invalidate, onComplete: () => this.idle() })
      .set([prize, title, take], { opacity: 0 }, 0)
      .fromTo(air, { shade: air.shade }, { shade: 1, duration: 0.25 }, 0)
      .fromTo(position, { x: place.x, y: place.y + 760, z: 140 }, { y: place.y, z: 0, duration: DROP, ease: 'power2.in' }, 0)
      .fromTo(rotation, { y: -0.9, z: 0.34 }, { y: -0.12, z: 0, duration: DROP, ease: 'power1.in' }, 0)
      .fromTo(shadow, { alpha: 0 }, { alpha: 0.72, duration: DROP, ease: 'power2.in' }, 0)
      .fromTo(shadow.mesh.scale, { x: 40 * size, y: 12 * size }, { x: 120 * size, y: 34 * size, duration: DROP, ease: 'power2.in' }, 0)
      .call(() => {
        sounds.play('slam', 1.25);
        buzz('heavy');
        stage.shake = Math.max(stage.shake, 2);
        air.puffs.dust(new Vector3(place.x, place.y - 50 * size, 0), 150 * size, 14, DUST, 15 * size);
      }, undefined, DROP)
      .to(scale, { keyframes: { x: [size * 1.16, size * 0.95, size], y: [size * 0.78, size * 1.08, size] }, duration: 0.3, ease: 'sine.out' }, DROP)
      // Something in there wants to get out, more and more.
      .to(shake, {
        turn: 1, duration: OPEN - RATTLE, ease: 'power1.in',
        onUpdate: () => {
          const wild = shake.turn * Math.min(1, (1 - shake.turn) * 9);
          rotation.z = Math.sin(shake.turn * 46) * 0.12 * wild;
          position.y = place.y + Math.abs(Math.sin(shake.turn * 23)) * 15 * wild;
          trunk.lid.rotation.x = -Math.abs(Math.sin(shake.turn * 23)) * 0.17 * wild;
        },
      }, RATTLE)
      .fromTo(glow, { alpha: 0 }, { alpha: 0.5, duration: OPEN - RATTLE, ease: 'power2.in' }, RATTLE)
      .fromTo(glow.mesh.scale, { x: 70 * size, y: 50 * size }, { x: 120 * size, y: 90 * size, duration: OPEN - RATTLE }, RATTLE);
    for (let i = 0; i < 4; i++) {
      line.call(() => {
        sounds.play('tick', 0.7 + i * 0.12);
        buzz('light');
      }, undefined, RATTLE + 0.1 + i * 0.14);
    }

    line
      .call(() => {
        sounds.play('gift');
        buzz('success');
        stage.shake = Math.max(stage.shake, 1.6);
        const [x, y, z] = air.grain(mouth);
        air.particles.embers(x, y, z + 12, 30, 22, [1, 0.84, 0.3]);
        air.particles.confetti(x, y, 34, [[1, 0.84, 0.3], [1, 0.36, 0.42], [0.25, 0.72, 1], [0.3, 0.85, 0.5], [1, 1, 1]], Math.PI / 2, 0.85);
      }, undefined, OPEN)
      .to(trunk.lid.rotation, { x: LID_OPEN, duration: 0.46, ease: 'back.out(2)' }, OPEN)
      .to(rotation, { x: VIEW + 0.1, z: 0, duration: 0.3, ease: 'back.out(3)' }, OPEN)
      .to(scale, { keyframes: { x: [size * 0.9, size * 1.06, size], y: [size * 1.2, size * 0.95, size] }, duration: 0.42, ease: 'sine.out' }, OPEN)
      .to(glow, { alpha: 0.85, duration: 0.12 }, OPEN)
      .to(glow.mesh.scale, { x: 210 * size, y: 190 * size, duration: 0.5, ease: 'back.out(1.6)' }, OPEN)
      .fromTo(rays, { alpha: 0, phase: 0 }, { alpha: 0.75, phase: 0.18, duration: 0.5, ease: 'none' }, OPEN)
      .fromTo(rays.mesh.scale, { x: 60, y: 60 }, { x: 430, y: 430, duration: 0.6, ease: 'back.out(1.4)' }, OPEN)
      .set(prize, { opacity: 1 }, OPEN + 0.04)
      .fromTo(prize, { y: down, scale: 0.12, rotate: -220 }, { y: 0, scale: 1.12, rotate: 0, duration: 0.62, ease: 'back.out(1.9)' }, OPEN + 0.04)
      .set(title, { opacity: 1 }, OPEN + 0.36)
      .fromTo(title, { scale: 0.3, rotate: -8 }, { scale: 1, rotate: 0, duration: 0.42, ease: 'back.out(2.6)' }, OPEN + 0.36)
      .set(take, { opacity: 1 }, OPEN + 0.56)
      .fromTo(take, { y: 70, scale: 0.7 }, { y: 0, scale: 1, duration: 0.4, ease: 'back.out(2)' }, OPEN + 0.56);
    this.toss(line, mouth, size);
    return line;
  }

  /** Some coins jump out and fall off the screen. */
  private toss(line: gsap.core.Timeline, mouth: Vector3, size: number): void {
    const { coins } = this;
    for (let i = 0; i < COINS; i++) {
      const side = i % 2 ? 1 : -1;
      const pace = { x: side * (50 + Math.random() * 230), y: 620 + Math.random() * 380, z: 140 + Math.random() * 260 };
      const radius = (8 + Math.random() * 6) * size;
      const way = { t: 0 };
      line.to(way, {
        t: 1.25, duration: 1.25, ease: 'none',
        onUpdate: () => {
          const { t } = way;
          coins.mesh.visible = true;
          coins.set(i, mouth.x + pace.x * t, mouth.y + pace.y * t - 1150 * t * t, 10 + pace.z * t, t >= 1.25 ? 0 : radius * Math.min(1, t * 12), GOLD[i % 3 ? 0 : 1]);
        },
      }, OPEN + Math.random() * 0.09);
    }
  }

  /** The open trunk shines and the prize floats above it until the player takes it. */
  private idle(): void {
    const { stage, rays, prize, trunk } = this;
    this.rest = gsap.timeline({ onUpdate: stage.invalidate })
      .to(rays, { phase: '+=6.2832', duration: 26, ease: 'none', repeat: -1 }, 0)
      .to(prize, { y: -9, duration: 1.05, ease: 'sine.inOut', repeat: -1, yoyo: true }, 0)
      .to(trunk.lid.rotation, { x: LID_OPEN + 0.09, duration: 1.05, ease: 'sine.inOut', repeat: -1, yoyo: true }, 0);
  }

  /** The prize flies to the player, the trunk falls off the screen, and whatever was there before comes back. */
  private close(): void {
    this.stop();
    const { stage, trunk, shadow, rays, glow, prize } = this;
    trunk.group.visible = true;
    this.sounds.play('whoosh', 1.3);
    this.show = gsap.timeline({ onUpdate: stage.invalidate, onComplete: () => this.hide() })
      .to([rays, glow, shadow], { alpha: 0, duration: 0.2 }, 0)
      .to(trunk.lid.rotation, { x: 0, duration: 0.16, ease: 'power2.in' }, 0)
      .to(trunk.group.position, { y: '-=760', duration: 0.34, ease: 'back.in(1.4)' }, 0.06)
      .to(trunk.group.rotation, { z: -0.4, duration: 0.34, ease: 'power2.in' }, 0.06)
      .to(stage.air, { shade: 0, duration: 0.28 }, 0.1);
    for (const page of this.aside) {
      page.onfinish = () => page.cancel();
      page.reverse();
    }
    sendOff(this.root, 260, [prize, 'transform', 'translateY(-130px) scale(0)'], [this.title, 'transform', 'scale(0)'], [this.take, 'transform', 'translateY(160px)']);
  }

  private stop(): void {
    this.show?.kill();
    this.rest?.kill();
    this.show = this.rest = null;
  }

  private hide(): void {
    this.stop();
    this.trunk.group.visible = false;
    for (const light of [this.shadow, this.rays, this.glow]) light.alpha = 0;
    this.coins.clear();
    this.stage.air.shade = 0;
    this.stage.invalidate();
  }
}
