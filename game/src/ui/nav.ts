import { bringBack, isThere, sendOff } from '../animations/motion';
import { byId, onPress } from './dom';
import './nav.css';

/** From left to right. Home sits in the middle, right under the thumb. */
const PLACES = ['map', 'passport', 'home', 'ropes', 'rewards'] as const;
export type Place = (typeof PLACES)[number];

/** A whole screen next to home. */
export interface Page {
  readonly root: HTMLElement;
  /** Fills the page. It is on the screen already, so it can be measured. */
  open(): void;
  /** Lets go of timers and pictures. Nobody sees the page any more. */
  close(): void;
}

/** A page that has left stays outside until it is hidden. */
const SLIDE: KeyframeAnimationOptions = { duration: 430, easing: 'cubic-bezier(.4, .5, .15, 1)', fill: 'forwards' };
/** On its way a page is a card that lies a little farther back. `side` is where it comes from or goes to. */
const outside = (side: number): Keyframe => ({ transform: `translateX(${side * 100}%) scale(.8) rotate(${side * 4}deg)` });
const SPRINGY = 'cubic-bezier(.3, 1.25, .5, 1)';

/** The bar at the bottom. It shows where the player is, and slides the pages in and out. */
export class Nav {
  /** Called right after the player has gone somewhere. `side` is 1 for a place on the right. */
  onGo: (place: Place, side: number) => void = () => {};
  private readonly root = byId('nav');
  private readonly spot = this.root.querySelector('.nav-spot')!;
  private readonly buttons = [...this.root.querySelectorAll<HTMLButtonElement>('button')];
  private readonly pages: Readonly<Record<Exclude<Place, 'home'>, Page>>;
  private current: Place = 'home';
  /** Finishes the last change at once when the player is quicker than the pages. */
  private settle: () => void = () => {};

  constructor(pages: Readonly<Record<Exclude<Place, 'home'>, Page>>) {
    this.pages = pages;
    for (const button of this.buttons) onPress(button, () => this.go(button.dataset.place as Place));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && this.isShown) this.go('home');
    });
    this.mark();
  }

  get place(): Place {
    return this.current;
  }

  get isShown(): boolean {
    return isThere(this.root);
  }

  /** A red dot: something is waiting there. */
  badge(place: Place, isOn: boolean): void {
    this.button(place).classList.toggle('new', isOn);
  }

  show(): void {
    if (this.isShown) return;
    bringBack(this.root);
    this.root.inert = false;
    this.root.animate([{ transform: 'translateY(130%)' }, { transform: 'none' }], { duration: 420, easing: SPRINGY });
    // The signs jump up one after the other as soon as the bar is there.
    this.buttons.forEach((button, i) => button.firstElementChild!.animate([
      { translate: '0 34px', scale: 0.3 }, { translate: '0 -13px', scale: 1.22, offset: 0.55 }, { translate: '0 0', scale: 1 },
    ], { duration: 460, delay: 130 + i * 55, easing: 'ease-out', fill: 'backwards' }));
  }

  /** A level begins: back to home without being asked, and the bar makes room for the board. */
  leave(): void {
    if (!this.isShown) return;
    this.turnTo('home');
    // A finger that is quicker than the bar must not open a page over the board.
    this.root.inert = true;
    sendOff(this.root, 260, [this.root, 'transform', 'translateY(130%)']);
  }

  go(place: Place): void {
    if (place === this.current) return;
    const side = PLACES.indexOf(place) > PLACES.indexOf(this.current) ? 1 : -1;
    this.turnTo(place);
    this.onGo(place, side);
  }

  /** Fills the page on the screen once more. */
  refill(): void {
    this.page?.open();
  }

  private turnTo(place: Place): void {
    if (place === this.current) return;
    this.settle();
    const old = this.page;
    const side = Math.sign(PLACES.indexOf(place) - PLACES.indexOf(this.current));
    this.current = place;
    const next = this.page;
    this.mark();
    // The spot stretches on its way like a drop, and the sign on it shakes with joy.
    this.spot.animate({ scale: ['1 1', '1.5 .76', '.86 1.16', '1.04 .97', '1 1'] }, { duration: 520, easing: 'ease-out', pseudoElement: '::before' });
    this.button(place).firstElementChild!.animate(
      { rotate: ['0deg', `${side * -26}deg`, `${side * 17}deg`, `${side * -7}deg`, '0deg'], scale: [1, 0.7, 1.28, 0.95, 1] }, { duration: 620, easing: 'ease-out' },
    );
    byId('home').inert = place !== 'home';
    // A page on its way out no longer answers, so a quick finger reaches PLAY through it.
    if (old) old.root.inert = true;
    const slides: Animation[] = [];
    const slide = () => {
      if (next) {
        next.root.hidden = false;
        next.open();
      }
      for (const page of [old, next]) page?.root.classList.add('sliding');
      if (next) slides.push(next.root.animate([outside(side), { transform: 'none' }], SLIDE));
      if (old) slides.push(old.root.animate([{ transform: 'none' }, outside(-side)], SLIDE));
      slides[0].onfinish = this.settle;
    };
    // A page is a lot of work. The bar answers the finger first, and the page follows with the next picture.
    let waiting = next ? requestAnimationFrame(() => {
      waiting = requestAnimationFrame(slide);
    }) : 0;
    this.settle = () => {
      this.settle = () => {};
      cancelAnimationFrame(waiting);
      if (old) {
        old.root.hidden = true;
        old.root.inert = false;
        old.close();
      }
      for (const way of slides) way.cancel();
      for (const page of [old, next]) page?.root.classList.remove('sliding');
    };
    if (!next) slide();
  }

  private get page(): Page | null {
    return this.current === 'home' ? null : this.pages[this.current];
  }

  private button(place: Place): HTMLButtonElement {
    return this.buttons[PLACES.indexOf(place)];
  }

  private mark(): void {
    this.root.dataset.at = this.current;
    this.root.style.setProperty('--at', String(PLACES.indexOf(this.current)));
    for (const button of this.buttons) {
      if (button.dataset.place === this.current) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
  }
}
