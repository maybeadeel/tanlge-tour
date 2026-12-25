import gsap from 'gsap';
import { bringBack, sendOff } from '../animations/motion';
import { COINS, WinStars, type Place } from '../animations/winStars';
import type { Sounds } from '../audio/sounds';
import { buzz } from '../haptics';
import { BOOST_FULL, startCharge } from '../core/boost';
import type { Mood } from '../levels/difficulty';
import { MILES_PER_GIFT } from '../rewards';
import type { Stage } from '../scene/stage';
import { byId, icon, onTap } from './dom';

export interface WinReport {
  stars: number;
  name: string;
  place: string;
  /** Miles towards the next gift before and after this level. The second may pass the limit. */
  milesBefore: number;
  milesAfter: number;
  button: string;
  /** Offers the way home next to the button. */
  mayLeave: boolean;
  mood?: Mood;
  /** Wins in a row, or 0 when this one does not count. */
  winStreak: number;
}

const WORDS: Record<number, [word: string, color: string]> = {
  3: ['Perfect!', '#ff4d5a'], 2: ['Great!', '#1fa6f0'], 1: ['Good job!', '#2fb65a'],
};

/** The first star hits its place, and the time to the next one. In seconds. */
const FIRST_STAR = 0.52;
const STAR_STEP = 0.23;

const placeOf = (element: Element): Place => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2, size: width };
};

/** Praise, stars and the way to the next gift, above and below the finished picture. */
export class WinScreen {
  onNext: () => void = () => {};
  onHome: () => void = () => {};
  private readonly root = byId('win');
  private readonly word = byId('win-word');
  private readonly stars = byId('win-stars');
  private readonly fill = byId('gift-fill');
  private readonly miles = byId('gift-text');
  private readonly sounds: Sounds;
  private readonly stage: Stage;
  private readonly flying: WinStars;
  private running: gsap.core.Timeline | null = null;

  constructor(sounds: Sounds, stage: Stage) {
    this.sounds = sounds;
    this.stage = stage;
    this.flying = new WinStars(stage);
    onTap('next', () => this.onNext());
    onTap('win-home', () => this.onHome());
  }

