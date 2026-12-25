import { comeIn } from '../animations/motion';
import { LEVELS, levelsOf, type Level } from '../levels';
import type { Country } from '../levels/countries';
import type { Save } from '../save';
import { atlasArt } from './atlasArt';
import { currentStop, DestinationPicker, route } from './destinationPicker';
import { byId, icon, onPress, onTap } from './dom';
import type { Page } from './nav';

interface Point { x: number; y: number }
interface Pin extends Point { anchor: Point; country: Country }

const sizes = [760, 1160, 1800, 2700];
const places = route.map((country) => levelsOf(country.id));
const spacing = 44;
/** The small plane needs this long to the next country, and it waits a little at both ends. Its way is cut into straight pieces. */
const FLIGHT = 3400;
const PIECES = 28;

/** Fan out crowded labels while keeping a small dot at the true location. */
function layout(width: number, height: number): Pin[] {
  const pins: Pin[] = [];
  for (const country of route) {
    const anchor = { x: width * (180 + country.lon) / 360, y: height * (90 - country.lat) / 180 };
    const crowded = (x: number, y: number) => pins.some((pin) =>
      Math.abs(pin.x - x) < spacing && Math.abs(pin.y - y) < spacing);
    let x = anchor.x;
    let y = anchor.y;
    for (let i = 0; i < 400; i++) {
      if (x > 24 && x < width - 24 && y > 24 && y < height - 24 && !crowded(x, y)) break;
      const radius = 7 * Math.sqrt(i + 1);
      x = anchor.x + Math.cos(i * 2.4) * radius;
      y = anchor.y + Math.sin(i * 2.4) * radius;
    }
    pins.push({ x, y, country, anchor });
  }
  return pins;
}

/** The flight crosses the Pacific at the edge of the atlas on the New Zealand to Chile leg. */
function flight(a: Point, b: Point, width: number): string {
  const offset = Math.abs(a.x - b.x) > width / 2 ? (a.x > b.x ? width : -width) : 0;
  const arc = (from: number, to: number) => {
    const y = Math.max(3, Math.min(a.y, b.y) - Math.abs(from - to) * 0.2);
    return `M${from},${a.y}Q${(from + to) / 2},${y} ${to},${b.y}`;
  };
  return arc(a.x, b.x + offset) + (offset ? arc(a.x - offset, b.x) : '');
}

export class WorldMap implements Page {
  onPlay: (level: Level) => void = () => {};
  readonly root = byId('world-map');
  private readonly scroll = byId('map-scroll');
  private readonly sheet = byId('map-land');
  private readonly grid = byId('map-levels');
  private readonly picker = new DestinationPicker('map-picker', (country) => this.visit(country));
  private readonly save: Save;
  private selected = route[0];
  /** The country from which the player went to play an old level again. */
  private bookmark: Country | null = null;
  private zoom = 1;
  private pins: Pin[] = [];

  constructor(save: Save) {
    this.save = save;
    onTap('map-plus', () => this.resize(1));
    onTap('map-minus', () => this.resize(-1));
    onTap('map-locate', () => this.visit(currentStop(this.save.next)));
    window.addEventListener('resize', () => {
      if (!this.root.hidden) this.resize(0);
    });
    this.enableMouseDrag();
  }

  open(): void {
    this.selected = this.bookmark ?? currentStop(this.save.next);
    this.bookmark = null;
    this.zoom = 1;
    const completed = Math.min(LEVELS.length, this.save.next - 1);
    byId('map-progress').textContent = `${completed} / ${LEVELS.length} levels`;
    this.showLevels();
    this.resize(0);
    this.dropPins();
  }

  close(): void {
    this.sheet.replaceChildren();
  }

  private visit(country: Country): void {
    this.selected = country;
    this.showLevels();
    this.focusPin(true);
    this.sheet.querySelectorAll('.atlas-pin')[route.indexOf(country)].animate(
      { translate: ['0 0', '0 -22px', '0 0', '0 -7px', '0 0'] }, { duration: 560, easing: 'ease-in-out' },
    );
  }

