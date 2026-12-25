import gsap from 'gsap';
import type { RopeColor } from '../core/picture';
import type { Power } from '../core/powers';
import { ROPE_COLORS } from '../scene/palette';
import { hex } from '../scene/shading';
import { markArt, type Mark } from './marks';

export const DEMO_WIDTH = 260;
export const DEMO_HEIGHT = 164;
const PAPER = '#fffdf7';
const ROPE = 13.5;
const BALL = 11;
/** Dashes and gaps are measured in lengths of the whole rope. */
const GAP = 3;

type Attributes = Record<string, string | number>;

function make<K extends keyof SVGElementTagNameMap>(name: K, attributes: Attributes, parent: Element): SVGElementTagNameMap[K] {
  const element = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  parent.append(element);
  return element;
}

const darker = (color: number, share: number): string =>
  `rgb(${[16, 8, 0].map((shift) => Math.round(((color >> shift) & 255) * share)).join(', ')})`;

/** A drawn rope that does what the real ones do. The timeline changes its numbers, `draw` shows them. */
export class Strand {
  from = 0;
  to = 1;
  lift = 0;
  /** 1 has stepped back. */
  pale = 0;
  gold = 0;
  ice = 0;
  readonly color: string;

  private readonly root: SVGGElement;
  private readonly lines: SVGPathElement[];
  private readonly rim: SVGPathElement;
  /** Ice behind and in front of the rope. */
  private readonly shell: SVGElement[];
  private readonly balls: SVGGElement[];
  private readonly size: number;

  constructor(parent: Element, path: string, color: RopeColor, ice: number) {
    const value = ROPE_COLORS[color];
    this.color = hex(value);
    this.ice = ice;
    this.root = make('g', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' }, parent);
    const line = (stroke: string, width: number, x = 0, y = 0, to: Element = this.root) =>
      make('path', { d: path, pathLength: 1, stroke, 'stroke-width': width, transform: `translate(${x} ${y})` }, to);
    const shadow = line('#2614551f', ROPE + 4, 3, 5);
    this.rim = line('#ffb400', ROPE + 11);
    const behind = [line('#8fcdf5', ROPE + 15), line('#e4f5ff', ROPE + 11)];
    this.lines = [
      shadow, this.rim, ...behind, line(PAPER, ROPE + 5), line(darker(value, 0.72), ROPE), line(this.color, ROPE - 3, -0.6, -1.1),
      line('#ffffffa6', 2.5, -1, -3.3),
    ];
    this.balls = [0, 1].map(() => {
      const ball = make('g', {}, this.root);
      make('circle', { r: BALL + 2.4, fill: PAPER }, ball);
      make('circle', { r: BALL, fill: darker(value, 0.72) }, ball);
      make('circle', { r: BALL - 1.6, cx: -0.7, cy: -1.1, fill: this.color }, ball);
      make('ellipse', { rx: 3.4, ry: 2.6, cx: -3.7, cy: -4.8, fill: '#ffffffd9' }, ball);
      return ball;
    });
    const front = make('g', {}, this.root);
    this.lines.push(line('#dcf2ffa8', ROPE + 9, 0, 0, front), line('#ffffffd9', 2.2, -1, -5.6, front));
    this.shell = [...behind, front];
    this.size = this.rim.getTotalLength();
  }

  spot(t: number): { x: number; y: number } {
    return this.rim.getPointAtLength(this.size * t);
  }

  draw(): void {
    const length = this.to - this.from;
    const isGone = length < 0.005;
    this.root.style.opacity = isGone ? '0' : String(1 - this.pale * 0.78);
    this.root.setAttribute('transform', `translate(0 ${-this.lift})`);
    if (isGone) return;
    for (const line of this.lines) {
      line.setAttribute('stroke-dasharray', `${length} ${GAP}`);
      line.setAttribute('stroke-dashoffset', String(-this.from));
    }
    this.rim.style.opacity = String(this.gold);
    for (const part of this.shell) part.style.opacity = String(this.ice);
    [this.from, this.to].forEach((t, i) => {
      const { x, y } = this.spot(t);
      this.balls[i].setAttribute('transform', `translate(${x} ${y})`);
    });
  }
}

const PIN_COLORS: Record<Mark | 'stop', string> = {
  shield: '#2f7fe8', stop: '#2f7fe8', twins: '#8f3fe0', pass: '#8f3fe0', compass: '#0aa287', flag: '#0aa287', express: '#ee7a14', sun: '#f39a12', gate: '#3e4665',
};
/** Middle of the drawings for the lock and the key, which are 40 units wide. */
const METAL = {
  lock: '<path d="M-7 2V-7a7 7 0 0 1 14 0v9" fill="none" stroke="#fffdf7" stroke-width="10"/><rect x="-15" y="-3" width="30" height="25" rx="7" fill="#fffdf7"/><path class="bow" d="M-7 2V-7a7 7 0 0 1 14 0v9" fill="none" stroke="#c77700" stroke-width="5"/><rect x="-12" y="0" width="24" height="19" rx="5" fill="#ffc531"/><path d="M-12 14h24a5 5 0 0 1-5 5H-7a5 5 0 0 1-5-5" fill="#e09a14"/><circle cy="8" r="3" fill="#6b3400"/><path d="M-1.300 9h2.600l1 6h-4.600z" fill="#6b3400"/>',
  key: '<g transform="rotate(-24)" stroke-linecap="round" stroke-linejoin="round"><g fill="none" stroke="#fffdf7" stroke-width="11"><circle cx="-9" r="6"/><path d="M-2 0H18M10 0V5M17 0V5"/></g><g fill="none" stroke="#ffc531" stroke-width="5"><circle cx="-9" r="6"/><path d="M-2 0H18M10 0V5M17 0V5"/></g></g>',
};

/**
 * A small scene that explains one thing by showing it, again and again. Every step begins
 * when the one before is over: `at` is the time on the way.
 */
export class Demo {
  readonly line: gsap.core.Timeline;
  private readonly root: SVGGElement;
  private readonly ropes: SVGGElement;
  private readonly signs: SVGGElement;
  private readonly hand: SVGGElement;
  private readonly strands: Strand[] = [];
  private at = 0.7;

