import gsap from 'gsap';
import { Vector3 } from 'three';
import type { Sounds } from '../audio/sounds';
import type { Blow, Power } from '../core/powers';
import { buzz } from '../haptics';
import type { BoardView } from '../scene/boardView';
import { Beads, Light, Lightning } from '../scene/lights';
import { ROPE_COLORS } from '../scene/palette';
import { rgb, type Rgb } from '../scene/shading';
import type { Stage } from '../scene/stage';
import { makeBolt, makeBomb, makeCloud, makeMagnet } from '../scene/toys';
import { byId, safeArea } from '../ui/dom';
import '../ui/show.css';
import type { BoardAnimations } from './boardAnimations';

/** The bomb lands, its fuse burns down, and it bursts. In seconds. */
const LANDING = 0.54;
const BOOM = 1.02;
/** All ropes are thrown away within this time, from the inside out. */
const BLAST = 0.3;
/** Width of the toys at their own size. On its button a toy is as wide as the picture there. */
const BOMB_WIDTH = 82;
const BOLT_WIDTH = 74;
const MAGNET_WIDTH = 100;
const CLOUD = { width: 256, height: 132 };

/** The first bolt, the longest time from one to the next, and all of them together. */
const FIRST_BOLT = 0.68;
const BOLT_STEP = 0.085;
const BOLTS = 0.66;
/** Lightning is seen this long, and takes a new way this often. */
const FLASH = 0.17;
const FLICKER = 0.035;

const FIRST_PULL = 0.74;
const PULL_STEP = 0.075;
const PULLS = 0.62;
/** A rolled up rope needs this long to the magnet. */
const HOP = 0.3;
const MOST_BALLS = 40;

const DUST: readonly Rgb[] = [[1, 0.99, 0.95], [0.86, 0.85, 0.9]];
const FIRE: readonly Rgb[] = [[1, 0.98, 0.86], [1, 0.86, 0.3], [1, 0.52, 0.13], [0.62, 0.3, 0.36], [0.4, 0.36, 0.54]];
const SMOKE: readonly Rgb[] = [[1, 0.66, 0.26], [0.55, 0.45, 0.6], [0.72, 0.7, 0.84]];
const STORM: readonly Rgb[] = [[0.79, 0.84, 1], [0.5, 0.55, 0.94], [0.36, 0.4, 0.78]];

export interface Launch {
  power: Power;
  blow: Blow;
  view: BoardView;
  animations: BoardAnimations;
  /** The picture on the button, in pixels of the screen. The helper jumps out of it. */
  from: { x: number; y: number; size: number };
  onGone: () => void;
  onDone: () => void;
}

type Show = Omit<Launch, 'power' | 'onGone' | 'onDone'>;

/** The big moment of a helper: it jumps from its button onto the board and clears many ropes in one go. */
export class PowerShow {
  private readonly stage: Stage;
  private readonly sounds: Sounds;
  private readonly bombToy = makeBomb();
  private readonly boltToy = makeBolt();
  private readonly cloud = makeCloud();
  private readonly magnetToy = makeMagnet();
  private readonly shadow = new Light('shadow', 0x0b1a4b, 4);
  private readonly target = new Light('target', 0xff4a2b, 6);
  /** Lines of force between the ropes and the magnet. */
  private readonly forces = [0, 1, 2].map(() => new Light('ring', 0xffe9a8, 8));
  private readonly lightning = new Lightning(26);
  private readonly balls = new Beads(MOST_BALLS, 34, 2.8);
  private readonly spark = new Light('glow', 0xff9a1f, 33);
  private readonly ring = new Light('ring', 0xffc21f, 40);
  private readonly glow = new Light('glow', 0xffb02e, 60);
  /** The word of the blast. */
  private readonly root = byId('show');
  private line: gsap.core.Timeline | null = null;
  /** What has to be drawn anew in every picture. */
  private live: (time: number) => void = () => {};
  private readonly spot = new Vector3();

