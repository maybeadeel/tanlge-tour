import gsap from 'gsap';
import { reducedMotion } from '../animations/motion';
import { levelsOf, LEVELS } from '../levels';
import { rewardsReady } from '../rewards';
import type { Save } from '../save';
import { byId, onTap } from './dom';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** Everything on the home screen that is not part of the table. */
export class Home {
  onPlay: () => void = () => {};
  onDaily: () => void = () => {};
  onMap: () => void = () => {};
  onRewards: () => void = () => {};
  onPassport: () => void = () => {};
  onRopes: () => void = () => {};
  onSettings: () => void = () => {};
  private readonly root = byId('home');

  constructor() {
    onTap('play', () => this.onPlay());
    onTap('open-daily', () => this.onDaily());
    onTap('open-map', () => this.onMap());
    onTap('route', () => this.onMap());
    onTap('open-rewards', () => this.onRewards());
    onTap('open-passport', () => this.onPassport());
    onTap('open-ropes', () => this.onRopes());
    onTap('open-settings', () => this.onSettings());
  }

  show(save: Save, today: string): void {
    this.fill(save, today);
    this.root.hidden = false;
    const [top, bottom] = [...this.root.children];
    gsap.killTweensOf([top, bottom, '.ticket-stub', '.ticket-tear']);
    gsap.set(['.ticket-stub', '.ticket-tear'], { clearProps: 'all' });
    if (reducedMotion()) {
      gsap.set([top, bottom], { clearProps: 'all' });
      return;
    }
    gsap.fromTo(top, { y: -110 }, { y: 0, duration: 0.45, ease: 'back.out(1.3)' });
    gsap.fromTo(bottom, { y: 340 }, { y: 0, duration: 0.5, ease: 'back.out(1.15)' });
  }

  fill(save: Save, today: string): void {
    const finished = save.next > LEVELS.length;
    const level = LEVELS[save.next - 1];
    byId('home-miles').querySelector('b')!.textContent = save.miles.toLocaleString('en');
    byId('play').classList.toggle('challenge', !!level?.challenge);
    byId('play').classList.toggle('large-number', save.next >= 100 && !finished);
    byId('ticket-mode').textContent = finished ? 'FREE' : level?.challenge ? 'CHALLENGE' : 'LEVEL';
    byId('ticket-number').textContent = finished ? '∞' : String(save.next);
    byId('play').setAttribute('aria-label', finished ? 'Free play' : `Play ${level.challenge ? 'challenge ' : ''}level ${save.next}`);
    byId('ropes-new').hidden = !save.newSkin;
    byId('rewards-new').hidden = !rewardsReady(save, today);
    const [, month, day] = today.split('-').map(Number);
    byId('daily-month').textContent = MONTHS[month - 1];
    byId('daily-day').textContent = String(day);
    byId('daily-done').hidden = save.dailyDone !== today;
    const name = finished ? 'Tour complete' : level.country.name;
    byId('route-name').textContent = name;
    byId('route').setAttribute('aria-label', `${name}, open world map`);
    const levels = finished ? LEVELS : levelsOf(level.country.id);
    const count = finished ? LEVELS.length : save.next - levels[0].number + 1;
    byId('route-count').textContent = `${count} / ${levels.length}`;
  }

  /** The stub of the ticket is torn off and the menu makes room for the board. */
  leave(tear: boolean): void {
    if (this.root.hidden) return;
    gsap.killTweensOf([...this.root.children]);
    const [top, bottom] = [...this.root.children];
    if (reducedMotion()) {
      this.root.hidden = true;
      return;
    }
    if (tear) {
      gsap.to('.ticket-stub', { x: 60, y: 90, rotate: 38, opacity: 0, duration: 0.45, ease: 'power2.in', transformOrigin: '0% 100%' });
      gsap.set('.ticket-tear', { opacity: 0 });
    }
    gsap.to(top, { y: -110, duration: 0.3, ease: 'power2.in' });
    gsap.to(bottom, { y: 360, duration: 0.42, delay: tear ? 0.14 : 0, ease: 'power2.in', onComplete: () => (this.root.hidden = true) });
  }
}
