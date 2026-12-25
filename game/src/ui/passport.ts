import gsap from 'gsap';
import { comeIn, removeWith } from '../animations/motion';
import type { Sounds } from '../audio/sounds';
import { buzz } from '../haptics';
import { COUNTRIES, type Country } from '../levels/countries';
import { LEVELS, levelsOf, type Level } from '../levels';
import type { Save } from '../save';
import { labelOf } from '../scene/boardView';
import { cutTeeth, drawPostmark, paintStamp, postmarkInk, STAMP_HEIGHT, STAMP_WIDTH } from '../scene/stampArt';
import { byId, icon, nextFrame, onPress, onTap } from './dom';
import type { Page } from './nav';
import { currentStop, DestinationPicker } from './destinationPicker';

const MAX_PAINTED = 24;
/** Stamps look glued in by hand. */
const LEANS = [-2.2, 1.6, 1.2, -1.4];

/** The album with all stamps of the tour. Earned ones are painted, the others are blank paper. */
export class Passport implements Page {
  onPlay: (level: Level) => void = () => {};
  private readonly save: Save;
  readonly root = byId('passport');
  private readonly pages = byId('passport-pages');
  private readonly picker = new DestinationPicker('passport-picker', (country) => this.turn(country));
  private revision = 0;
  /** The page from which the player went to play an old stamp again. */
  private bookmark: Country | null = null;
  /** Painted stamps are kept, so the album opens at once the next time. */
  private readonly painted = new Map<string, HTMLCanvasElement>();
  /** Ends the ceremony for a finished country. */
  private awarded: (() => void) | null = null;

  constructor(save: Save) {
    this.save = save;
    onTap('passport-next', () => this.awarded?.());
  }

  open(country = this.bookmark ?? currentStop(this.save.next)): void {
    this.bookmark = null;
    byId('passport-total').textContent = `${Object.keys(this.save.stars).length} / ${LEVELS.length} stamps`;
    this.turn(country);
  }

  close(): void {
    this.revision++;
    this.pages.replaceChildren();
  }

  /** The painted stamps have been lost. */
  forget(): void {
    this.painted.clear();
  }

  /** The back button of Android also ends the ceremony. Returns false when there is none. */
  back(): boolean {
    if (!this.awarded) return false;
    this.awarded();
    return true;
  }

  /** Mount just one destination. Changing pages cancels any pending paint work. */
  private turn(country: Country): void {
    this.picker.set(country);
    const slots: { slot: HTMLElement; level: Level }[] = [];
    this.pages.replaceChildren(this.countryPage(country.id, slots));
    this.pages.scrollTop = 0;
    this.pages.querySelector('.stamp-play')?.scrollIntoView({ block: 'nearest' });
    // Those in sight come in. Whoever scrolls down finds the others in their places.
    const { height } = this.pages.getBoundingClientRect();
    comeIn([...this.pages.querySelectorAll('.country-top, .stamp')].filter((part) => {
      const { top, bottom } = part.getBoundingClientRect();
      return bottom > 0 && top < height * 1.4;
    }), 110, 26);
    void this.paint(slots, ++this.revision);
  }

  /** A country is finished: the album opens and the big stamp comes down. Stays open until `putAway`. */
  async award(country: Country, sounds: Sounds): Promise<void> {
    const title = byId('passport-title');
    this.root.classList.add('award');
    title.textContent = `${country.name} complete!`;
    this.root.hidden = false;
    this.open(country);
    byId('passport-next').focus({ preventScroll: true });
    const page = this.pages.firstElementChild!;
    const visa = page.querySelector('.visa') ?? page.querySelector('.country-top');
    sounds.play('whoosh', 0.9);
    const ceremony = gsap.timeline()
      .fromTo(this.root, { yPercent: 100 }, { yPercent: 0, duration: 0.42, ease: 'power3.out', clearProps: 'transform' })
      .fromTo(visa, { scale: 3.4, rotate: -24, autoAlpha: 0 }, { scale: 1, rotate: 14, autoAlpha: 0.88, duration: 0.24, ease: 'power3.in' }, 0.75)
      .call(() => {
        sounds.play('slam');
        sounds.play('cheer');
        buzz('heavy');
        if (visa) this.shock(page, visa, country);
      })
      .fromTo(page, { x: 0, y: 0 }, { keyframes: { x: [0, -7, 6, -3, 0], y: [0, 14, -7, 3, 0] }, duration: 0.4, clearProps: 'transform' });
    await new Promise<void>((resolve) => {
      this.awarded = resolve;
    });
    this.awarded = null;
    ceremony.progress(1, true);
    this.root.classList.remove('award');
    title.textContent = 'Passport';
  }