  constructor(svg: SVGSVGElement) {
    svg.replaceChildren();
    this.root = make('g', {}, svg);
    this.ropes = make('g', {}, this.root);
    this.signs = make('g', {}, this.root);
    this.hand = make('g', {}, this.root);
    const palm = make('g', {}, this.hand);
    make('use', { href: '#i-hand', x: -13, y: -3, width: 41, height: 48, fill: '#fff', stroke: '#26315f', 'stroke-width': 3.6, 'stroke-linejoin': 'round' }, palm);
    gsap.set(this.hand, { x: DEMO_WIDTH * 0.62, y: DEMO_HEIGHT + 12 });
    this.line = gsap.timeline({ paused: true, repeat: -1, repeatDelay: 0.25, onUpdate: this.draw });
  }

  rope(path: string, color: RopeColor, ice = 0): Strand {
    const strand = new Strand(this.ropes, path, color, ice);
    this.strands.push(strand);
    return strand;
  }

  /** A round pin with a picture, or a number. */
  pin(mark: Mark | number, x: number, y: number): SVGGElement {
    const pin = this.sign(x, y);
    make('circle', { r: 15.5, fill: PAPER }, pin);
    make('circle', { r: 13, fill: PIN_COLORS[typeof mark === 'number' ? 'stop' : mark] }, pin);
    if (typeof mark === 'number') {
      make('text', { y: 6, 'text-anchor': 'middle', fill: '#fff', 'font-size': 18 }, pin).textContent = String(mark);
    } else {
      const art = make('svg', { x: -9.5, y: -9.5, width: 19, height: 19, color: '#fff' }, pin);
      art.innerHTML = markArt(mark);
    }
    return pin;
  }