  constructor(stage: Stage, sounds: Sounds) {
    this.stage = stage;
    this.sounds = sounds;
    stage.air.add(
      this.shadow, this.target, ...this.forces, this.lightning, this.bombToy, this.boltToy, this.cloud, this.magnetToy, this.balls,
      this.spark, this.ring, this.glow,
    );
  }

  play({ power, onGone, onDone, ...show }: Launch): void {
    this.stop();
    let left = show.blow.ids.length;
    const gone = () => {
      onGone();
      if (--left === 0) onDone();
    };
    const line = gsap.timeline({
      onUpdate: () => {
        this.live(line.time());
        this.stage.invalidate();
      },
      onComplete: () => this.stop(),
    });
    this.line = line;
    // Whoever looks sees at once which ropes it is about.
    show.animations.focus(...show.blow.ids);
    this[power](line, show, gone);
  }

  stop(): void {
    if (!this.line) return;
    this.line.kill();
    this.line = null;
    this.live = () => {};
    for (const toy of [this.bombToy, this.boltToy, this.cloud, this.magnetToy]) {
      toy.group.visible = false;
      toy.heat = toy.flash = 0;
      toy.group.rotation.set(0, 0, 0);
      toy.group.scale.setScalar(1);
    }
    for (const light of [this.shadow, this.target, ...this.forces, this.spark, this.ring, this.glow]) light.alpha = 0;
    this.balls.clear();
    this.lightning.show([]);
    this.stage.air.shade = 0;
    this.stage.invalidate();
    this.root.replaceChildren();
  }