  show({ stars, name, place, milesBefore, milesAfter, button, mayLeave, mood = 'steady', winStreak }: WinReport): void {
    const [praise, color] = WORDS[stars];
    const word = mood === 'boss' ? 'Boss beaten!' : mood === 'hard' && stars < 3 ? 'Tough one!' : praise;
    this.root.classList.toggle('challenge', mood === 'boss');
    const run = byId('win-run');
    const charge = startCharge(winStreak);
    run.hidden = winStreak < 1;
    run.querySelector('span')!.textContent = `Win streak ${winStreak} · jet starts ${charge >= BOOST_FULL ? 'full' : `at ${charge}/${BOOST_FULL}`}`;
    this.word.style.setProperty('--ink', color);
    this.word.setAttribute('aria-label', word);
    this.word.innerHTML = [...word].map((letter) => `<span aria-hidden="true">${letter === ' ' ? '&nbsp;' : letter}</span>`).join('');
    this.stars.innerHTML = [0, 1, 2].map(() => icon('star')).join('');
    this.stars.setAttribute('aria-label', `${stars} of 3 stars`);
    byId('win-name').textContent = name;
    byId('win-place').textContent = place;
    byId('win-name').classList.toggle('long-name', name.length > 18);
    byId('next-text').textContent = button;
    byId('win-home').hidden = !mayLeave;
    bringBack(this.root);
    this.root.inert = false;

    const showMiles = (miles: number) => {
      this.fill.style.transform = `scaleX(${Math.min(1, miles / MILES_PER_GIFT)})`;
      this.miles.textContent = miles >= MILES_PER_GIFT
        ? 'Gift ready!'
        : `${Math.round(miles)} / ${MILES_PER_GIFT} miles`;
    };
    const parts = [run, this.root.querySelector('.caption'), this.root.querySelector('.gift-line'), this.root.querySelector('.win-ways')];
    this.stopShow();
    gsap.set([...this.word.children, ...this.stars.children, ...parts], { clearProps: 'all' });
    showMiles(milesBefore);
    // Everything lies where it will end up, so the flying things know where to go.
    const slots = [...this.stars.children].map(placeOf);
    const bar = this.fill.parentElement!.getBoundingClientRect();
    const timeline = gsap.timeline({ onUpdate: this.stage.invalidate });
    timeline.fromTo(this.word.children, { y: -60, scale: 0.2, rotate: -20, opacity: 0 }, {
      y: 0, scale: 1, rotate: 0, opacity: 1, duration: 0.5, ease: 'back.out(2.4)', stagger: 0.035,
    }, 0);
    // The places wait empty until the stars hit them, harder every time.
    [...this.stars.children].forEach((star, i) => {
      const at = FIRST_STAR + i * STAR_STEP;
      const lean = [-9, 0, 9][i];
      timeline.fromTo(star, { scale: 0, rotate: lean }, { scale: 1, duration: 0.3, ease: 'back.out(2)' }, 0.1 + i * 0.05);
      if (i >= stars) return;
      this.flying.shoot(timeline, i, slots[i], at, lean);
      timeline
        .to(star, { opacity: 0, duration: 0.08 }, at - 0.16)
        .call(() => {
          star.classList.add('on');
          this.sounds.play('star', [1, 1.122, 1.335][i]);
          buzz('medium');
        }, undefined, at)
        .set(star, { opacity: 1 }, at)
        .to(star, { keyframes: { scale: [1.75, 0.84, 1.1, 1] }, duration: 0.44, ease: 'sine.out' }, at);
    });
    if (stars === 3) this.flying.party(timeline, FIRST_STAR + 2 * STAR_STEP);
    timeline.fromTo(parts, { y: 90, opacity: 0 }, { y: 0, opacity: 1, duration: 0.4, ease: 'back.out(1.5)', stagger: 0.07, clearProps: 'transform' }, 0.4);
    if (milesAfter > milesBefore) {
      const reach = Math.min(1, milesAfter / MILES_PER_GIFT);
      const [from, to] = [
        { x: window.innerWidth / 2, y: window.innerHeight * 0.47, size: Math.min(210, window.innerWidth * 0.5) },
        { x: bar.left + bar.width * reach, y: bar.top + bar.height / 2, size: 0 },
      ];
      const end = this.flying.pay(timeline, from, to, FIRST_STAR + stars * STAR_STEP - 0.06, (i) => {
        showMiles(milesBefore + (milesAfter - milesBefore) * ((i + 1) / COINS));
        this.sounds.play('tick', 1.15 + i * 0.09);
        gsap.fromTo(this.miles, { scale: 1.22 }, { scale: 1, duration: 0.16, overwrite: true });
      });
      timeline.fromTo('#gift-box', { scale: 1.5, rotate: -14 }, { scale: 1, rotate: 0, duration: 0.6, ease: 'elastic.out(1.2, 0.35)', immediateRender: false }, end);
      if (reach === 1) timeline.call(() => this.sounds.play('unlock', 1.25), undefined, end);
    }
    // Once everything is there, a wave runs through the word.
    timeline.to(this.word.children, { keyframes: { y: [0, -13, 0] }, duration: 0.36, stagger: 0.05, ease: 'sine.inOut' }, FIRST_STAR + 3 * STAR_STEP + 0.1);
    this.running = timeline;
  }

  private stopShow(): void {
    this.running?.kill();
    this.running = null;
    this.flying.hide();
  }

  skip(): void {
    this.running?.progress(1);
  }

  /** Praise flies up, everything else drops down. The stamp can already be on its way. */
  hide(): void {
    this.stopShow();
    this.root.inert = true;
    const [top, bottom] = this.root.children;
    sendOff(this.root, 260, [top, 'transform', 'translateY(calc(-100% - 110px))'], [bottom, 'transform', 'translateY(calc(100% + 80px))']);
  }
}