  /** The pins rain onto the map, first where the player is and then all around. */
  private dropPins(): void {
    const { scrollLeft, scrollTop, clientWidth, clientHeight } = this.scroll;
    const middle = { x: scrollLeft + clientWidth / 2, y: scrollTop + clientHeight / 2 };
    const buttons = this.sheet.querySelectorAll('.atlas-pin');
    this.pins.map(({ x, y }, i) => ({ pin: buttons[i], away: Math.hypot(x - middle.x, y - middle.y) }))
      .filter(({ away }) => away < Math.hypot(clientWidth, clientHeight) / 2 + 40)
      .forEach(({ pin, away }) => pin.animate([
        { translate: '0 -70px', scale: 0, opacity: 0 }, { translate: '0 0', scale: 1.2, opacity: 1, offset: 0.55, easing: 'ease-out' },
        { translate: '0 -6px', scale: 0.96, offset: 0.76, easing: 'ease-in' }, { translate: '0 0', scale: 1, opacity: 1 },
      ], { duration: 520, delay: 170 + away * 1.15, easing: 'ease-in', fill: 'backwards' }));
  }

  private resize(step: number): void {
    this.zoom = Math.min(sizes.length - 1, Math.max(0, this.zoom + step));
    byId<HTMLButtonElement>('map-plus').disabled = this.zoom === sizes.length - 1;
    byId<HTMLButtonElement>('map-minus').disabled = this.zoom === 0;
    const width = Math.max(sizes[this.zoom], this.scroll.clientWidth * sizes[this.zoom] / sizes[0]);
    const height = width / 2;
    this.sheet.style.width = `${width}px`;
    this.sheet.style.height = `${height}px`;
    this.pins = layout(width, height);
    const current = currentStop(this.save.next);
    const legs = this.pins.slice(1).map((pin, i) => {
      const way = `<path d="${flight(this.pins[i], pin, width)}"`;
      const isVisited = places[i][0].number <= this.save.next;
      return isVisited ? `${way} class="shade" transform="translate(0 2)" />${way} class="visited" />` : `${way} />`;
    });
    const anchors = this.pins.filter((p) => p.x !== p.anchor.x || p.y !== p.anchor.y).map(({ x, y, anchor }) =>
      `<path d="M${x} ${y}L${anchor.x} ${anchor.y}" /><circle cx="${anchor.x}" cy="${anchor.y}" r="3"/>`);
    this.sheet.innerHTML = atlasArt() + `<svg class="atlas-route" aria-hidden="true" viewBox="0 0 ${width} ${height}">
      <g class="flight-lines">${legs.join('')}</g><g class="pin-leaders">${anchors.join('')}</g>
    </svg>`;

    this.pins.forEach(({ country, x, y }, i) => {
      const pin = document.createElement('button');
      const locked = places[i][0].number > this.save.next;
      pin.type = 'button';
      pin.className = `atlas-pin${locked ? ' future' : ''}${current === country ? ' here' : ''}`;
      pin.setAttribute('aria-label', `${country.name}${locked ? ', locked' : ''}`);
      pin.title = country.name;
      pin.style.left = `${x}px`;
      pin.style.top = `${y}px`;
      pin.style.setProperty('--pin-ink', country.ink);
      pin.innerHTML = `<span>${country.id === 'welcome' ? icon('plane') : country.code}</span>`;
      onPress(pin, () => this.visit(country));
      this.sheet.append(pin);
    });
    this.addPlane(places.findIndex(([first]) => first.country === current), width);
    this.focusPin(false);
  }

