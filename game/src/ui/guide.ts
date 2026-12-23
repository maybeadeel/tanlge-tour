import { reducedMotion } from '../animations/motion';
import { DIRECTIONS, type FeatureKind } from '../core/features';
import { blockersOf, type GameState } from '../core/rules';
import type { BoardView } from '../scene/boardView';
import type { Stage } from '../scene/stage';
import { byId } from './dom';
import './guide.css';

const MARKS: Record<FeatureKind | 'flag', string> = {
  shield: '<path d="M12 2 3 6v5q0 7 9 11 9-4 9-11V6Z" fill="currentColor"/><path d="m8 12 3 3 5-6" stroke="#1867a6"/>',
  route: '',
  twins: '<path d="m9 6 2-2a6 6 0 0 1 9 8l-3 3M7 9l-3 3a6 6 0 0 0 8 9l3-3m-7-2 8-8"/>',
  compass: '<circle cx="12" cy="12" r="10"/><path d="m7 17 3-7 7-3-3 7Z" fill="currentColor"/>',
  express: '<path d="m3 7 9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5m-9 5v10m-4-18 9 5v5"/>',
  gate: '<path d="M3 21V9a9 8 0 0 1 18 0v12M3 10h18M8 5v16m8-16v16M3 16h18"/>',
  sun: '<circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  pass: '<path d="M2 6h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4ZM16 7v2m0 6v2M6 12h6"/>',
  flag: '<path d="M5 22V3m0 1Q9 1 13 4t8 0v10q-4 3-8 0t-8 0Z" fill="currentColor"/>',
};

interface Pin {
  id: number;
  x: number;
  y: number;
  z: number;
  node: HTMLElement;
  left: number;
  top: number;
}

/** Tiny enamel pins are projected from the board, so zoom and camera flights stay in sync. */
export class Guide {
  private readonly root = document.createElement('div');
  private readonly tip = document.createElement('div');
  private pins: Pin[] = [];
  private hideAt = 0;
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

  start(view: BoardView, state: GameState, earns: boolean): void {
    this.stop();
    const { feature } = view.specials;
    if (feature) {
      this.pins = feature.tags.map(({ id, at }, i) => {
        const node = document.createElement('div');
        const icon = feature.kind === 'gate' && i < 2 ? 'flag' : feature.kind;
        node.className = 'route-pin ' + icon;
        node.innerHTML = icon === 'route' ? String(i + 1) :
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">' + MARKS[icon] + '</svg>';
        this.root.append(node);
        const { x, y, z } = view.markerAt(id, at);
        return { node, id, x, y, z, left: 0, top: 0 };
      });
      this.refresh(view, state);
      this.position();
      this.say(!earns && feature.kind === 'express' ? 'Express • reach the parcel in 4 moves' : DIRECTIONS[feature.kind], 5400);
      return;
    }
    const tutorial = view.level.tutorial;
    const intro = view.level.number === 1 ? 'Tap the rope on top'
      : view.level.number === 2 ? 'Follow each rope from end to end'
        : tutorial && view.specials.locks.length ? 'Clear the key to open its lock'
          : tutorial && view.specials.ice.length ? 'Tap twice to break ice and clear'
            : view.level.challenge && earns ? 'Challenge • earn 15 extra miles' : '';
    if (intro) this.say(intro, 4200);
  }

  say(text: string, duration = 2300): void {
    window.clearTimeout(this.hideAt);
    this.tip.textContent = text;
    this.tip.hidden = false;
    if (!reducedMotion()) this.tip.animate([{ opacity: 0 }, { opacity: 1 }], 170);
    this.hideAt = window.setTimeout(() => { this.tip.hidden = true; }, duration);
  }

  refresh(view: BoardView, state: GameState): void {
    for (const pin of this.pins) {
      pin.node.hidden = !state.remaining.has(pin.id);
      pin.node.classList.toggle('held', blockersOf(view.rules, state.remaining, pin.id).length > 0);
    }
  }

  /** Point directly at the crossing or key instead of just flashing the whole screen. */
  blocked(view: BoardView, id: number, blockers: number[]): void {
    const key = view.specials.locks.find((pair) => pair.lock === id && blockers.includes(pair.key));
    const feature = view.specials.feature;
    const tagged = feature?.tags.some((tag) => tag.id === id);
    const help = feature && tagged && (feature.kind === 'route' || feature.kind === 'gate') && feature.tags.some((tag) => blockers.includes(tag.id))
      ? DIRECTIONS[feature.kind] : 'Clear the highlighted ropes first';
    this.say(key ? 'Find the matching key first' : help, 2100);
    const spots = blockers.flatMap((upper) => view.contactsBetween(upper, id).map((contact) => view.markerAt(upper, contact.at)));
    if (key) spots.unshift(view.markerAt(key.key, key.keyAt));
    for (const pin of this.pins) if (blockers.includes(pin.id)) spots.unshift(view.markerAt(pin.id, [pin.x + 50, 70 - pin.y]));
    this.root.querySelectorAll('.crossing-ring').forEach((ring) => ring.remove());
    for (const spot of spots.slice(0, 4)) {
      const { x, y } = this.stage.toScreen(spot.x, spot.y, spot.z);
      const ring = document.createElement('i');
      ring.className = 'crossing-ring';
      ring.style.left = x + 'px';
      ring.style.top = y + 'px';
      this.root.append(ring);
      const frames = reducedMotion() ? [{ opacity: 1 }, { opacity: 0 }] :
        [{ transform: 'scale(1.55)', opacity: 0 }, { transform: 'scale(1)', offset: 0.2, opacity: 1 }, { opacity: 1, offset: 0.76 }, { opacity: 0 }];
      ring.animate(frames, 1100).onfinish = () => ring.remove();
    }
  }

  hit(x: number, y: number): number | undefined {
    return this.pins.find((pin) => !pin.node.hidden && Math.hypot(pin.left - x, pin.top - y) <= 14)?.id;
  }

  stop(): void {
    window.clearTimeout(this.hideAt);
    this.tip.hidden = true;
    this.pins = [];
    this.root.replaceChildren(this.tip);
  }

  private position(): void {
    for (const pin of this.pins) {
      if (pin.node.hidden) continue;
      const { x, y } = this.stage.toScreen(pin.x, pin.y, pin.z);
      if (Math.abs(x - pin.left) < 0.15 && Math.abs(y - pin.top) < 0.15) continue;
      pin.left = x;
      pin.top = y;
      pin.node.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    }
  }
}
