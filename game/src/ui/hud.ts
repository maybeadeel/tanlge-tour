import { bringBack, fadeOut, isThere, pop, sendOff } from '../animations/motion';
import { BOOST_FULL } from '../core/boost';
import { hasPower, POWER_LIST, POWERS, type Power } from '../core/powers';
import { MAX_HEARTS } from '../core/rules';
import type { Mood } from '../levels/difficulty';
import { byId, onPress, onTap } from './dom';

const HEART = `<svg class="heart" viewBox="-4 -4 48 44"><path class="rim" d="M20 34 5.2 19.4C-3 11 6-2.8 16.4 3.2c1.5.8 2.7 2 3.6 3.4.9-1.4 2.1-2.6 3.6-3.4C34-2.8 43 11 34.8 19.4z"/><path class="fill" d="M20 34 5.2 19.4C-3 11 6-2.8 16.4 3.2c1.5.8 2.7 2 3.6 3.4.9-1.4 2.1-2.6 3.6-3.4C34-2.8 43 11 34.8 19.4z"/><path class="shine" d="M8 12c0-3 2-5 4.5-5"/></svg>`;
const SPRINGY = 'cubic-bezier(0.34, 1.5, 0.64, 1)';
const FLIGHT_STEPS = 8;
/** A run without a mistake is counted from here on. */
const COUNT_FROM = 3;
/** The number of ropes left turns golden near the end. */
const FEW = 3;
export const POWER_NAMES: Record<Power, string> = { bomb: 'Bomb', bolt: 'Zap', magnet: 'Magnet' };

/**
 * What the player sees while playing: pause, progress, hearts, the jet and hints.
 * Everything here moves with the browser's own animations of `transform` and `opacity`. They run
 * beside the game, so a slow phone has all its time for the ropes.
 */
export class Hud {
  onPause: () => void = () => {};
  onHint: () => void = () => {};
  onBoost: () => void = () => {};
  onPower: (power: Power) => void = () => {};

  private readonly root = byId('hud');
  private readonly top = this.root.querySelector<HTMLElement>('.hud-top')!;
  private readonly title = byId('hud-title');
  private readonly mood = byId('hud-mood');
  private readonly alarm = byId('alarm');
  private readonly hearts = byId('hearts');
  private readonly bar = byId('progress');
  private readonly done = this.bar.querySelector<HTMLElement>('.progress-done')!;
  private readonly plane = this.bar.querySelector<HTMLElement>('.progress-plane')!;
  private readonly left = byId('ropes-left');
  private readonly tools = byId('tools');
  private readonly hint = byId('hint');
  private readonly hintCount = byId('hint-count');
  private readonly boost = byId('boost');
  private readonly powers = POWER_LIST.map((power) => ({ power, button: byId(`tool-${power}`) }));
  private readonly praiseLabel = byId('praise');
  private readonly flash = byId('flash');
  private readonly pointer = byId('pointer');
  private readonly flies = spares(8, 'fly');
  private nextFly = 0;
  private readonly counts = spares(4, 'count');
  private nextCount = 0;
  private flightVersion = 0;
  private share = 0;
  /** Where the line of the plane lies on the screen. */
  private track: DOMRect | null = null;
  private cheer: Animation | null = null;

  constructor() {
    onTap('pause', () => this.onPause());
    onTap('hint', () => this.onHint());
    onTap('boost', () => this.onBoost());
    for (const { power, button } of this.powers) onPress(button, () => this.onPower(power));
    this.hearts.innerHTML = HEART.repeat(MAX_HEARTS);
    window.addEventListener('resize', () => {
      this.track = null;
      if (!this.root.hidden) this.setProgress(this.share, false);
    });
  }

  /** `after` is how many seconds the last screen needs to make room. */
  show(title: string, ropes: number, hearts: number, hints: number, mood: Mood = 'steady', after = 0): void {
    this.flightVersion++;
    bringBack(this.root);
    this.title.textContent = title;
    this.mood.hidden = mood !== 'hard' && mood !== 'boss';
    this.mood.textContent = mood.toUpperCase();
    this.mood.classList.toggle('boss', mood === 'boss');
    this.setLeft(ropes);
    this.setHearts(hearts);
    this.setHints(hints);
    this.track = null;
    this.setProgress(0, false);
    this.cheer?.cancel();
    // One after the other they jump in, from the top and from the bottom.
    const enter = (parts: Element[], from: number, delay: number, step: number) => parts.filter((part) => !(part as HTMLElement).hidden).forEach((part, i) => part.animate([
      { translate: `0 ${from}px`, scale: 0.6 }, { translate: `0 ${from * -0.09}px`, scale: 1.08, offset: 0.62 }, { translate: '0 0', scale: 1 },
    ], { duration: 460, delay: after * 1000 + delay + i * step, easing: 'cubic-bezier(.25, .7, .35, 1)', fill: 'backwards' }));
    enter([...this.top.children], -110, 0, 55);
    enter([...this.tools.children], 140, 90, 48);
  }

