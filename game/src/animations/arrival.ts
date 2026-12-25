import gsap from 'gsap';
import type { Sounds } from '../audio/sounds';
import { buzz } from '../haptics';
import type { Country } from '../levels/countries';
import { Beads } from '../scene/lights';
import { rgb, type Rgb } from '../scene/shading';
import { Sheet } from '../scene/sheet';
import type { Stage } from '../scene/stage';
import { byId } from '../ui/dom';
import '../ui/arrival.css';
import type { Jet } from './jet';

/** The jet pulls the new sky over the screen, and later on out of it. In seconds. */
const COVER = 0.52;
const UNCOVER = 0.5;
/** The sky is seen for at least this long after it has covered everything. A tap shortens it. */
const GREETING = 1.15;
/** Pixels per second at which the sky goes by. */
const BREEZE = 340;
const STORM = 1700;
const SIZE = 1.5;
/** The balls of a cloud: place and radius, in pixels. */
const HEAP: readonly (readonly [x: number, y: number, z: number, radius: number])[] = [
  [-66, -10, -6, 22], [-34, 8, 0, 36], [10, 18, -4, 45], [54, 4, 0, 33], [86, -10, -8, 20], [-10, -12, 18, 32], [34, -14, 16, 28],
];
const TRAIL: readonly Rgb[] = [[1, 1, 1], [0.94, 0.97, 1]];

interface Cloud {
  x: number;
  y: number;
  z: number;
  size: number;
  /** 1 goes by as fast as the wind. */
  pace: number;
}

/** Clouds go by in front of the jet and behind it. */
class Clouds {
  private readonly beads: Beads;
  private readonly flock: Cloud[];

  constructor(order: number, flock: readonly Cloud[]) {
    this.beads = new Beads(flock.length * HEAP.length, order);
    this.flock = flock.map((cloud) => ({ ...cloud }));
  }

  get mesh() {
    return this.beads.mesh;
  }

  /** `reach` is where they come in on the right. `swell` lets them grow and shrink. */
  drift(way: number, reach: number, swell: number, color: Rgb): void {
    this.beads.mesh.visible = true;
    this.flock.forEach((cloud, c) => {
      cloud.x -= way * cloud.pace;
      const far = reach + 100 * cloud.size;
      if (cloud.x < -far) cloud.x += far * 2;
      const size = cloud.size * swell;
      HEAP.forEach(([x, y, z, radius], i) => this.beads.set(
        c * HEAP.length + i, cloud.x + x * size, cloud.y + y * size, cloud.z + z * size, radius * size, color, -0.55,
      ));
    });
  }

  hide(): void {
    this.beads.clear();
  }
}

/** The way to another country: a jet pulls its sky over the screen, the player reads the greeting, and the new board lies there. */
export class Arrival {
  private readonly stage: Stage;
  private readonly sounds: Sounds;
  private readonly jet: Jet;
  private readonly sheet = new Sheet(-9);
  private readonly root = byId('arrival');
  private readonly label = this.root.firstElementChild as HTMLElement;
  private readonly word = byId('arrival-word');
  private readonly name = byId('arrival-name');
  private readonly far = new Clouds(8, [
    { x: 420, y: 250, z: -320, size: 0.72, pace: 0.42 }, { x: 760, y: -40, z: -420, size: 0.6, pace: 0.34 },
    { x: 560, y: -270, z: -300, size: 0.8, pace: 0.46 }, { x: 980, y: 120, z: -360, size: 0.66, pace: 0.38 },
  ]);
  private readonly near = new Clouds(37, [
    { x: 620, y: 340, z: 130, size: 1.25, pace: 1.7 }, { x: 1180, y: -330, z: 160, size: 1.4, pace: 1.9 },
  ]);

  constructor(stage: Stage, sounds: Sounds, jet: Jet) {
    this.stage = stage;
    this.sounds = sounds;
    this.jet = jet;
    stage.air.add(this.sheet, this.far, this.near);
  }