  /** A small plane flies from the country where the player is to the next one, again and again. */
  private addPlane(from: number, width: number): void {
    const [here, goal] = [this.pins[from], this.pins[from + 1]];
    if (!goal) return;
    const plane = document.createElement('span');
    plane.className = 'atlas-plane';
    plane.innerHTML = icon('plane');
    // At the edge of the map it leaves on one side. The rest of its way would begin on the other one.
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    line.setAttribute('d', flight(here, goal, width).split(/(?=M)/)[0]);
    const length = line.getTotalLength();
    this.sheet.append(plane);
    // Written down place by place, the browser can move it without drawing the map again.
    const stops = Array.from({ length: PIECES + 1 }, (_, i) => {
      const share = i / PIECES;
      const at = length * share * share * (3 - 2 * share);
      const [{ x, y }, back, ahead] = [at, Math.max(0, at - 1), Math.min(length, at + 1)].map((place) => line.getPointAtLength(place));
      const turn = Math.atan2(ahead.y - back.y, ahead.x - back.x);
      return { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn.toFixed(3)}rad)`, offset: 0.12 + share * 0.76 };
    });
    plane.animate([{ ...stops[0], offset: 0 }, ...stops, { ...stops[PIECES], offset: 1 }], { duration: FLIGHT, iterations: Infinity });
  }

  private focusPin(smooth: boolean): void {
    const index = route.indexOf(this.selected);
    const pin = this.pins[index];
    const buttons = this.sheet.querySelectorAll('.atlas-pin');
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    const { clientWidth, clientHeight } = this.scroll;
    this.scroll.scrollTo({
      left: pin.x - (clientWidth - 40) / 2,
      top: pin.y - clientHeight / 2,
      behavior: smooth ? 'smooth' : 'instant',
    });
  }

  private showLevels(): void {
    const country = this.selected;
    this.picker.set(country);
    const levels = places[route.indexOf(country)];
    const first = levels[0].number;
    const last = levels[levels.length - 1].number;
    const done = Math.max(0, Math.min(levels.length, this.save.next - first));
    const status = this.save.next < first
      ? `${icon('lock')}Finish level ${first - 1} to unlock`
      : `${icon(done === levels.length ? 'check' : 'passport')}${done} / ${levels.length} stamps`;
    byId('map-details').innerHTML = `<span>Levels ${first}–${last}</span><span>${status}</span>`;
    this.grid.replaceChildren(...levels.map((level) => {
      const card = document.createElement('button');
      const current = level.number === this.save.next;
      const locked = level.number > this.save.next;
      const stars = locked ? 0 : this.save.stars[level.picture.id] ?? 0;
      const label = locked ? 'Locked' : current ? 'Play' : 'Replay';
      card.type = 'button';
      card.className = `map-level${current ? ' current' : ''}${level.challenge ? ' challenge' : level.mood === 'hard' ? ' hard' : ''}`;
      card.disabled = locked;
      card.setAttribute('aria-label', `${label} ${level.challenge ? 'challenge ' : level.mood === 'hard' ? 'hard ' : ''}level ${level.number}${stars ? `, ${stars} stars` : ''}`);
      card.innerHTML = `${level.challenge ? icon('crown') : level.mood === 'hard' ? icon('chili') : ''}<span>${level.number}</span>
        <small>${locked ? icon('lock') : current ? icon('play') : icon('star').repeat(stars)}</small>`;
      if (!locked) onPress(card, () => {
        if (!current) this.bookmark = country;
        this.onPlay(level);
      });
      return card;
    }));
    this.grid.scrollTop = 0;
    this.grid.querySelector('.current')?.scrollIntoView({ block: 'nearest' });
    comeIn(this.grid.children, 60, 14);
  }

  /** Phones use native momentum scrolling. Mouse users can drag blank parts of the atlas. */
  private enableMouseDrag(): void {
    let origin: Point | null = null;
    this.scroll.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0 || (event.target as Element).closest('button')) return;
      origin = { x: this.scroll.scrollLeft + event.clientX, y: this.scroll.scrollTop + event.clientY };
      this.scroll.setPointerCapture(event.pointerId);
    });
    this.scroll.addEventListener('pointermove', (event) => {
      if (origin && this.scroll.hasPointerCapture(event.pointerId)) {
        this.scroll.scrollTo(origin.x - event.clientX, origin.y - event.clientY);
      }
    });
    this.scroll.addEventListener('lostpointercapture', () => { origin = null; });
  }
}
