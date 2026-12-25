import type { Vector3 } from 'three';
import { bringBack, fadeOut, removeWith } from '../animations/motion';
import { DIRECTIONS } from '../core/features';
import { blockersOf, type GameState } from '../core/rules';
import type { BoardView } from '../scene/boardView';
import type { Stage } from '../scene/stage';
import { byId } from './dom';
import { markArt } from './marks';
import './guide.css';

/** Something small that sticks to a place on the board. */
interface Mark {
  x: number;
  y: number;
  z: number;
  node: HTMLElement;
  left: number;
  top: number;
}

interface Pin extends Mark {
  id: number;
}

/** Rings on one rope. More would only be noise. */
const MOST_RINGS = 6;
const RING_STEP = 130;
const INTRO_TIME = 4800;
/** The sign comes when the broken heart is about to go. */
const SIGN_DELAY = 480;
/** The ropes are on the board, so the pins can jump onto them. */
const PIN_DELAY = 760;
/** The sign keeps this distance from the edges of the screen. */
const SIGN_ROOM = 66;
const SIGN_HEIGHT = 70;
/** Rings are this wide, in picture units, but never too small to see. */
const RING_SIZE = 11;
const SMALLEST_RING = 34;

/** Tiny enamel pins are projected from the board, so zoom and camera flights stay in sync. */
export class Guide {
  private readonly root = document.createElement('div');
  private readonly tip = document.createElement('div');
  private pins: Pin[] = [];
  /** Rings and the sign. They explain one touch and then go away. */
  private marks: Mark[] = [];
  private hideAt = 0;
  private fade: Animation | null = null;
  /** What this level is about, in one line. */
  private intro = '';
  /** The tip belongs to the rings and goes away with them. */
  private isPassing = false;
  private readonly stage: Stage;

  constructor(stage: Stage) {
    this.stage = stage;
    this.root.className = 'route-guide';
    this.tip.className = 'route-tip';
    this.tip.setAttribute('role', 'status');
    this.tip.hidden = true;
    this.root.append(this.tip);
    byId('hud').append(this.root);
    stage.onDraw.add(() => this.position());
  }

  /** `after` is how many seconds the last screen needs to make room. Without it, everything is there at once. */
  start(view: BoardView, state: GameState, earns: boolean, after?: number): void {
    this.stop();
    // New pins take the place of the old ones, so nobody has to see those leave.
    this.root.replaceChildren(this.tip);
    const { feature } = view.specials;
    if (feature) {
      this.pins = feature.tags.flatMap(({ id, at }, i) => {
        if (!state.remaining.has(id)) return [];
        const node = document.createElement('div');
        const icon = feature.kind === 'gate' && i < 2 ? 'flag' : feature.kind;
        node.className = 'route-pin ' + icon;
        node.innerHTML = icon === 'route' ? String(i + 1) : markArt(icon);
        this.root.append(node);
        // Its rope lands first.
        if (after !== undefined) node.animate([{ scale: 0 }, { scale: 1.45, offset: 0.55 }, { scale: 0.9, offset: 0.8 }, { scale: 1 }], {
          duration: 380, delay: after * 1000 + PIN_DELAY + i * 90, easing: 'ease-out', fill: 'backwards',
        });
        const { x, y, z } = view.markerAt(id, at);
        return [{ node, id, x, y, z, left: 0, top: 0 }];
      });
      this.refresh(view, state);
      this.position();
      this.intro = !earns && feature.kind === 'express' ? 'Express • reach the parcel in 4 moves' : DIRECTIONS[feature.kind];
    } else {
      const { number, tutorial } = view.level;
      this.intro = number === 1 ? 'Tap the rope on top'
        : number === 2 ? 'Gold balls • the rope is free'
          : number === 3 ? 'Find ropes with nothing on them'
            : tutorial && view.specials.locks.length ? 'Clear the key to open its lock'
              : tutorial && view.specials.ice.length ? 'Tap twice to break ice and clear' : '';
    }
    this.remind(after);
  }

  /** Says once more what this level is about. */
  remind(after = 0): void {
    if (this.intro) this.say(this.intro, INTRO_TIME, after);
  }