  hide(): void {
    this.flightVersion++;
    this.hidePointer();
    this.cheer?.cancel();
    this.alarm.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
    sendOff(this.root, 240, [this.top, 'transform', 'translateY(-110px)'], [this.tools, 'transform', 'translateY(130px)']);
  }

  /** A ribbon shoots over the board when a hard level or a boss begins. It never holds up the player. */
  announce(mood: Mood, miles: number, after = 0): void {
    if (mood !== 'hard' && mood !== 'boss') return;
    const isBoss = mood === 'boss';
    this.alarm.classList.toggle('boss', isBoss);
    byId('alarm-sign').setAttribute('href', isBoss ? '#i-crown' : '#i-chili');
    byId('alarm-word').textContent = isBoss ? 'Boss level' : 'Hard level';
    byId('alarm-miles').textContent = miles > 0 ? `+${miles} miles` : '';
    const timing = { duration: 1700, delay: after * 1000 };
    this.alarm.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
    const band = (x: number, turn: number) => `translateX(${x}%) rotate(${turn}deg)`;
    this.alarm.animate([{ opacity: 1 }, { opacity: 1 }], timing);
    this.alarm.firstElementChild!.animate([
      { transform: band(-115, -10), easing: 'cubic-bezier(.16, 1.1, .4, 1)' },
      { transform: band(0, -5), offset: 0.24 },
      { transform: band(1.5, -5), offset: 0.76, easing: 'cubic-bezier(.6, 0, .9, .4)' },
      { transform: band(115, -2) },
    ], timing);
    byId('alarm-word').animate([
      { transform: 'scale(0.4)', offset: 0.1, easing: SPRINGY }, { transform: 'scale(1.16)', offset: 0.28 }, { transform: 'none', offset: 0.36 }, { transform: 'none' },
    ], timing);
  }

  /** Infinite hearts are not shown: the first level cannot be lost. */
  setHearts(hearts: number): void {
    const shown = Number.isFinite(hearts);
    this.hearts.style.visibility = shown ? '' : 'hidden';
    [...this.hearts.children].forEach((heart, i) => heart.classList.toggle('gone', i >= hearts));
    this.hearts.classList.toggle('last', hearts === 1);
    this.hearts.setAttribute('aria-label', shown ? `${hearts} of ${MAX_HEARTS} hearts` : '');
  }

  loseHeart(hearts: number): void {
    // Praise would sound like mockery now, and it hangs where the advice comes.
    this.cheer?.cancel();
    this.setHearts(hearts);
    if (!Number.isFinite(hearts)) return;
    this.flash.animate([{ opacity: 0 }, { opacity: 1, offset: 0.18 }, { opacity: 0 }], 620);
    this.hearts.children[hearts]?.animate([
      { transform: 'scale(2.1) rotate(-18deg)' }, { transform: 'scale(0.7) rotate(10deg)' },
      { transform: 'scale(1.2) rotate(-5deg)' }, { transform: 'none' },
    ], { duration: 560, easing: 'ease-out' });
    // The whole plate feels it.
    this.hearts.animate([0, -7, 6, -4, 3, 0].map((x) => ({ translate: `${x}px 0` })), 380);
  }

  /** A second chance: the hearts pop back in. */
  regainHearts(hearts: number): void {
    this.setHearts(hearts);
    [...this.hearts.children].slice(0, hearts).forEach((heart, i) => heart.animate(
      [{ transform: 'scale(0)' }, { transform: 'scale(1.5)', offset: 0.6 }, { transform: 'none' }], { duration: 460, delay: i * 110, easing: 'ease-out', fill: 'backwards' },
    ));
  }