  /** It falls on the thickest spot, waits a moment too long, and blows the ropes around it away. */
  private bomb(line: gsap.core.Timeline, { blow, view, animations, from }: Show, gone: () => void): void {
    const { stage, sounds, bombToy: toy, target, shadow, ring, glow } = this;
    const { air } = stage;
    const { ids, center, reach } = blow;
    const spot = view.toScene(center!, 6);
    const goal = this.placeOf(spot);
    const start = air.at(from.x, from.y);
    const radius = Math.max(50, ((reach! + 5) * stage.unit) / air.scale);
    const peak = Math.min(air.at(0, safeArea().top + 110).y, Math.max(start.y, goal.y) + 170);
    const { position, rotation, scale } = toy.group;
    const small = from.size / air.scale / BOMB_WIDTH;
    toy.group.visible = true;
    position.copy(start);
    scale.setScalar(small);
    shadow.put(goal.clone().add(new Vector3(14, -24, 0)), 1);
    target.put(goal, radius);

    line
      .fromTo(target.mesh.scale, { x: radius * 1.9, y: radius * 1.9 }, { x: radius, y: radius, duration: 0.34, ease: 'back.out(1.6)' }, 0.08)
      .to(target, { alpha: 1, duration: 0.2 }, 0.08)
      .to(target, { phase: 2.4, duration: BOOM - 0.08, ease: 'power1.in' }, 0.08)
      // The shadow tells where it will come down.
      .fromTo(shadow.mesh.scale, { x: 14, y: 9 }, { x: 60, y: 42, duration: LANDING * 0.6, ease: 'power2.in' }, LANDING * 0.4)
      .to(shadow, { alpha: 0.6, duration: LANDING * 0.6, ease: 'power2.in' }, LANDING * 0.4)
      .call(() => sounds.play('fall'), undefined, 0.06)
      // It flies up towards the player, tumbles over and comes down hard.
      .to(position, { x: goal.x, duration: LANDING, ease: 'sine.inOut' }, 0)
      .to(position, { y: peak, z: 520, duration: LANDING * 0.5, ease: 'power2.out' }, 0)
      .to(position, { y: goal.y, z: 0, duration: LANDING * 0.5, ease: 'power2.in' }, LANDING * 0.5)
      .to(scale, { x: 1.12, y: 1.12, z: 1.12, duration: LANDING * 0.5, ease: 'power2.out' }, 0)
      .fromTo(rotation, { x: -Math.PI * 2, y: 0.9, z: 1.7 }, { x: 0, y: 0, z: -0.1, duration: LANDING, ease: 'sine.out' }, 0)
      .to(scale, { x: 1.34, y: 0.74, z: 1.3, duration: 0.06, ease: 'power1.out' }, LANDING)
      .to(position, { y: goal.y - 10, duration: 0.06, ease: 'power1.out' }, LANDING)
      .to(scale, { x: 1, y: 1, z: 1, duration: 0.16, ease: 'back.out(3.4)' }, LANDING + 0.06)
      .to(position, { y: goal.y, duration: 0.16, ease: 'back.out(3.4)' }, LANDING + 0.06)
      .call(() => {
        sounds.play('clack', 0.55);
        sounds.play('fuse');
        buzz('medium');
        stage.shake = Math.max(stage.shake, 1);
        view.ripples.add(spot.x, spot.y, 3.2, 52, 0.5);
        air.puffs.dust(goal.clone().add(new Vector3(0, -30, 0)), 82, 11, DUST);
        animations.lure(ids, BOOM - LANDING - 0.04);
      }, undefined, LANDING)
      // It swells faster and faster, and trembles.
      .to(scale, { keyframes: { x: [1, 1.1, 1, 1.15, 1.03, 1.42], y: [1, 1.1, 1, 1.15, 1.03, 1.42], z: [1, 1.1, 1, 1.15, 1.03, 1.42] }, duration: BOOM - LANDING - 0.22, ease: 'power1.in' }, LANDING + 0.22)
      .to(toy, { heat: 1, duration: BOOM - LANDING - 0.12, ease: 'power2.in' }, LANDING + 0.1)
      .to(position, { x: goal.x + 3.4, duration: 0.028, repeat: 9, yoyo: true, ease: 'none' }, LANDING + 0.18)
      // Everything leans towards it before it bursts.
      .call(() => view.ripples.add(spot.x, spot.y, -3.8, reach! + 14, 0.34), undefined, BOOM - 0.34)
      .call(() => {
        toy.group.visible = false;
        target.alpha = shadow.alpha = this.spark.alpha = 0;
        this.explode(goal, radius);
        sounds.play('boom');
        buzz('heavy');
        stage.shake = 3.2;
        stage.kick(0.07, 5, 3);
        view.ripples.add(spot.x, spot.y, 9.5, reach! + 74, 0.8);
      }, undefined, BOOM)
      .fromTo(ring, { alpha: 1, phase: 0 }, { alpha: 0, phase: 1, duration: 0.6, ease: 'power2.out', immediateRender: false }, BOOM)
      .fromTo(ring.mesh.scale, { x: radius * 0.3, y: radius * 0.3 }, { x: radius * 2.6, y: radius * 2.6, duration: 0.6, ease: 'power3.out', immediateRender: false }, BOOM)
      .fromTo(glow, { alpha: 1 }, { alpha: 0, duration: 0.36, ease: 'power1.in', immediateRender: false }, BOOM)
      .fromTo(glow.mesh.scale, { x: radius * 0.9, y: radius * 0.9 }, { x: radius * 2, y: radius * 2, duration: 0.36, ease: 'power2.out', immediateRender: false }, BOOM);
    ring.put(goal, 1);
    glow.put(goal, 1);
    this.shout(line, goal);
    ids.forEach((id, i) => {
      line.call(() => animations.blast(id, spot.x, spot.y, gone), undefined, BOOM + 0.02 + (i / ids.length) * BLAST);
    });

    let next = 0;
    this.live = (time) => {
      if (time < next || time >= BOOM) return;
      next = time + 0.024;
      const end = air.space.worldToLocal(toy.tip.getWorldPosition(this.spot));
      this.spark.put(end, 17 + Math.random() * 12).alpha = 0.95;
      const [x, y, z] = air.grain(end);
      air.particles.sparkle(x, y, z, 1.5, [1, 0.93, 0.6]);
      air.particles.embers(x, y, z, 5, 1);
    };
  }