  /**
   * `change` swaps the boards while everything is covered. Resolves when the sky opens again, so the new board can
   * begin while the last of the sky is still leaving.
   */
  async sweep(country: Country, change: () => Promise<void>): Promise<void> {
    const { stage, sheet, sounds, root, label } = this;
    const { air } = stage;
    const { width, height } = stage.size;
    const unit = air.scale;
    this.fill(country);
    root.hidden = false;
    root.style.pointerEvents = '';
    sheet.show(country.table, width, height, unit);
    const { top } = label.getBoundingClientRect();
    /** The jet flies on the spot, a little above the greeting. The sky rushes by. */
    const plane = { x: -90 * unit, y: height * 0.68, turn: -26, lean: -46, size: 2.1, swell: 1 };
    const wind = { pace: STORM };
    let time = 0;
    let smoke = 0;
    const [red, green, blue] = rgb(country.table.base);
    const haze: Rgb = [0.62 + red * 0.38, 0.62 + green * 0.38, 0.62 + blue * 0.38];
    const fly = (seconds: number): boolean => {
      time += seconds;
      const way = wind.pace * seconds;
      sheet.wind += way * 0.6 * unit;
      const reach = width / unit / 2 + 60;
      this.far.drift(way, reach * 1.2, plane.swell, haze);
      this.near.drift(way, reach, plane.swell, [1, 1, 1]);
      const pose = { x: plane.x + Math.sin(time * 1.9) * 7 * unit, y: plane.y + Math.sin(time * 2.7) * 8 * unit, turn: plane.turn + Math.sin(time * 2.7 + 1.2) * 4 };
      this.jet.place(pose, plane.lean + Math.sin(time * 1.9) * 9, { size: plane.size, height: 150, puffs: false });
      // The clouds of its trail stay behind in the wind.
      for (smoke += seconds; smoke > 0.045; smoke -= 0.045) {
        const angle = (pose.turn * Math.PI) / 180;
        const tail = 48 * plane.size * unit;
        air.puffs.add(air.at(pose.x - Math.cos(angle) * tail, pose.y - Math.sin(angle) * tail, 110), {
          speed: [-900 - Math.random() * 200, (Math.random() - 0.5) * 60, 0], size: (5 + Math.random() * 4) * plane.size, life: 0.6 + Math.random() * 0.2, colors: TRAIL,
        });
      }
      return true;
    };
    stage.updaters.add(fly);

    // Whatever lies above the board is covered, too: it is cut off along the edge of the sky.
    const pages = [...document.querySelectorAll<HTMLElement>('.screen:not([hidden])')];
    const cutPages = () => {
      const [upper, lower] = [sheet.lead, sheet.lead - sheet.slant];
      for (const page of pages) page.style.clipPath = `polygon(${upper}px 0, 200% 0, 200% 100%, ${lower}px 100%)`;
    };
    sounds.play('whoosh', 0.8);
    gsap.killTweensOf([label, ...this.word.children, this.name]);
    gsap.timeline()
      .to(plane, { x: width / 2 + 6 * unit, y: top - 78 * unit, turn: -7, lean: 0, size: SIZE, duration: 0.8, ease: 'back.out(1.3)' }, 0)
      .to(wind, { pace: BREEZE, duration: 1.1, ease: 'power2.out' }, 0)
      // The greeting comes along behind the jet as if it were towed.
      .fromTo(label, { x: -width * 1.1, y: 90, rotate: -17, scale: 0.8 }, { x: 0, y: 0, rotate: -3, scale: 1, duration: 0.66, ease: 'back.out(1.5)' }, 0.18)
      .fromTo(this.word.children, { y: 34, scale: 0.2, rotate: -26 }, { y: 0, scale: 1, rotate: 0, duration: 0.46, ease: 'back.out(2.6)', stagger: 0.035 }, 0.36)
      .fromTo(this.name, { letterSpacing: '0.9em', opacity: 0 }, { letterSpacing: '0.24em', opacity: 1, duration: 0.5, ease: 'power3.out' }, 0.5)
      .call(() => buzz('light'), undefined, 0.5)
      .to(this.word.children, { keyframes: { y: [0, -12, 0] }, duration: 0.4, ease: 'sine.inOut', stagger: 0.045 }, 1.05);
    await gsap.to(sheet, { lead: sheet.end, duration: COVER, ease: 'power2.inOut', onUpdate: cutPages });

    air.isOpaque = true;
    const greeting = new Promise<void>((resolve) => {
      setTimeout(resolve, GREETING * 1000);
      root.addEventListener('pointerdown', () => resolve(), { once: true });
    });
    await Promise.all([change().then(() => {
      // The new board is drawn below the sky already, so the graphics chip knows it before anybody sees it.
      air.isOpaque = false;
      for (const page of pages) page.style.clipPath = '';
    }), greeting]);

    sounds.play('whoosh', 1.1);
    root.style.pointerEvents = 'none';
    gsap.timeline({
      onComplete: () => {
        stage.updaters.delete(fly);
        this.hide();
      },
    })
      .to(plane, { x: `-=${34 * unit}`, turn: 2, duration: 0.14, ease: 'power1.out' }, 0)
      .to(plane, { x: width + 190 * unit, y: `-=${150 * unit}`, turn: -15, lean: -30, size: 2.2, duration: UNCOVER - 0.12, ease: 'power2.in' }, 0.14)
      .to(plane, { swell: 0, duration: UNCOVER * 0.7, ease: 'power1.in' }, 0.05)
      .to(wind, { pace: STORM, duration: 0.3, ease: 'power2.in' }, 0)
      .to(label, { x: width * 1.15, y: -70, rotate: 9, duration: UNCOVER - 0.02, ease: 'back.in(1.2)' }, 0.04)
      .to(sheet, { trail: sheet.end, duration: UNCOVER, ease: 'power2.inOut' }, 0.12);
  }

  private fill({ greeting, name, table }: Country): void {
    this.root.style.setProperty('--accent', table.base);
    this.word.setAttribute('aria-label', greeting);
    this.word.replaceChildren(...[...greeting].map((letter) => {
      const part = document.createElement('span');
      part.ariaHidden = 'true';
      part.textContent = letter === ' ' ? '\u00a0' : letter;
      return part;
    }));
    this.name.textContent = name.toUpperCase();
  }

  private hide(): void {
    this.root.hidden = true;
    this.sheet.hide();
    this.far.hide();
    this.near.hide();
    this.jet.hide();
    this.stage.invalidate();
  }
}