  /** Fills up the jet. When it is full, it glows until it is used. */
  setBoost(charge: number, visible = !this.boost.hidden): void {
    this.boost.hidden = !visible;
    const isReady = charge >= BOOST_FULL;
    const wasReady = this.boost.classList.contains('ready');
    this.boost.classList.toggle('ready', isReady);
    this.boost.classList.toggle('empty-tank', charge === 0);
    this.boost.style.setProperty('--charge', `${(charge / BOOST_FULL) * 100}%`);
    byId('boost-text').textContent = isReady ? 'Go!' : 'Jet';
    this.boost.setAttribute('aria-label', isReady ? 'Jet boost, ready' : `Jet boost, ${charge} of ${BOOST_FULL}`);
    if (!isReady || wasReady) return;
    this.boost.animate([{ scale: 1 }, { scale: 1.2 }, { scale: 1 }], { duration: 420, easing: 'ease-out' });
  }

  /** How many of each helper are left. `next` is the level the player has reached, and `mayRefill` tells whose stock can be filled up. */
  setPowers(stock: Record<Power, number>, next: number, mayRefill: (power: Power) => boolean): void {
    // Before the first one, nothing hints at things that nobody needs yet.
    const isAnyOpen = POWER_LIST.some((power) => hasPower(power, next));
    for (const { power, button } of this.powers) {
      const isOpen = hasPower(power, next);
      const [art, label, count] = button.children;
      button.hidden = !isAnyOpen;
      button.classList.toggle('locked', !isOpen);
      button.classList.toggle('empty', isOpen && stock[power] === 0);
      art.firstElementChild!.setAttribute('href', isOpen ? `#p-${power}` : '#i-lock');
      label.textContent = isOpen ? POWER_NAMES[power] : `Lv ${POWERS[power]}`;
      const isMore = stock[power] === 0 && mayRefill(power);
      write(count, isMore ? '+' : String(stock[power]));
      count.classList.toggle('more', isMore);
      button.setAttribute('aria-label', isOpen ? `${POWER_NAMES[power]}, ${stock[power]} left` : `${POWER_NAMES[power]}, from level ${POWERS[power]}`);
    }
  }

  /** The picture leaves its button and jumps onto the board. Returns where it was. A new one grows back later. */
  launch(power: Power): { x: number; y: number; size: number } {
    return this.takeOff(byId(`tool-${power}`));
  }

  private takeOff(button: HTMLElement): { x: number; y: number; size: number } {
    const art = button.firstElementChild!;
    const { left, top, width, height } = art.getBoundingClientRect();
    art.animate([{ transform: 'scale(0)' }, { transform: 'scale(0)', offset: 0.78, easing: SPRINGY }, { transform: 'none' }], 1700);
    return { x: left + width / 2, y: top + height / 2, size: width };
  }

  /** Where the jet takes off. A new one grows back on its button. */
  jetPlace(): { x: number; y: number } {
    const { x, y } = this.takeOff(this.boost);
    return { x, y };
  }

  /** The finger shows a button that is new to the player. */
  pointAt(tool: Power | 'jet'): void {
    const { left, top, width, height } = byId(tool === 'jet' ? 'boost' : `tool-${tool}`).getBoundingClientRect();
    this.showPointer(left + width / 2, top + height / 2, false);
  }

  setHints(count: number): void {
    write(this.hintCount, String(count));
    this.hint.classList.toggle('empty', count === 0);
    this.hint.setAttribute('aria-label', `Hint, ${count} remaining`);
  }

  /** Draws the eye to a button when a player seems stuck, or shows that nothing is left of it. */
  nudge(tool: Power | 'hint'): void {
    byId(tool === 'hint' ? tool : `tool-${tool}`).animate([0, -12, 12, -9, 9, 0].map((turn) => ({ transform: `rotate(${turn}deg)` })), 600);
  }

  /** Seen from close by, the board reaches under the display. A shade keeps the display readable. */
  setZoomed(isZoomed: boolean): void {
    this.root.classList.toggle('zoomed', isZoomed);
  }

  /** Moves the plane along. `glides` is false when the way starts anew. */
  private setProgress(share: number, glides = true): void {
    this.share = share;
    this.track ??= this.bar.getBoundingClientRect();
    this.bar.setAttribute('aria-valuenow', String(Math.round(share * 100)));
    this.done.style.transition = this.plane.style.transition = glides ? '' : 'none';
    this.done.style.setProperty('--done', `${(share * 100).toFixed(1)}%`);
    this.plane.style.transform = `translateX(${(share * this.track.width).toFixed(1)}px)`;
  }

