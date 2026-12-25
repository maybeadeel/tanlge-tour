import gsap from 'gsap';
import { bringBack, comeIn, isThere, pop, sendOff } from '../animations/motion';
import type { Power } from '../core/powers';
import { volumeOf, type Save } from '../save';
import { byId, onTap } from './dom';
import './rewardCenter.css';

/** Seconds in which a heavy card falls and stops bouncing, and until it hits for the first time. */
const HEAVY_FALL = 0.7;
export const HEAVY_HIT = HEAVY_FALL / 2.75;

const cardOf = (screen: HTMLElement) => screen.firstElementChild as HTMLElement;

/** Lets a card jump onto the screen, or a heavy one fall onto it. What is on it follows piece by piece. */
export function openCard(id: string, isHeavy = false): void {
  const screen = byId(id);
  const card = cardOf(screen);
  bringBack(screen);
  card.inert = false;
  // The last way in may have been cut short.
  gsap.set([screen, card], { clearProps: 'opacity,transform' });
  gsap.fromTo(screen, { opacity: 0 }, { opacity: 1, duration: 0.16, overwrite: true });
  gsap.fromTo(card, isHeavy ? { scale: 1, y: -window.innerHeight * 0.9, rotate: 11 } : { scale: 0.5, y: 130, rotate: -7 }, {
    scale: 1, y: 0, rotate: 0, duration: isHeavy ? HEAVY_FALL : 0.46, ease: isHeavy ? 'bounce.out' : 'back.out(1.8)', overwrite: true,
  });
  comeIn([...card.children].filter((part) => !(part as HTMLElement).hidden), isHeavy ? HEAVY_HIT * 1000 : 70, 38);
}

/** A card on its way out no longer counts. */
export const isCardOpen = (id: string): boolean => isThere(byId(id));

/**
 * Lets a card drop off the screen. Whatever comes next does not wait for it, and the card can be opened again
 * at any time. Until it is gone, its shade still catches fingers, so a second tap never lands on the board.
 */
export function closeCard(id: string): void {
  const screen = byId(id);
  const card = cardOf(screen);
  card.inert = true;
  gsap.killTweensOf([screen, card]);
  sendOff(screen, 220, [card, 'transform', 'translateY(70px) scale(.7)'], [screen, 'opacity', '0']);
}

/** Pause and settings share one card. */
export class MenuCard {
  onResume: () => void = () => {};
  onRestart: () => void = () => {};
  onHome: () => void = () => {};
  onHelp: () => void = () => {};
  onChange: () => void = () => {};
  /** Called again and again while the finger is on the volume of the music. */
  onVolume: () => void = () => {};
  private readonly save: Save;
  private readonly volume = byId<HTMLInputElement>('set-music');

  constructor(save: Save) {
    this.save = save;
    onTap('resume', () => this.leave(this.onResume));
    onTap('menu-close', () => this.leave(this.onResume));
    onTap('restart', () => this.leave(this.onRestart));
    onTap('go-home', () => this.leave(this.onHome));
    onTap('menu-help', () => this.leave(this.onHelp));
    for (const key of ['sound', 'buzz'] as const) {
      byId<HTMLInputElement>(`set-${key}`).addEventListener('change', (event) => {
        save[key] = (event.target as HTMLInputElement).checked;
        this.onChange();
      });
    }
    this.volume.addEventListener('input', () => {
      save.volume = Number(this.volume.value);
      this.showVolume();
      pop(byId('music-level'));
      this.onVolume();
    });
  }

  get isOpen(): boolean {
    return isCardOpen('menu');
  }

  show(whilePlaying: boolean): void {
    byId('menu-title').textContent = whilePlaying ? 'Paused' : 'Settings';
    byId('resume').hidden = byId('menu-actions').hidden = byId('menu-help').hidden = !whilePlaying;
    byId<HTMLInputElement>('set-sound').checked = this.save.sound;
    byId<HTMLInputElement>('set-buzz').checked = this.save.buzz;
    this.volume.value = String(volumeOf(this.save));
    this.showVolume();
    openCard('menu');
  }

  private showVolume(): void {
    const volume = volumeOf(this.save);
    const text = volume === 0 ? 'Off' : `${volume}%`;
    byId('music-level').textContent = text;
    this.volume.setAttribute('aria-valuetext', text);
    this.volume.style.setProperty('--part', String(volume / 100));
  }