  /** Balls of fire roll out in all directions, turn to smoke and shrink away. */
  private explode(at: Vector3, radius: number): void {
    const { puffs, particles } = this.stage.air;
    for (let i = 0; i < 34; i++) {
      const isSmoke = i > 22;
      const angle = (i / 34) * Math.PI * 2 * 5 + Math.random();
      const pace = radius * (isSmoke ? 4.2 + Math.random() * 1.6 : 0.8 + Math.random() * 3.4);
      puffs.add(at, {
        speed: [Math.cos(angle) * pace, Math.sin(angle) * pace, (Math.random() - 0.2) * radius * 3],
        size: Math.min(46, radius * (isSmoke ? 0.17 : 0.24 + Math.random() * 0.16)), life: isSmoke ? 0.75 + Math.random() * 0.35 : 0.42 + Math.random() * 0.3,
        colors: isSmoke ? SMOKE : FIRE, light: isSmoke ? -1 : -0.75,
      });
    }
    const [x, y, z] = this.stage.air.grain(at);
    particles.embers(x, y, z + 20, radius / 3.4, 30);
  }

  /** The fire is seen first, then the word jumps out of it. */
  private shout(line: gsap.core.Timeline, place: Vector3): void {
    const { x, y } = this.pixelsOf(place);
    this.root.innerHTML = '<b class="boom">Boom!</b>';
    const word = this.root.firstElementChild;
    const size = this.stage.air.scale;
    gsap.set(word, { x, y, xPercent: -50, yPercent: -50, opacity: 0 });
    line
      .fromTo(word, { scale: 0.2 * size, rotation: -30, opacity: 1 }, { scale: size, rotation: -7, duration: 0.3, ease: 'back.out(3.4)', immediateRender: false }, BOOM + 0.11)
      .to(word, { y: y - 34 * size, scale: 0.9 * size, opacity: 0, duration: 0.2, ease: 'power1.in' }, BOOM + 0.62);
  }