  private setLeft(ropes: number): void {
    write(this.left.lastElementChild!, String(ropes));
    this.left.setAttribute('aria-label', `${ropes} ${ropes === 1 ? 'rope' : 'ropes'} left`);
    this.left.classList.toggle('few', ropes <= FEW);
  }

  /** Many ropes go at once: the plane and the number keep up without a drop for each of them. */
  hurry(share: number, ropes: number): void {
    this.setProgress(share);
    this.setLeft(ropes);
  }

  /** A drop of colour flies from the board to the little plane and pushes it on. */
  flyToPlane(x: number, y: number, color: string, share: number, ropes: number): void {
    if (!isThere(this.root)) return;
    const { left, top, width } = (this.track ??= this.bar.getBoundingClientRect());
    const dot = this.flies[this.nextFly++ % this.flies.length];
    const version = this.flightVersion;
    dot.style.background = color;
    const flight = dot.animate(Array.from({ length: FLIGHT_STEPS + 1 }, (_, i) => {
      const t = i / FLIGHT_STEPS;
      // Sideways it speeds up gently. Upwards it takes a short run-up first.
      const across = x + (left + width * share - x) * t * t;
      const up = y + (top + 11 - y) * t * t * (2.2 * t - 1.2);
      return { transform: `translate(${across.toFixed(1)}px, ${up.toFixed(1)}px) scale(${1 - 0.4 * t})`, opacity: 1 };
    }), 420);
    flight.onfinish = () => {
      if (version !== this.flightVersion || share < this.share) return;
      this.setProgress(share);
      this.setLeft(ropes);
      this.plane.firstElementChild!.animate([{ transform: 'scale(1.45)' }, { transform: 'none' }], { duration: 300, easing: SPRINGY });
    };
  }

  /** Counts a run without a mistake right where the last rope went. The number grows with the run. */
  countRun(streak: number, x: number, y: number, color: string): void {
    if (streak < COUNT_FROM) return;
    const label = this.counts[this.nextCount++ % this.counts.length];
    label.textContent = `×${streak}`;
    label.style.setProperty('--ink', color);
    const size = 1 + Math.min(streak, 30) * 0.022;
    const pose = (up: number, scale: number) => `translate(${x.toFixed(1)}px, ${(y - up).toFixed(1)}px) scale(${(size * scale).toFixed(2)})`;
    label.animate([
      { transform: pose(6, 0.3), opacity: 1, easing: SPRINGY },
      { transform: pose(30, 1), opacity: 1, offset: 0.3 },
      { transform: pose(36, 1), opacity: 1, offset: 0.7 },
      { transform: pose(50, 0.9), opacity: 0 },
    ], 760);
  }

  /** A word of praise for many ropes without a mistake. */
  praise(word: string, color: string): void {
    this.praiseLabel.textContent = word;
    this.praiseLabel.style.setProperty('--ink', color);
    this.cheer?.cancel();
    const lean = Math.random() < 0.5 ? -5 : 5;
    const pose = (y: number, turn: number, scale: number) => `translateY(${y}px) rotate(${turn}deg) scale(${scale})`;
    this.cheer = this.praiseLabel.animate([
      { transform: pose(16, lean * 3, 0.3), opacity: 1, easing: 'cubic-bezier(0.3, 1.9, 0.5, 1)' },
      { transform: pose(0, lean, 1), opacity: 1, offset: 0.34 },
      { transform: pose(0, lean, 1), opacity: 1, offset: 0.76, easing: 'ease-in' },
      { transform: pose(-26, lean, 1), opacity: 0 },
    ], 1180);
  }

  showPointer(x: number, y: number, glides: boolean): void {
    // It glides from rope to rope, but it does not fly in from the corner.
    const wasThere = bringBack(this.pointer);
    this.pointer.style.transition = glides && wasThere ? '' : 'none';
    this.pointer.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  hidePointer(): void {
    fadeOut(this.pointer);
  }
}

/** A number jumps when it has changed. */
function write(place: Element, text: string): void {
  if (place.textContent === text) return;
  place.textContent = text;
  pop(place);
}

/** Elements that take turns, because several of them can be in the air at once. */
function spares(count: number, name: string): HTMLElement[] {
  return Array.from({ length: count }, () => {
    const element = document.createElement('i');
    element.className = name;
    element.style.fontStyle = 'normal';
    element.setAttribute('aria-hidden', 'true');
    document.body.append(element);
    return element;
  });
}