  metal(kind: keyof typeof METAL, x: number, y: number): SVGGElement {
    const sign = this.sign(x, y);
    sign.innerHTML = METAL[kind];
    return sign;
  }

  /** A helper, the same as on its button. */
  helper(power: Power | 'storm', x: number, y: number, width = 54, height = width): SVGGElement {
    const sign = this.sign(x, y);
    make('use', { href: `#p-${power}`, x: -width / 2, y: -height / 2, width, height }, sign);
    return sign;
  }

  /** The fuse burns down. */
  swell(sign: SVGGElement, seconds: number): this {
    this.line.to(sign, { keyframes: { scale: [1, 1.12, 1, 1.18, 1, 1.4] }, duration: seconds }, this.at);
    return this.wait(seconds);
  }

  /** The bomb bursts and throws the ropes away. */
  boom(bomb: SVGGElement, strands: readonly Strand[], x: number, y: number): this {
    const { line, at } = this;
    const star = this.sign(x, y);
    make('use', { href: '#p-boom', x: -66, y: -55, width: 132, height: 110 }, star);
    line.set(bomb, { opacity: 0 }, at)
      .fromTo(star, { scale: 0 }, { scale: 1, duration: 0.18, ease: 'back.out(2.4)' }, at)
      .to(star, { scale: 1.15, opacity: 0, duration: 0.18 }, at + 0.42);
    strands.forEach((strand, i) => {
      line.to(strand, { from: 1, lift: 9, duration: 0.3, ease: 'power2.in' }, at + 0.06 + i * 0.05);
      const end = strand.spot(1);
      this.burst(end.x, end.y, strand.color, at + 0.34 + i * 0.05);
    });
    return this.wait(0.9);
  }

  /** Lightning burns a rope from `x`, `y` on. */
  strike(strand: Strand, x: number, y: number): this {
    const { line, at } = this;
    const goal = strand.spot(0.5);
    const [wayX, wayY] = [goal.x - x, goal.y - y];
    const path = `M${x} ${y}l${wayX * 0.42 + 9} ${wayY * 0.36}l-13 ${wayY * 0.12}L${goal.x} ${goal.y}`;
    const flash = make('g', { fill: 'none', 'stroke-linejoin': 'round', 'stroke-linecap': 'round', opacity: 0 }, this.signs);
    make('path', { d: path, stroke: '#5b67e8', 'stroke-width': 9 }, flash);
    make('path', { d: path, stroke: '#fff7b0', 'stroke-width': 4 }, flash);
    line.set(flash, { opacity: 1 }, at).set(flash, { opacity: 0.3 }, at + 0.07).set(flash, { opacity: 1 }, at + 0.12).to(flash, { opacity: 0, duration: 0.12 }, at + 0.18);
    line.to(strand, { from: 0.5, to: 0.5, lift: 4, duration: 0.24, ease: 'power2.in' }, at + 0.08);
    this.burst(goal.x, goal.y, strand.color, at + 0.32);
    return this.wait(0.3);
  }

  /** The rope rolls up and sticks to the magnet at `x`, `y`. */
  attract(strand: Strand, x: number, y: number): this {
    const { line, at } = this;
    const { x: fromX, y: fromY } = strand.spot(0.5);
    const ball = this.sign(fromX, fromY);
    make('circle', { r: 10.5, fill: PAPER }, ball);
    make('circle', { r: 8, fill: strand.color }, ball);
    make('ellipse', { rx: 2.6, ry: 2, cx: -2.8, cy: -3.4, fill: '#ffffffd9' }, ball);
    line.to(strand, { lift: 9, duration: 0.14 }, at).to(strand, { from: 0.5, to: 0.5, duration: 0.24, ease: 'power2.in' }, at + 0.06)
      .set(ball, { opacity: 0 }, 0).set(ball, { opacity: 1 }, at + 0.28)
      .to(ball, { x, duration: 0.3, ease: 'power1.inOut' }, at + 0.28).to(ball, { y, duration: 0.3, ease: 'power3.in' }, at + 0.28);
    return this.wait(0.26);
  }