  /** The button becomes a storm cloud. Every rope of the colour gets its own bolt. */
  private bolt(line: gsap.core.Timeline, { blow: { ids }, view, animations, from }: Show, gone: () => void): void {
    const { stage, sounds, boltToy, cloud, lightning } = this;
    const { air } = stage;
    const { width } = stage.size;
    const size = Math.min(1.16, (width * 0.76) / air.scale / CLOUD.width);
    const sky = air.at(width / 2, safeArea().top + (84 + (CLOUD.height * size) / 2) * air.scale);
    const start = air.at(from.x, from.y);
    const step = Math.min(BOLT_STEP, BOLTS / ids.length);
    const last = FIRST_BOLT + step * (ids.length - 1);
    const small = from.size / air.scale / BOLT_WIDTH;
    const strikes: { until: number; from: Vector3; to: Vector3; along: Vector3[] }[] = [];
    boltToy.group.visible = true;
    boltToy.group.position.copy(start);
    cloud.group.position.copy(sky);

    line
      .to(air, { shade: 1, duration: 0.36, ease: 'power1.out' }, 0.06)
      .to(boltToy.group.position, { x: sky.x, duration: 0.34, ease: 'power1.in' }, 0)
      .to(boltToy.group.position, { y: sky.y, z: 160, duration: 0.34, ease: 'power2.in' }, 0)
      .fromTo(boltToy.group.scale, { x: small, y: small, z: small }, { x: 1.7, y: 1.7, z: 1.7, duration: 0.34, ease: 'power2.in' }, 0)
      .fromTo(boltToy.group.rotation, { y: 0 }, { y: Math.PI * 4, duration: 0.34, ease: 'none' }, 0)
      .call(() => {
        boltToy.group.visible = false;
        cloud.group.visible = true;
        air.puffs.dust(sky, 170 * size, 12, STORM, 21);
        sounds.play('thunder');
      }, undefined, 0.33)
      .fromTo(cloud.group.scale, { x: 0.2, y: 0.2, z: 0.2 }, { x: size, y: size, z: size, duration: 0.4, ease: 'back.out(2.4)', immediateRender: false }, 0.33)
      .fromTo(cloud.group.rotation, { x: 0.5, y: -0.7 }, { x: 0.1, y: 0.18, duration: 0.6, ease: 'back.out(1.6)' }, 0.33)
      .call(() => animations.lure(ids, 0.3), undefined, 0.36)
      .to(cloud.group.rotation, { y: -0.16, duration: last - FIRST_BOLT + 0.35, ease: 'sine.inOut' }, 0.95)
      .to(cloud.group.position, { x: sky.x + 3.5, duration: 0.04, repeat: Math.ceil((last - FIRST_BOLT + 0.2) / 0.04) | 1, yoyo: true, ease: 'none' }, FIRST_BOLT)
      // It has rained itself out: a last swelling, and it is gone.
      .to(cloud.group.scale, { x: size * 1.12, y: size * 0.86, duration: 0.12, ease: 'power1.out' }, last + 0.32)
      .to(cloud.group.scale, { x: 0.1, y: 0.1, z: 0.1, duration: 0.26, ease: 'power2.in' }, last + 0.44)
      .to(cloud.group.position, { y: sky.y + 60, duration: 0.26, ease: 'power2.in' }, last + 0.44)
      .to(air, { shade: 0, duration: 0.34 }, last + 0.36)
      .call(() => {
        cloud.group.visible = false;
        air.puffs.dust(sky.clone().add(new Vector3(0, 50, 0)), 90, 9, STORM, 13);
      }, undefined, last + 0.68)
      .to({}, { duration: 0.02 }, last + 0.72);
    ids.forEach((id, i) => {
      line.call(() => {
        const goal = view.ropes.pointAt(id, 0.5, this.spot).clone();
        const to = this.placeOf(goal);
        // It comes out of the part of the cloud that is closest.
        const out = new Vector3(sky.x + clamp((to.x - sky.x) * 0.5, CLOUD.width * size * 0.32), sky.y - CLOUD.height * size * 0.22, 0);
        strikes.push({ until: line.time() + FLASH, from: out, to, along: this.along(view, id) });
        sounds.play('zap', 0.9 + (i % 4) * 0.12);
        buzz('light');
        stage.shake = Math.max(stage.shake, 0.7);
        view.ripples.add(goal.x, goal.y, 2.4, 34, 0.4);
        const [x, y, z] = air.grain(to);
        air.particles.embers(x, y, z, 12, 7, [0.62, 0.8, 1]);
        animations.rollUp(id, true, gone);
        const now = line.time();
        line
          .fromTo(cloud, { flash: 0.1 }, { flash: 0, duration: 0.3, ease: 'power1.in', overwrite: 'auto' }, now)
          .fromTo(cloud.group.position, { y: sky.y + 9 }, { y: sky.y, duration: 0.2, ease: 'power2.out', overwrite: 'auto' }, now);
      }, undefined, FIRST_BOLT + i * step);
    });

    let next = 0;
    this.live = (time) => {
      if (time < next) return;
      next = time + FLICKER;
      lightning.show(strikes.filter(({ until }) => until > time).flatMap((strike) => {
        const way = jagged(strike.from, strike.to, 34);
        const fork = way[Math.floor(way.length * 0.5)];
        return [
          { points: way, width: 17 },
          { points: jagged(fork, fork.clone().add(new Vector3(either(46), -34 - Math.random() * 40, 0)), 18), width: 8 },
          { points: strike.along.map((point) => point.clone().add(new Vector3(either(7), either(7), 0))), width: 11 },
        ];
      }));
    };
  }