  leave(next: () => void = this.onResume): void {
    closeCard('menu');
    next();
  }
}

export class LostCard {
  onRetry: () => void = () => {};
  onHome: () => void = () => {};
  onKeep: () => void = () => {};

  constructor() {
    onTap('keep', () => this.leave(this.onKeep));
    onTap('retry', () => this.leave(this.onRetry));
    onTap('lost-home', () => this.leave(this.onHome));
  }

  get isOpen(): boolean {
    return isCardOpen('lost');
  }

  back(): void {
    if (this.isOpen) this.leave(this.onHome);
  }

  /** `price` is null when the player cannot pay for a second chance. */
  show(share: number, price: number | null, winStreak: number): void {
    const percent = Math.round(share * 100);
    byId('keep').hidden = price === null;
    byId('keep').setAttribute('aria-label', `Keep going with two hearts for ${price} hints`);
    byId('keep-price').textContent = String(price);
    byId('at-stake').hidden = winStreak < 2;
    byId('at-stake').querySelector('span')!.textContent = price === null ? `Your win streak of ${winStreak} ends` : `Keep going to save your win streak of ${winStreak}`;
    byId('lost-text').textContent = percent >= 75 ? `So close: ${percent}% done!` : `${percent}% done`;
    openCard('lost', true);
    gsap.fromTo('#lost-fill', { scaleX: 0 }, { scaleX: share, duration: 0.8, delay: HEAVY_HIT + 0.25, ease: 'back.out(1.4)' });
    // The heart breaks when the card hits the board.
    for (const [half, side] of [['.half.left', -1], ['.half.right', 1]] as const) {
      gsap.fromTo(half, { x: 0, y: 0, rotate: 0 }, { x: side * 10, y: 3, rotate: side * 14, duration: 1, delay: HEAVY_HIT + 0.2, ease: 'elastic.out(1.4, 0.32)' });
    }
  }

  private leave(next: () => void): void {
    closeCard('lost');
    next();
  }
}

/** None left of a helper: here is one more. */
export class RefillCard {
  onTake: (power: Power) => void = () => {};
  onLeave: () => void = () => {};
  private power: Power = 'bomb';

  constructor() {
    onTap('refill-take', () => this.leave(() => this.onTake(this.power)));
    onTap('refill-close', () => this.leave(this.onLeave));
  }

  get isOpen(): boolean {
    return isCardOpen('refill');
  }

  show(power: Power, name: string): void {
    this.power = power;
    byId('refill-sign').setAttribute('href', `#p-${power}`);
    byId('refill-title').textContent = `No ${name}s left`;
    byId('refill-text').textContent = `Take one more ${name} for this level.`;
    openCard('refill');
    byId('refill-take').focus({ preventScroll: true });
  }

  leave(next: () => void = this.onLeave): void {
    closeCard('refill');
    next();
  }
}

/** Gold corners and a star clasp on a tiny travelling trunk. */
export const chestArt = `
  <ellipse cx="51" cy="76" rx="40" ry="5" fill="#082f4d" opacity=".22"/>
  <g stroke="#653619" stroke-width="3" stroke-linejoin="round">
    <path d="M12 35h76v31q0 8-8 8H20q-8 0-8-8Z" fill="#c95b28"/>
    <path d="M9 39V27q0-14 14-14h54q14 0 14 14v12Z" fill="#ff9146"/>
    <path d="M18 72V39h10v34Zm54 1V39h10v33Z" fill="#ffb918"/>
    <path d="M18 38V26q0-10 9-13h8q-7 5-7 15v10Zm64 0V26q0-10-9-13h-8q7 5 7 15v10Z" fill="#ffda51"/>
    <rect x="8" y="33" width="84" height="11" rx="3" fill="#ffbe31"/>
    <path d="M37 33h26v16q0 10-13 14-13-4-13-14Z" fill="#ffda51"/>
  </g>
  <path d="m50 37 3 6 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z" fill="#a3451e"/>
  <path d="M33 20h34M13 36h20m34 0h20" stroke="#fff3ad" stroke-width="3" stroke-linecap="round"/>
  <path fill="#fff7c2" d="m14 1 3 9 9 3-9 3-3 9-3-9-9-3 9-3Zm76 3 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/>`;