  /** Three hearts in the corner. The shield protects them. */
  hearts(): SVGGElement[] {
    return [0, 1, 2].map((i) => {
      const heart = this.sign(DEMO_WIDTH - 62 + i * 21, 20);
      make('use', { href: '#i-heart', x: -9, y: -8, width: 18, height: 16, fill: '#ff3f55' }, heart);
      return heart;
    });
  }

  /** The hand glides to a place and presses. It lets go after `seconds`. */
  press(x: number, y: number, seconds = 0.08): this {
    const palm = this.hand.firstElementChild!;
    this.line
      .to(this.hand, { x, y, duration: 0.5, ease: 'power2.inOut' }, this.at)
      .to(palm, { scale: 0.84, svgOrigin: '0 0', duration: 0.09 }, this.at + 0.52)
      .to(palm, { scale: 1, svgOrigin: '0 0', duration: 0.14 }, this.at + 0.61 + seconds);
    this.wave(x, y, this.at + 0.58);
    return this.wait(0.62);
  }

  /** Two fingers pull the picture apart, move it, and push it together again. */
  pinch(): this {
    const { line, at } = this;
    const [x, y] = [DEMO_WIDTH / 2, DEMO_HEIGHT / 2];
    const fingers = [-1, 1].map((side) => {
      const finger = this.sign(x + side * 16, y + side * 12);
      make('circle', { r: 14, fill: '#ffffffc4', stroke: '#26315f', 'stroke-width': 3.6 }, finger);
      return finger;
    });
    line.from(fingers, { scale: 0, duration: 0.2, ease: 'back.out(2)' }, at);
    const spread = (reach: number, scale: number, shift: number, when: number) => {
      fingers.forEach((finger, i) => {
        const side = i * 2 - 1;
        line.to(finger, { x: x + side * reach + shift, y: y + side * reach * 0.75, duration: 0.8, ease: 'power2.inOut' }, when);
      });
      line.to(this.ropes, { scale, x: shift, svgOrigin: `${x} ${y}`, duration: 0.8, ease: 'power2.inOut' }, when);
    };
    spread(66, 1.9, 0, at + 0.35);
    spread(66, 1.9, -44, at + 1.35);
    spread(66, 1.9, 40, at + 2.25);
    spread(16, 1, 0, at + 3.3);
    this.at = at + 4.1;
    return this.hide(...fingers);
  }

  wait(seconds: number): this {
    this.at += seconds;
    return this;
  }

  /** The ends of the rope run to the finger and pop. Its pins leave with it. */
  pull(strand: Strand, meet = 0.5, ...pins: SVGGElement[]): this {
    const { line, at } = this;
    line.to(strand, { lift: 7, pale: 0, duration: 0.12 }, at).to(strand, { gold: 0, duration: 0.1 }, at);
    line.to(strand, { from: meet, to: meet, duration: 0.36, ease: 'power2.in' }, at + 0.06);
    if (pins.length) line.to(pins, { scale: 0, duration: 0.2, ease: 'back.in(2)' }, at + 0.2);
    const { x, y } = strand.spot(meet);
    this.burst(x, y - 7, strand.color, at + 0.42);
    return this.wait(0.5);
  }

  /** Changes numbers of some ropes, for example `{ gold: 1 }`. */
  set(strands: Strand[], change: Partial<Record<'pale' | 'gold' | 'ice' | 'lift', number>>, seconds = 0.2): this {
    this.line.to(strands, { ...change, duration: seconds }, this.at);
    return this;
  }

  /** The rope cannot leave. */
  shake(strand: Strand): this {
    this.line.to(strand, { keyframes: { lift: [0, 2.6, -1.4, 1.8, 0] }, duration: 0.3 }, this.at);
    return this;
  }

