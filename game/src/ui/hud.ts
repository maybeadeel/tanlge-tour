import { reducedMotion } from '../animations/motion';
import { MAX_HEARTS } from '../core/rules';
import { byId, onTap } from './dom';

const HEART = `<svg class="heart" viewBox="-4 -4 48 44"><path class="rim" d="M20 34 5.2 19.4C-3 11 6-2.8 16.4 3.2c1.5.8 2.7 2 3.6 3.4.9-1.4 2.1-2.6 3.6-3.4C34-2.8 43 11 34.8 19.4z"/><path class="fill" d="M20 34 5.2 19.4C-3 11 6-2.8 16.4 3.2c1.5.8 2.7 2 3.6 3.4.9-1.4 2.1-2.6 3.6-3.4C34-2.8 43 11 34.8 19.4z"/><path class="shine" d="M8 12c0-3 2-5 4.5-5"/></svg>`;
const SPRINGY = 'cubic-bezier(0.34, 1.5, 0.64, 1)';
const FLIGHT_STEPS = 8;

/**
 * What the player sees while playing: pause, progress, hearts and hints.
 * Everything here moves with the browser's own animations of `transform` and `opacity`. They run
 * beside the game, so a slow phone has all its time for the ropes.
 */
export class Hud {
  onPause: () => void = () => {};
  onHint: () => void = () => {};

  private readonly root = byId('hud');
  private readonly top = this.root.querySelector<HTMLElement>('.hud-top')!;
  private readonly title = byId('hud-title');
  private readonly hearts = byId('hearts');
  private readonly bar = byId('progress');
  private readonly done = this.bar.querySelector<HTMLElement>('.progress-done')!;
  private readonly plane = this.bar.querySelector<HTMLElement>('.progress-plane')!;
  private readonly hint = byId('hint');
  private readonly hintCount = byId('hint-count');
  private readonly praiseLabel = byId('combo');
  private readonly streak = byId('streak');
  private readonly streakCount = byId('streak-count');
  private readonly flash = byId('flash');
  private readonly pointer = byId('pointer');
  private readonly flies: HTMLElement[];
  private nextFly = 0;
  private flightVersion = 0;
  private share = 0;
  /** Where the line of the plane lies on the screen. */
  private track: DOMRect | null = null;
  private leaving: Animation[] = [];
  private cheer: Animation | null = null;

  constructor() {
    onTap('pause', () => this.onPause());
    onTap('hint', () => this.onHint());
    this.hearts.innerHTML = HEART.repeat(MAX_HEARTS);
    this.flies = Array.from({ length: 8 }, () => {
      const dot = document.createElement('i');
      dot.className = 'fly';
      document.body.append(dot);
      return dot;
    });
    window.addEventListener('resize', () => {
      this.track = null;
      if (!this.root.hidden) this.setProgress(this.share, false);
    });
  }

  show(title: string, hearts: number, hints: number, challenge = /^Level \d+0$/.test(title)): void {
    this.flightVersion++;
    this.leaving.forEach((animation) => animation.cancel());
    this.leaving = [];
    this.root.hidden = false;
    this.title.textContent = title;
    byId('hud-crown').toggleAttribute('hidden', !challenge);
    this.top.classList.toggle('challenge', challenge);
    this.combo(0);
    this.setHearts(hearts);
    this.setHints(hints);
    this.track = null;
    this.setProgress(0, false);
    this.cheer?.cancel();
    if (reducedMotion()) return;
    this.top.animate([{ transform: 'translateY(-110px)' }, { transform: 'none' }], { duration: 420, easing: SPRINGY });
    this.hint.animate([{ transform: 'translateY(130px)' }, { transform: 'none' }], { duration: 420, delay: 90, easing: SPRINGY, fill: 'backwards' });
  }

  hide(): void {
    this.flightVersion++;
    this.hidePointer();
    this.cheer?.cancel();
    this.streak.hidden = true;
    if (this.root.hidden) return;
    if (reducedMotion()) {
      this.root.hidden = true;
      return;
    }
    const away = { duration: 240, easing: 'ease-in', fill: 'forwards' } as const;
    this.leaving = [
      this.top.animate([{ transform: 'none' }, { transform: 'translateY(-110px)' }], away),
      this.hint.animate([{ transform: 'none' }, { transform: 'translateY(130px)' }], away),
    ];
    this.leaving[0].onfinish = () => {
      this.root.hidden = true;
    };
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
    this.setHearts(hearts);
    if (reducedMotion()) return;
    this.flash.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 550, easing: 'ease-out' });
    this.hearts.children[hearts]?.animate([
      { transform: 'scale(1.7) rotate(-14deg)' }, { transform: 'scale(0.84) rotate(6deg)' },
      { transform: 'scale(1.1) rotate(-3deg)' }, { transform: 'none' },
    ], { duration: 480, easing: 'ease-out' });
  }

  setHints(count: number): void {
    this.hintCount.textContent = String(count);
    this.hint.classList.toggle('empty', count === 0);
    this.hint.setAttribute('aria-label', `Hint, ${count} remaining`);
  }

  /** Draws the eye to the hint button when a player seems stuck, or shows that no hint is left. */
  nudgeHint(): void {
    if (reducedMotion()) return;
    this.hint.animate([0, -12, 12, -9, 9, 0].map((turn) => ({ transform: `rotate(${turn}deg)` })), 600);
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
    this.done.style.transform = `scaleX(${share})`;
    this.plane.style.transform = `translateX(${(share * this.track.width).toFixed(1)}px)`;
  }

  /** A drop of colour flies from the board to the little plane and pushes it on. */
  flyToPlane(x: number, y: number, color: string, share: number): void {
    if (this.root.hidden || this.leaving.length) return;
    if (reducedMotion()) {
      this.setProgress(share, false);
      return;
    }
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
      this.plane.firstElementChild!.animate([{ transform: 'scale(1.45)' }, { transform: 'none' }], { duration: 300, easing: SPRINGY });
    };
  }

  /** Keep consecutive clears visible without covering the playing area. */
  combo(streak: number): void {
    this.streak.hidden = streak < 2;
    if (this.streak.hidden) return;
    this.streakCount.textContent = `${streak}×`;
    this.streak.setAttribute('aria-label', `${streak} in a row`);
    if (!reducedMotion()) {
      this.streakCount.animate([{ transform: 'scale(1.35)' }, { transform: 'none' }], { duration: 220, easing: SPRINGY });
    }
  }

  /** A word of praise for many ropes without a mistake. */
  praise(word: string, color: string): void {
    this.praiseLabel.textContent = word;
    this.praiseLabel.style.setProperty('--ink', color);
    this.cheer?.cancel();
    if (reducedMotion()) {
      this.cheer = this.praiseLabel.animate([{ opacity: 1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], 1200);
      return;
    }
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
    this.pointer.style.transition = !glides || this.pointer.hidden || reducedMotion() ? 'none' : '';
    this.pointer.hidden = false;
    this.pointer.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  hidePointer(): void {
    this.pointer.hidden = true;
  }
}