  /** Some places along a rope, where electricity runs. */
  private along(view: BoardView, id: number): Vector3[] {
    const seen = this.stage.projectPath(view.ropes.shapes[id].points);
    const count = seen.length / 3;
    const step = Math.max(1, Math.floor(count / 13));
    return Array.from({ length: Math.ceil(count / step) }, (_, i) => this.stage.air.at(seen[i * step * 3], seen[i * step * 3 + 1]));
  }

  /** It hangs above the board, and the uppermost ropes roll up and stick to it. */
  private magnet(line: gsap.core.Timeline, { blow: { ids }, view, animations, from }: Show, gone: () => void): void {
    const { stage, sounds, magnetToy: toy, forces, balls } = this;
    const { air } = stage;
    const { width } = stage.size;
    const size = 1.3;
    const sky = air.at(width / 2, safeArea().top + (84 + 64 * size) * air.scale);
    const start = air.at(from.x, from.y);
    const step = Math.min(PULL_STEP, PULLS / ids.length);
    const last = FIRST_PULL + step * (ids.length - 1) + 0.2 + HOP;
    const small = from.size / air.scale / MAGNET_WIDTH;
    const { position, rotation, scale } = toy.group;
    toy.group.visible = true;
    position.copy(start);
    const wide = (view.ropes.ballRadius * stage.unit) / air.scale;
    /** Balls on their way have a place of their own. Caught ones hang on the magnet and swing with it. */
    const caught = ids.map(() => ({ place: new Vector3(), hook: null as Vector3 | null, size: 0, color: rgb(0) }));
    balls.mesh.visible = true;

    line
      .to(air, { shade: 0.62, duration: 0.3 }, 0.1)
      .to(position, { x: sky.x, duration: 0.46, ease: 'power2.out' }, 0)
      .to(position, { y: sky.y, duration: 0.46, ease: 'back.out(1.1)' }, 0)
      .to(position, { keyframes: { z: [0, 250, 0] }, duration: 0.46, ease: 'sine.inOut' }, 0)
      .fromTo(scale, { x: small, y: small, z: small }, { x: size, y: size, z: size, duration: 0.46, ease: 'back.out(1.8)' }, 0)
      .fromTo(rotation, { x: 0.5, y: -Math.PI * 4 }, { x: -0.32, y: 0, duration: 0.56, ease: 'power2.out' }, 0)
      // It swings like something heavy on a string.
      .fromTo(rotation, { z: 0.7 }, { z: 0, duration: 1.1, ease: 'elastic.out(1.1, 0.3)' }, 0.3)
      .call(() => {
        sounds.play('hum');
        buzz('medium');
        animations.lure(ids, FIRST_PULL - 0.4);
        const top = stage.toBoard(width / 2, this.pixelsOf(sky).y);
        view.ripples.add(top.x, top.y, -3, 170, 0.8);
      }, undefined, 0.38)
      .to(position, { keyframes: { y: [sky.y, sky.y - 14, sky.y - 6] }, duration: last - FIRST_PULL, ease: 'sine.inOut' }, FIRST_PULL)
      // Off it goes with everything it has caught.
      .to(position, { y: sky.y - 34, duration: 0.16, ease: 'power2.out' }, last + 0.14)
      .to(position, { y: sky.y + 420, z: 500, duration: 0.34, ease: 'power2.in' }, last + 0.3)
      .to(rotation, { y: Math.PI * 1.5, z: 0.4, duration: 0.42, ease: 'power2.in' }, last + 0.22)
      .to(air, { shade: 0, duration: 0.3 }, last + 0.26);
    ids.forEach((id, i) => {
      line.call(() => animations.rollUp(id, false, (x, y, z) => {
        const ball = caught[i];
        const side = i % 2 === 0 ? -1 : 1;
        const row = i >> 2;
        // They pile up below both ends, two beside each other.
        const hook = new Vector3(side * 31.5 + (i & 2 ? 7.6 : -7.6) + either(1.5), -46 - row * 12.5, 4 + (row % 2) * 5 + either(2));
        ball.place.copy(this.placeOf({ x, y, z }));
        ball.size = wide;
        ball.color = rgb(ROPE_COLORS[view.ropes.shapes[id].color]);
        const now = line.time();
        const goal = hook.clone().multiplyScalar(size).add(position);
        line
          .to(ball.place, { x: goal.x, duration: HOP, ease: 'power1.inOut' }, now)
          .to(ball.place, { y: goal.y, duration: HOP, ease: 'power3.in' }, now)
          .to(ball.place, { keyframes: { z: [0, 190, 0] }, duration: HOP, ease: 'sine.inOut' }, now)
          .to(ball, { keyframes: { size: [wide, wide * 1.7, 12.5] }, duration: HOP, ease: 'none' }, now)
          .call(() => {
            ball.hook = hook;
            sounds.play('clack', 0.85 + i * 0.055);
            buzz('light');
            const [a, b, c] = air.grain(goal);
            air.particles.embers(a, b, c + 8, 7, 4, [1, 0.95, 0.75]);
            gone();
          }, undefined, now + HOP)
          .fromTo(ball, { size: 16.5 }, { size: 12.5, duration: 0.2, ease: 'back.out(3)', immediateRender: false }, now + HOP + 0.01)
          .fromTo(rotation, { z: side * -0.13 }, { z: 0, duration: 0.34, ease: 'elastic.out(1.2, 0.35)', immediateRender: false, overwrite: 'auto' }, now + HOP);
      }), undefined, FIRST_PULL + i * step);
    });

    this.live = (time) => {
      toy.group.updateMatrix();
      caught.forEach(({ place, hook, size: radius, color }, i) => {
        const { x, y, z } = hook ? this.spot.copy(hook).applyMatrix4(toy.group.matrix) : place;
        balls.set(i, x, y, z, radius, color);
      });
      forces.forEach((force, i) => {
        // Rings run up to the poles and become narrow.
        const t = (time * 1.7 + i / 3) % 1;
        const isOn = time > 0.42 && time < last;
        force.put(this.spot.set(position.x, position.y - 270 + t * 205, 0), 128 - t * 78);
        force.mesh.scale.y *= 0.3;
        force.phase = 0.55 + t * 0.3;
        force.alpha = isOn ? Math.sin(t * Math.PI) * 0.85 : 0;
      });
    };
  }