  /** The big stamp hits the page: a ring of dust, scraps of paper, and every stamp jumps when the blow reaches it. */
  private shock(page: Element, visa: Element, { ink }: Country): void {
    const { left, top, width, height } = visa.getBoundingClientRect();
    const [x, y] = [left + width / 2, top + height / 2];
    const part = (name: string, color: string, frames: Keyframe[], duration: number) => {
      const element = document.createElement('i');
      element.className = name;
      element.style.cssText = `left:${x}px;top:${y}px;background:${color}`;
      this.root.append(element);
      removeWith(element, frames, duration);
    };
    part('shock-ring', 'none', [{ scale: 0.3, opacity: 1 }, { scale: 3.6, opacity: 0 }], 520);
    const colors = [ink, '#ffc531', '#ff4d5a', '#1fa6f0', '#2fb65a'];
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2 + Math.random() * 0.2;
      const reach = 90 + Math.random() * 170;
      const [across, down] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
      const spin = Math.random() * 900 - 450;
      part('shock-scrap', colors[i % colors.length], [
        { translate: '0 0', rotate: '0deg', opacity: 1, easing: 'cubic-bezier(.1, .7, .4, 1)' },
        { translate: `${across}px ${down}px`, rotate: `${spin * 0.6}deg`, opacity: 1, offset: 0.45 },
        { translate: `${across * 1.15}px ${down + 240}px`, rotate: `${spin}deg`, opacity: 0 },
      ], 1000 + Math.random() * 500);
    }
    for (const stamp of page.querySelectorAll('.stamp')) {
      const box = stamp.getBoundingClientRect();
      const [dx, dy] = [box.left + box.width / 2 - x, box.top + box.height / 2 - y];
      const away = Math.hypot(dx, dy) || 1;
      const push = 2200 / (away + 90);
      stamp.animate({
        translate: ['0 0', `${(dx / away) * push}px ${(dy / away) * push - 10}px`, '0 0'], scale: [1, 1.13, 0.96, 1], rotate: ['0deg', `${push * 0.5}deg`, `${push * -0.25}deg`, '0deg'],
      }, { duration: 480, delay: away * 0.85, easing: 'ease-out' });
    }
  }

  /** Closes the album after a ceremony. */
  putAway(): void {
    this.root.hidden = true;
    this.close();
  }

  private countryPage(id: Country['id'], slots: { slot: HTMLElement; level: Level }[]): HTMLElement {
    const country = COUNTRIES[id];
    const levels = levelsOf(id);
    const done = levels.filter(({ picture }) => this.save.stars[picture.id]).length;
    const page = document.createElement('section');
    page.className = 'country';
    page.style.setProperty('--accent', country.ink);
    const stars = levels.reduce((sum, level) => sum + (this.save.stars[level.picture.id] || 0), 0);
    const hasVisa = done === levels.length && id !== 'welcome';
    page.innerHTML = `<div class="country-top">
      <h3>${done} / ${levels.length} stamps</h3>
      <b>${icon('star')}${stars} / ${3 * levels.length}</b>
    </div><div class="stamps"></div>`;
    page.classList.toggle('sealed', hasVisa);
    page.classList.toggle('intro', levels.length <= 4);
    const list = page.querySelector('.stamps')!;
    // Scrolling must still work on tall award pages while replay buttons are inactive.
    list.toggleAttribute('inert', this.root.classList.contains('award'));
    levels.forEach((level, i) => {
      const isDone = Boolean(this.save.stars[level.picture.id]);
      const isNext = level.number === this.save.next;
      const slot = document.createElement(isDone || isNext ? 'button' : 'div');
      slot.className = 'stamp';
      slot.style.transform = `rotate(${LEANS[i % LEANS.length]}deg)`;
      if (isDone || isNext) {
        slot.setAttribute('aria-label', isDone
          ? `Replay level ${level.number}, ${level.picture.name}, ${this.save.stars[level.picture.id]} stars`
          : `Play level ${level.number}`);
        onPress(slot, () => {
          if (isDone) this.bookmark = country;
          this.onPlay(level);
        });
        slots.push({ slot, level });
        slot.insertAdjacentHTML('beforeend', isDone
          ? `<span class="stamp-stars">${icon('star').repeat(this.save.stars[level.picture.id])}</span>`
          : `<span class="stamp-play">${icon('play')}</span>`);
      } else {
        slot.classList.add('slot');
        slot.setAttribute('aria-label', `Level ${level.number} locked`);
        slot.innerHTML = `${icon('lock')}<small>${level.number}</small>`;
      }
      list.append(slot);
    });
    if (hasVisa) page.append(this.visa(country));
    return page;
  }

  /** One stamp per frame, so the album scrolls smoothly from the start. */
  private async paint(slots: { slot: HTMLElement; level: Level }[], revision: number): Promise<void> {
    // The stamp the player looks at comes first.
    const seen = ({ slot }: { slot: HTMLElement }) => Math.abs(slot.getBoundingClientRect().top - window.innerHeight / 3);
    for (const { slot, level } of [...slots].sort((a, b) => seen(a) - seen(b))) {
      if (revision !== this.revision) return;
      const day = this.save.dates[level.picture.id];
      const key = `${level.picture.id} ${day ?? ''}`;
      let canvas = this.painted.get(key);
      if (!canvas) {
        await nextFrame();
        if (revision !== this.revision) return;
        canvas = this.stampCanvas(level, day);
      }
      this.painted.delete(key);
      this.painted.set(key, canvas);
      if (this.painted.size > MAX_PAINTED) this.painted.delete(this.painted.keys().next().value!);
      slot.prepend(canvas);
      // It is stuck into the album with a firm hand.
      canvas.animate([{ scale: 1.42, rotate: '-11deg', opacity: 0 }, { scale: 0.94, rotate: '1deg', opacity: 1, offset: 0.6 }, { scale: 1, rotate: '0deg' }], { duration: 330, easing: 'ease-in' });
    }
  }

  private stampCanvas(level: Level, day: string | undefined): HTMLCanvasElement {
    const scale = Math.min(2.1, window.devicePixelRatio || 1.5);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(STAMP_WIDTH * scale);
    canvas.height = Math.round(STAMP_HEIGHT * scale);
    const ctx = canvas.getContext('2d')!;
    ctx.scale(scale, scale);
    paintStamp(ctx, level.picture, labelOf(level), scale, !day);
    if (day) {
      ctx.save();
      ctx.translate(66, 131);
      ctx.rotate(-0.2);
      ctx.scale(1.1, 1.1);
      ctx.globalAlpha = 0.8;
      drawPostmark(ctx, level.country.name.toUpperCase(), day, postmarkInk(level.picture.sky));
      ctx.restore();
    }
    cutTeeth(ctx);
    return canvas;
  }

  /** A big round stamp for a finished country. */
  private visa(country: Country): HTMLElement {
    const canvas = document.createElement('canvas');
    canvas.className = 'visa';
    canvas.width = canvas.height = 320;
    const ctx = canvas.getContext('2d')!;
    ctx.translate(160, 160);
    ctx.scale(8.6, 8.6);
    const last = levelsOf(country.id).map(({ picture }) => this.save.dates[picture.id]).filter(Boolean).sort().pop();
    if (!last) return canvas;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, 7);
    ctx.clip();
    drawPostmark(ctx, country.name.toUpperCase(), last, country.ink);
    return canvas;
  }
}