  /** `isPassing` tips go away with the rings. */
  say(text: string, duration = 2300, after = 0, isPassing = false): void {
    window.clearTimeout(this.hideAt);
    this.fade?.cancel();
    this.isPassing = isPassing;
    this.tip.textContent = text;
    bringBack(this.tip);
    this.fade = this.tip.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 170, delay: after * 1000, fill: 'backwards' });
    this.hideAt = window.setTimeout(() => this.hush(), after * 1000 + duration);
  }

  /** The time of the tip is over, or something bigger is going on now. */
  hush(): void {
    window.clearTimeout(this.hideAt);
    fadeOut(this.tip);
  }

  /** A pin leaves with its rope. */
  refresh(view: BoardView, state: GameState): void {
    this.pins = this.pins.filter(({ id, node }) => {
      const isHere = state.remaining.has(id);
      if (isHere) node.classList.toggle('held', blockersOf(view.rules, state.remaining, id).length > 0);
      else this.pop(node);
      return isHere;
    });
  }

  /** Why a rope cannot go: rings on every place where something holds it down. */
  explain(view: BoardView, id: number, blockers: readonly number[], isLook: boolean): void {
    this.clearMarks();
    const { locks, feature } = view.specials;
    const isLocked = locks.some((pair) => pair.lock === id && blockers.includes(pair.key));
    const isTagged = (rope: number) => feature?.tags.some((tag) => tag.id === rope) ?? false;
    const isOutOfTurn = (feature?.kind === 'route' || feature?.kind === 'gate') && isTagged(id) && blockers.some(isTagged);
    const covers = blockers.filter((upper) => view.contactsBetween(upper, id).length > 0).length;
    this.say(isLocked ? 'Locked • its key goes first'
      : isOutOfTurn ? DIRECTIONS[feature!.kind]
        : !isLook ? 'Clear the golden rope first'
          : covers === 1 ? 'Not yet • one rope lies on it' : `Not yet • ${covers} ropes lie on it`, 4000, 0, true);
    const spots = blockers.flatMap((upper) => this.holds(view, upper, id));
    this.rings(spots.slice(0, MOST_RINGS));
  }

  /** The way from the tapped rope to one that can go, crossing by crossing, with a sign at its end. */
  leadOut(view: BoardView, way: readonly number[], text: string | null, spot: Vector3): void {
    const spots = way.slice(1).flatMap((upper, i) => this.holds(view, upper, way[i]).slice(0, 1));
    this.rings(spots.slice(0, MOST_RINGS), RING_STEP * 2);
    if (text === null) return;
    // It hangs above its rope, unless it would hide a ring there.
    const { x, y } = this.stage.toScreen(spot.x, spot.y, spot.z);
    const hides = (side: 1 | -1) => this.marks.some(({ left, top }) =>
      Math.abs(left - x) < SIGN_ROOM && (top - y) * side > 0 && (top - y) * side < SIGN_HEIGHT);
    const node = this.mark(hides(-1) && !hides(1) ? 'route-sign below' : 'route-sign', spot);
    const label = document.createElement('span');
    label.textContent = text;
    node.append(label);
    label.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.12)', offset: 0.7 }, { transform: 'none' }], {
      duration: 300, delay: SIGN_DELAY + RING_STEP * spots.length, easing: 'ease-out', fill: 'backwards',
    });
  }

  clearMarks(): void {
    for (const { node } of this.marks) removeWith(node, [{ opacity: 1 }, { opacity: 0 }], 150);
    this.marks = [];
    if (this.isPassing) this.hush();
  }

  /** Places where one rope holds the other down: crossings, its key, or its badge on the route. */
  private holds(view: BoardView, upper: number, lower: number): Vector3[] {
    const spots = view.contactsBetween(upper, lower).map((contact) => view.markerAt(upper, contact.at));
    for (const pair of view.specials.locks) if (pair.lock === lower && pair.key === upper) spots.push(view.markerAt(upper, pair.keyAt));
    const tag = spots.length === 0 && view.specials.feature?.tags.find(({ id }) => id === upper);
    return tag ? [view.markerAt(upper, tag.at)] : spots;
  }

  private rings(spots: readonly Vector3[], after = 0): void {
    this.root.style.setProperty('--ring', `${Math.max(SMALLEST_RING, this.stage.unit * RING_SIZE).toFixed(0)}px`);
    spots.forEach((spot, i) => {
      const ring = document.createElement('i');
      this.mark('crossing-ring', spot).append(ring);
      ring.animate([{ transform: 'scale(2)', opacity: 0 }, { transform: 'scale(0.86)', opacity: 1, offset: 0.7 }, { transform: 'none' }], {
        duration: 260, delay: after + i * RING_STEP * 0.6, easing: 'ease-out', fill: 'backwards',
      });
    });
  }

  private mark(name: string, { x, y, z }: Vector3): HTMLElement {
    const node = document.createElement('div');
    node.className = name;
    this.root.append(node);
    const mark = { node, x, y, z, left: NaN, top: NaN };
    this.marks.push(mark);
    this.place(mark);
    return node;
  }

  private pop(pin: HTMLElement): void {
    const at = pin.style.transform;
    removeWith(pin, [{ transform: at }, { transform: `${at} scale(1.5)`, offset: 0.35 }, { transform: `${at} scale(0)` }], 280);
  }

  hit(x: number, y: number): number | undefined {
    return this.pins.find((pin) => Math.hypot(pin.left - x, pin.top - y) <= 14)?.id;
  }

  stop(): void {
    this.hush();
    this.intro = '';
    for (const { node } of this.pins) this.pop(node);
    this.pins = [];
    this.clearMarks();
  }

  private position(): void {
    for (const pin of this.pins) this.place(pin);
    for (const mark of this.marks) this.place(mark);
  }

  private place(mark: Mark): void {
    const { x, y } = this.stage.toScreen(mark.x, mark.y, mark.z);
    if (Math.abs(x - mark.left) < 0.15 && Math.abs(y - mark.top) < 0.15) return;
    mark.left = x;
    mark.top = y;
    mark.node.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    // The text of a sign slides sideways where the screen ends. Its tip stays at the rope.
    const room = Math.min(SIGN_ROOM, this.stage.size.width / 2);
    mark.node.style.setProperty('--shift', `${(Math.min(this.stage.size.width - room, Math.max(room, x)) - x).toFixed(1)}px`);
  }
}