  move(sign: SVGGElement, x: number, y: number, seconds = 0.5): this {
    this.line.to(sign, { x, y, duration: seconds, ease: 'power2.inOut' }, this.at);
    return this.wait(seconds);
  }

  hide(...signs: SVGGElement[]): this {
    this.line.to(signs, { scale: 0, duration: 0.2, ease: 'back.in(2)' }, this.at);
    return this;
  }

  /** Something small jumps into the picture and stays for a while, or until the scene begins anew. */
  show(sign: SVGGElement, seconds?: number): this {
    this.line.from(sign, { scale: 0, duration: 0.28, ease: 'back.out(2.4)' }, this.at);
    if (seconds !== undefined) this.line.to(sign, { scale: 0, duration: 0.16 }, this.at + seconds);
    return this;
  }

  /** A red ring around the place where something holds a rope down. */
  ring(x: number, y: number): SVGGElement {
    const ring = this.sign(x, y);
    make('circle', { r: 14, fill: 'none', stroke: PAPER, 'stroke-width': 9 }, ring);
    make('circle', { r: 14, fill: 'none', stroke: '#ff3f55', 'stroke-width': 4 }, ring);
    return ring;
  }

  label(text: string, x: number, y: number, color = '#26315f'): SVGGElement {
    const label = this.sign(x, y);
    const width = text.length * 8.4 + 18;
    make('rect', { x: -width / 2, y: -13, width, height: 26, rx: 13, fill: PAPER }, label);
    make('rect', { x: -width / 2 + 2.5, y: -10.5, width: width - 5, height: 21, rx: 10.5, fill: color }, label);
    make('text', { y: 5.6, 'text-anchor': 'middle', fill: '#fff', 'font-size': 15.5 }, label).textContent = text;
    return label;
  }

  /** Splinters of ice along a rope. */
  crack(strand: Strand): this {
    this.set([strand], { ice: 0 }, 0.06);
    for (const t of [0.08, 0.36, 0.64, 0.92]) {
      const { x, y } = strand.spot(t);
      this.burst(x, y, '#a9ddfb', this.at, 5);
    }
    return this;
  }

  /** The hand leaves, the picture fades, and everything begins anew. */
  play(): void {
    const end = this.at + 0.9;
    this.line
      .to(this.hand, { x: DEMO_WIDTH * 0.62, y: DEMO_HEIGHT + 12, duration: 0.5, ease: 'power2.in' }, this.at + 0.1)
      .fromTo(this.root, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0)
      .to(this.root, { opacity: 0, duration: 0.3 }, end);
    this.draw();
    this.line.play(0);
  }

  stop(): void {
    this.line.kill();
  }

  private sign(x: number, y: number): SVGGElement {
    const sign = make('g', {}, this.signs);
    gsap.set(sign, { x, y });
    return sign;
  }

  private readonly draw = (): void => this.strands.forEach((strand) => strand.draw());

  private wave(x: number, y: number, at: number): void {
    const wave = make('circle', { cx: x, cy: y, r: 5, fill: 'none', stroke: '#26315f', 'stroke-width': 3, opacity: 0 }, this.signs);
    this.line.set(wave, { opacity: 0.8 }, at).to(wave, { opacity: 0, attr: { r: 24 }, duration: 0.45, ease: 'power1.out' }, at);
  }

  private burst(x: number, y: number, color: string, at: number, count = 9): void {
    const cloud = make('g', { opacity: 0 }, this.signs);
    this.line.set(cloud, { opacity: 1 }, at).set(cloud, { opacity: 0 }, at + 0.5);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + 0.4;
      const reach = 17 + (i % 3) * 7;
      const drop = make('circle', { cx: x, cy: y, r: 3.6 - (i % 3) * 0.7, fill: color }, cloud);
      this.line.to(drop, { attr: { cx: x + Math.cos(angle) * reach, cy: y + Math.sin(angle) * reach, r: 0.4 }, duration: 0.46, ease: 'power2.out' }, at);
    }
  }
}
