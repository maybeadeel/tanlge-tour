import gsap from 'gsap';
import { LEVELS, levelsOf } from '../levels';
import type { Save } from '../save';
import { byId, onTap } from './dom';
import './home.css';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** What lies around the stamp on the home screen: the way ahead, the ticket and the daily puzzle. */
export class Home {
  onPlay: () => void = () => {};
  onDaily: () => void = () => {};
  onSettings: () => void = () => {};
  private readonly root = byId('home');
  /** The share of the way where the player saw the plane last. */
  private flown = 0;

  constructor() {
    onTap('play', () => this.onPlay());
    onTap('open-daily', () => this.onDaily());
    onTap('open-settings', () => this.onSettings());
  }

  /** `after` is how many seconds the stamp needs to make room. */
  show(save: Save, today: string, after = 0): void {
    this.fill(save, today);
    this.root.hidden = this.root.inert = false;
    const [top, bottom] = [...this.root.children];
    const rows = [...bottom.children];
    gsap.killTweensOf([top, bottom, ...rows, '.ticket-stub', '.ticket-tear']);
    gsap.set([top, bottom, ...rows, '.ticket-stub', '.ticket-tear'], { clearProps: 'all' });
    // The buttons grow where they are, so an early finger finds them already.
    gsap.from(top, { y: -20, opacity: 0, duration: 0.35, ease: 'power2.out', clearProps: 'transform,opacity' });
    gsap.from(rows, { y: 20, scale: 0.9, opacity: 0, duration: 0.42, delay: after + 0.08, stagger: 0.07, ease: 'back.out(1.8)', clearProps: 'transform,opacity' });
    const line = this.root.querySelector<HTMLElement>('.route-line')!;
    const way = { done: Number(line.style.getPropertyValue('--done')) };
    // In a new country it starts from the beginning.
    const from = Math.min(this.flown, way.done);
    this.flown = way.done;
    gsap.from(way, { done: from, duration: 0.9, delay: after + 0.6, ease: 'power2.inOut', onUpdate: () => line.style.setProperty('--done', String(way.done)) });
  }

  fill(save: Save, today: string): void {
    const isDone = save.next > LEVELS.length;
    const mood = LEVELS[save.next - 1]?.mood ?? 'steady';

    const run = byId('home-run');
    run.hidden = save.winStreak < 1;
    run.querySelector('span')!.textContent = String(save.winStreak);
    run.setAttribute('aria-label', `Win streak ${save.winStreak}`);

    const ticket = byId('play');
    ticket.classList.toggle('challenge', mood === 'boss');
    ticket.classList.toggle('hard', mood === 'hard');
    ticket.classList.toggle('large-number', save.next >= 100 && !isDone);
    byId('ticket-crown').style.display = mood === 'boss' ? '' : 'none';
    byId('ticket-mode').textContent = mood === 'boss' ? '' : mood === 'hard' ? 'HARD' : isDone ? 'FREE' : 'LEVEL';
    byId('ticket-number').textContent = isDone ? '∞' : String(save.next);
    ticket.setAttribute('aria-label', isDone ? 'Free play' : `Play ${mood === 'boss' ? 'challenge ' : mood === 'hard' ? 'hard ' : ''}level ${save.next}`);

    const [, month, day] = today.split('-').map(Number);
    const isSolved = save.dailyDone === today;
    byId('daily-month').textContent = MONTHS[month - 1];
    byId('daily-day').textContent = String(day);
    byId('daily-text').textContent = isSolved ? 'Daily puzzle done' : 'Daily puzzle';
    byId('daily-sign').setAttribute('href', isSolved ? '#i-check' : '#i-arrow');
    byId('open-daily').classList.toggle('done', isSolved);
    this.setRoute(save);
  }

  /** How far the plane has come on its way to the next country. */
  private setRoute({ next }: Save): void {
    const level = LEVELS[next - 1];
    const route = byId('route');
    const levels = level ? levelsOf(level.country.id) : LEVELS;
    const left = level ? levels[levels.length - 1].number - next + 1 : 0;
    const goal = LEVELS[next - 1 + left]?.country.name ?? 'the finish';
    const text = level ? `${left} ${left === 1 ? 'level' : 'levels'} to ${goal}` : 'Tour complete';
    byId('route-text').textContent = text;
    route.setAttribute('aria-label', text);
    route.querySelector<HTMLElement>('.route-line')!.style.setProperty('--done', String(1 - left / levels.length));
  }

  /** The stub of the ticket is torn off and the menu makes room for the board. */
  leave(tear: boolean): void {
    if (this.root.hidden) return;
    this.root.inert = true;
    const [top, bottom] = [...this.root.children];
    gsap.killTweensOf([top, bottom, ...bottom.children]);
    if (tear) {
      gsap.to('.ticket-stub', { x: 60, y: 90, rotate: 38, opacity: 0, duration: 0.36, ease: 'power2.in', transformOrigin: '0% 100%' });
      gsap.set('.ticket-tear', { opacity: 0 });
    }
    gsap.to(top, { y: -110, duration: 0.26, ease: 'power2.in' });
    gsap.to(bottom, { y: 420, duration: 0.32, delay: tear ? 0.1 : 0, ease: 'power2.in', onComplete: () => (this.root.hidden = true) });
  }
}