  /** Where a place on the board is among the toys. */
  private placeOf({ x, y, z }: { x: number; y: number; z: number }): Vector3 {
    const seen = this.stage.toScreen(x, y, z);
    return this.stage.air.at(seen.x, seen.y);
  }

  /** And where a toy is on the screen. */
  private pixelsOf({ x, y }: Vector3): { x: number; y: number } {
    const { width, height } = this.stage.size;
    const { scale } = this.stage.air;
    return { x: width / 2 + x * scale, y: height / 2 - y * scale };
  }
}

const clamp = (value: number, most: number): number => Math.min(most, Math.max(-most, value));
const either = (reach: number): number => (Math.random() - 0.5) * 2 * reach;

/** The way of a bolt. It hits its goal exactly. */
function jagged(from: Vector3, to: Vector3, stride: number): Vector3[] {
  const [wayX, wayY] = [to.x - from.x, to.y - from.y];
  const length = Math.hypot(wayX, wayY) || 1;
  const count = Math.max(3, Math.round(length / stride));
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    const off = i === 0 || i === count ? 0 : either(stride * 0.42) + (i % 2 ? stride * 0.24 : -stride * 0.24);
    return new Vector3(from.x + wayX * t - (wayY / length) * off, from.y + wayY * t + (wayX / length) * off, 0);
  });
}
