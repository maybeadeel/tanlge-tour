import gsap from 'gsap';
import { reducedMotion } from '../animations/motion';
import type { Sounds } from '../audio/sounds';
import type { Country } from '../levels/countries';
import { SKINS, unlockText, type Gift } from '../rewards';
import type { Save } from '../save';
import { patternCanvas } from '../scene/table';
import { byId, icon, onPress, onTap } from './dom';
import { drawRopeSample, SKIN_NAMES } from './ropeSample';
import './rewardCenter.css';

/** Lets a card jump onto the screen. */
function open(id: string): void {
  const screen = byId(id);
  screen.hidden = false;
  if (reducedMotion()) return;
  gsap.fromTo(screen, { opacity: 0 }, { opacity: 1, duration: 0.16, overwrite: true });
  const card = screen.firstElementChild;
  gsap.fromTo(card, { scale: 0.7, y: 40 }, { scale: 1, y: 0, duration: 0.34, ease: 'back.out(1.9)', overwrite: true });
}

const close = (id: string): void => {
  byId(id).hidden = true;
};

/** Pause and settings share one card. */
export class MenuCard {
  onResume: () => void = () => {};
  onRestart: () => void = () => {};
  onHome: () => void = () => {};
  onChange: () => void = () => {};
  private readonly save: Save;

  constructor(save: Save) {
    this.save = save;
    onTap('resume', () => this.leave(this.onResume));
    onTap('menu-close', () => this.leave(this.onResume));
    onTap('restart', () => this.leave(this.onRestart));
    onTap('go-home', () => this.leave(this.onHome));
    for (const key of ['sound', 'buzz', 'calm'] as const) {
      byId<HTMLInputElement>(`set-${key}`).addEventListener('change', (event) => {
        save[key] = (event.target as HTMLInputElement).checked;
        this.onChange();
      });
    }
  }

  get isOpen(): boolean {
    return !byId('menu').hidden;
  }

  show(whilePlaying: boolean): void {
    byId('menu-title').textContent = whilePlaying ? 'Paused' : 'Settings';
    byId('resume').hidden = byId('menu-actions').hidden = !whilePlaying;
    byId<HTMLInputElement>('set-sound').checked = this.save.sound;
    byId<HTMLInputElement>('set-buzz').checked = this.save.buzz;
    byId<HTMLInputElement>('set-calm').checked = reducedMotion();
    open('menu');
  }

  leave(next: () => void = this.onResume): void {
    close('menu');
    next();
  }
}

export class LostCard {
  onRetry: () => void = () => {};
  onHome: () => void = () => {};

  constructor() {
    onTap('retry', () => this.leave(this.onRetry));
    onTap('lost-home', () => this.leave(this.onHome));
  }

  get isOpen(): boolean {
    return !byId('lost').hidden;
  }

  back(): void {
    if (this.isOpen) this.leave(this.onHome);
  }

  show(share: number): void {
    const percent = Math.round(share * 100);
    byId('lost-text').textContent = percent >= 75 ? `So close: ${percent}% done!` : `${percent}% done`;
    open('lost');
    const fill = byId('lost-fill');
    if (reducedMotion()) {
      gsap.set(fill, { scaleX: share });
      return;
    }
    gsap.fromTo(fill, { scaleX: 0 }, { scaleX: share, duration: 0.6, delay: 0.2, ease: 'power2.out' });
    gsap.fromTo('.half.left', { x: 0, rotate: 0 }, { x: -9, rotate: -13, duration: 0.5, delay: 0.2, ease: 'back.out(3)' });
    gsap.fromTo('.half.right', { x: 0, rotate: 0 }, { x: 9, rotate: 13, duration: 0.5, delay: 0.2, ease: 'back.out(3)' });
  }

  private leave(next: () => void): void {
    close('lost');
    next();
  }
}

/** The wardrobe: ropes the player has won. */
export class RopesCard {
  onChange: () => void = () => {};
  private readonly save: Save;
  private changed = false;
  private readonly list = byId('skins');
  private readonly note = byId('ropes-note');
  private readonly count = document.createElement('span');
  private previous: HTMLElement | null = null;

