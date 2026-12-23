import gsap from 'gsap';
import { reducedMotion } from '../animations/motion';
import type { Sounds } from '../audio/sounds';
import { buzz } from '../haptics';
import { MILES_PER_GIFT } from '../rewards';
import { byId, icon, onTap } from './dom';

export interface WinReport {
  stars: number;
  name: string;
  place: string;
  /** Miles towards the next gift before and after this level. The second may pass the limit. */
  milesBefore: number;
  milesAfter: number;
  button: string;
  challenge?: boolean;
}

const WORDS: Record<number, [word: string, color: string]> = {
  3: ['Perfect!', '#ff4d5a'], 2: ['Great!', '#1fa6f0'], 1: ['Good job!', '#2fb65a'],
};

/** Praise, stars and the way to the next gift, above and below the finished picture. */
export class WinScreen {
  onNext: () => void = () => {};
  private readonly root = byId('win');
  private readonly word = byId('win-word');
  private readonly stars = byId('win-stars');
  private readonly fill = byId('gift-fill');
  private readonly miles = byId('gift-text');
  private readonly sounds: Sounds;
  private running: gsap.core.Timeline | null = null;

  constructor(sounds: Sounds) {
    this.sounds = sounds;
    onTap('next', () => this.onNext());
  }

  show({ stars, name, place, milesBefore, milesAfter, button, challenge = false }: WinReport): void {
    const [praise, color] = WORDS[stars];
    const word = challenge ? 'Challenge won!' : praise;
    this.root.classList.toggle('challenge', challenge);
    this.word.style.setProperty('--ink', color);
    this.word.setAttribute('aria-label', word);
    this.word.innerHTML = [...word].map((letter) => `<span aria-hidden="true">${letter === ' ' ? '&nbsp;' : letter}</span>`).join('');
    this.stars.innerHTML = [0, 1, 2].map((i) => icon('star').replace('<svg', `<svg class="${i < stars ? 'on' : ''}"`)).join('');
    this.stars.setAttribute('aria-label', `${stars} of 3 stars`);
    byId('win-name').textContent = name;
    byId('win-place').textContent = place;
    byId('win-name').classList.toggle('long-name', name.length > 18);
    byId('next-text').textContent = button;
    this.root.hidden = false;

    const showMiles = (miles: number) => {
      this.fill.style.transform = `scaleX(${Math.min(1, miles / MILES_PER_GIFT)})`;
      this.miles.textContent = miles >= MILES_PER_GIFT
        ? 'Gift ready!'
        : `${Math.round(miles)} / ${MILES_PER_GIFT} miles`;
    };
    const parts = [this.root.querySelector('.caption'), this.root.querySelector('.gift-line'), byId('next')];
    this.running?.kill();
    gsap.set([...this.word.children, ...this.stars.children, ...parts], { clearProps: 'all' });
    if (reducedMotion()) {
      showMiles(milesAfter);
      return;
    }
    showMiles(milesBefore);
    const count = { miles: milesBefore };
    const timeline = gsap.timeline();
    timeline.fromTo(this.word.children, { y: -60, scale: 0.2, rotate: -20, opacity: 0 }, {
      y: 0, scale: 1, rotate: 0, opacity: 1, duration: 0.5, ease: 'back.out(2.4)', stagger: 0.035,
    }, 0);
    [...this.stars.children].forEach((star, i) => {
      const at = 0.32 + i * 0.17;
      timeline.fromTo(star, { scale: 0, rotate: -80 }, { scale: 1, rotate: [-9, 0, 9][i], duration: 0.42, ease: 'back.out(2.2)' }, at);
      if (i < stars) {
        timeline.call(() => {
          this.sounds.play('star', [1, 1.122, 1.335][i]);
          buzz('medium');
        }, undefined, at + 0.06);
      }
    });
    timeline.fromTo(parts, { y: 90, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'back.out(1.5)', stagger: 0.07, clearProps: 'transform' }, 0.4);
    timeline.to(count, { miles: milesAfter, duration: 0.6, ease: 'power1.inOut', onUpdate: () => showMiles(count.miles) }, 0.85);
    timeline.fromTo('#gift-box', { scale: 1 }, { scale: 1.3, duration: 0.14, yoyo: true, repeat: 1 }, 1.4);
    this.running = timeline;
  }

  skip(): void {
    this.running?.progress(1);
  }

  hide(): void {
    this.running?.kill();
    this.running = null;
    this.root.hidden = true;
  }
}