  constructor(save: Save) {
    this.save = save;
    byId('ropes-title').textContent = 'Ropes';
    byId('ropes-title').append(this.count);
    this.note.setAttribute('role', 'status');
    this.note.setAttribute('aria-live', 'polite');
    onTap('ropes-close', () => this.leave());
    byId('ropes').addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.leave();
    });
  }

  get isOpen(): boolean {
    return !byId('ropes').hidden;
  }

  show(): void {
    this.changed = false;
    this.save.newSkin = false;
    this.previous = document.activeElement as HTMLElement | null;
    byId('home').inert = true;
    this.fill();
    open('ropes');
    this.list.scrollTop = 0;
    byId('ropes-close').focus({ preventScroll: true });
  }

  leave(): void {
    close('ropes');
    byId('home').inert = false;
    if (this.changed) this.onChange();
    this.previous?.focus({ preventScroll: true });
  }

  private fill(): void {
    const { skins, skin } = this.save;
    this.count.textContent = `${skins.length} / ${SKINS.length}`;
    this.note.textContent = `${SKIN_NAMES[skin]} equipped`;
    const order = [skin, ...skins.filter((id) => id !== skin), ...SKINS.map((_, i) => i).filter((i) => !skins.includes(i))];
    this.list.replaceChildren(...order.map((i) => {
      const item = SKINS[i];
      const owned = skins.includes(i);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'rope-choice';
      button.dataset.rarity = item.rarity;
      button.setAttribute('aria-label', `${item.name}, ${item.rarity}, ${owned ? 'equip' : 'locked, ' + unlockText(item)}`);
      if (owned) button.setAttribute('aria-pressed', String(i === skin));
      button.innerHTML = `<small>${item.rarity}</small><span>${item.name}</span><i>${icon(owned ? 'check' : 'lock')}</i>`;
      const canvas = document.createElement('canvas');
      drawRopeSample(canvas, i, 110, 66);
      button.querySelector('span')!.before(canvas);
      onPress(button, () => {
        this.list.querySelector('.preview')?.classList.remove('preview');
        if (!owned) {
          button.classList.add('preview');
          this.note.textContent = `${item.name} · ${unlockText(item)}`;
          return;
        }
        this.note.textContent = `${item.name} equipped`;
        if (i === this.save.skin) return;
        this.list.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-pressed', 'true');
        this.save.skin = i;
        this.changed = true;
      });
      return button;
    }));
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

/** Reveals the reward that was saved before the animation began. */
export function showGift(gift: Gift, sounds: Sounds): Promise<void> {
  const chest = byId('gift').querySelector('.gift-big')!;
  chest.setAttribute('viewBox', '0 0 100 84');
  chest.innerHTML = chestArt;
  const prize = byId('gift-prize');
  if (gift.kind === 'skin') {
    const canvas = document.createElement('canvas');
    drawRopeSample(canvas, gift.skin, 170, 150);
    prize.replaceChildren(canvas);
  } else {
    prize.innerHTML = icon('bulb');
  }
  const title = byId('gift-title');
  title.textContent = gift.kind === 'skin' ? SKIN_NAMES[gift.skin] : `+${gift.count} ${gift.count === 1 ? 'hint' : 'hints'}`;
  if (gift.kind === 'skin') {
    const label = document.createElement('small');
    label.textContent = SKINS[gift.skin].rarity + ' rope';
    title.prepend(label);
  }
  open('gift');
  byId('gift-take').focus({ preventScroll: true });
  sounds.play('gift');
  let opening: gsap.core.Timeline | null = null;
  if (reducedMotion()) {
    gsap.set('.gift-big', { opacity: 0 });
  } else {
    opening = gsap.timeline()
      .set('.gift-big', { opacity: 1, scale: 1, rotate: 0 })
      .set([prize, '#gift-title', '#gift-take'], { opacity: 0 })
      .to('.gift-big', { keyframes: { rotate: [0, -9, 9, -12, 12, 0] }, duration: 0.5, ease: 'none' }, 0.2)
      .to('.gift-big', { scale: 1.6, opacity: 0, duration: 0.22, ease: 'power2.in' }, 0.7)
      .fromTo(prize, { scale: 0.2, opacity: 0 }, { scale: 1.12, opacity: 1, duration: 0.5, ease: 'back.out(2.4)' }, 0.86)
      .fromTo('#gift-title', { scale: 0.4, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.36, ease: 'back.out(2)' }, 1)
      .to('#gift-take', { opacity: 1, duration: 0.2 }, 1.1);
  }
  return new Promise((resolve) => {
    const listening = new AbortController();
    byId('gift').addEventListener('click', (event) => {
      // The first tap opens the box at once, the next one takes what is inside.
      if (opening && opening.progress() < 1) {
        opening.progress(1);
        return;
      }
      if (!byId('gift-take').contains(event.target as Node)) return;
      listening.abort();
      gsap.set(['#gift-title', '#gift-take', prize], { clearProps: 'all' });
      close('gift');
      resolve();
    }, { signal: listening.signal });
  });
}

/**
 * Sweeps over the screen when a new country begins. `change` runs while everything is covered,
 * and the sweep waits for it. A tap shortens the greeting.
 */
export async function sweepTo(country: Country, sounds: Sounds, change: () => Promise<void>): Promise<void> {
  const screen = byId('arrival');
  screen.style.setProperty('--accent', country.table.base);
  screen.style.setProperty('--deep', country.table.deep);
  screen.style.backgroundImage = `url(${patternCanvas(country.table).toDataURL()})`;
  byId('arrival-word').textContent = country.greeting;
  byId('arrival-name').textContent = country.name.toUpperCase();
  screen.hidden = false;
  if (reducedMotion()) {
    await change();
    await new Promise((resolve) => setTimeout(resolve, 700));
    screen.hidden = true;
    return;
  }
  sounds.play('whoosh', 0.8);
  gsap.fromTo('.arrival-plane', { x: '-68vw', y: 44, rotate: 4 }, { x: '68vw', y: -46, rotate: -16, duration: 1.75, delay: 0.08, ease: 'none', overwrite: true });
  gsap.fromTo('.arrival-label', { scale: 0.3, rotate: -16, opacity: 0 }, { scale: 1, rotate: -3, opacity: 1, duration: 0.5, delay: 0.26, ease: 'back.out(2)', overwrite: true });
  await gsap.fromTo(screen, { clipPath: 'polygon(100% 0, 100% 0, 130% 100%, 130% 100%)' }, {
    clipPath: 'polygon(-30% 0, 100% 0, 130% 100%, 0% 100%)', duration: 0.42, ease: 'power2.inOut',
  });
  gsap.set(screen, { clipPath: 'none' });
  const greeting = new Promise<void>((resolve) => {
    setTimeout(resolve, 1050);
    screen.addEventListener('pointerdown', () => resolve(), { once: true });
  });
  await Promise.all([change(), greeting]);
  sounds.play('whoosh', 1.1);
  await gsap.fromTo(screen, { clipPath: 'polygon(-30% 0, 130% 0, 130% 100%, 0% 100%)' }, {
    clipPath: 'polygon(-30% 0, -30% 0, 0% 100%, 0% 100%)', duration: 0.38, ease: 'power2.inOut',
  });
  screen.hidden = true;
}
