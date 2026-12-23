import { BoardAnimations } from './animations/boardAnimations';
import { reducedMotion } from './animations/motion';
import type { Sounds } from './audio/sounds';
import { freshPerks, playMove } from './core/features';
import { Guide } from './ui/guide';
import { safeArea } from './ui/dom';
import { blockersOf, freeRopes, MAX_HEARTS, newGame, type GameState } from './core/rules';
import type { BoardView } from './scene/boardView';
import { ROPE_COLORS } from './scene/palette';
import type { Particles } from './scene/particles';
import { pickRope, type ScreenRope } from './scene/pick';
import { hex } from './scene/shading';
import type { Stage } from './scene/stage';
import type { Hud } from './ui/hud';

/** A finger may land this far from a rope, which gives every rope a tap area of more than 48 px. */
const TAP_DISTANCE = 27;
const FORGIVENESS = 6;
/** A second tap on the same blocked rope within this time was not meant as a new move. */
const DOUBLE_TAP = 380;
const POINTER_DELAY = 3500;
const NUDGE_DELAY = 9000;
const LOST_DELAY = 700;

const PRAISE: Record<number, [word: string, color: string]> = {
  5: ['Nice!', '#1fa6f0'],
  10: ['Great!', '#2fb65a'],
  15: ['Awesome!', '#ff8418'],
  20: ['Amazing!', '#8a45e6'],
  25: ['Wow!', '#ff4d97'],
  30: ['Unstoppable!', '#f0343f'],
};

/** One level while it is being played: connects the rules with the board, the display and the sound. */
export class Game {
  onWin: (x: number, y: number) => void = () => {};
  onLost: (doneShare: number) => void = () => {};

  private readonly stage: Stage;
  private readonly particles: Particles;
  private readonly sounds: Sounds;
  private readonly hud: Hud;

  private view: BoardView | null = null;
  private animations: BoardAnimations | null = null;
  private state: GameState | null = null;
  private readonly guide: Guide;
  private perks = freshPerks();
  private earns = true;
  private hints = 0;
  private hinted: number | null = null;
  private readonly projected = new Map<number, Float32Array>();
  private projection = -1;
  private cleared = 0;
  private streak = 0;
  private mistakes = 0;
  private lastBlocked = { id: -1, time: 0 };
  private timers: number[] = [];
  private pointed: number | null = null;

  constructor(stage: Stage, particles: Particles, sounds: Sounds, hud: Hud) {
    this.stage = stage;
    this.particles = particles;
    this.sounds = sounds;
    this.hud = hud;
    this.guide = new Guide(stage);
  }

  get playing(): boolean {
    return this.state?.status === 'playing';
  }

  /** One star for finishing, one for keeping hearts, one for no mistake at all. */
  get stars(): number {
    return Math.max(1, 3 - this.mistakes);
  }

  get extraMiles(): number {
    return this.perks.bonus + (this.view?.level.challenge ? 15 : 0);
  }

  /** Starts a level on a board whose ropes are all still there. */
  start(view: BoardView, hints: number, drawDelay = 0, earns = true): void {
    this.stop();
    this.view = view;
    // Nobody can lose the very first level.
    const hearts = view.level.number === 1 ? Infinity : MAX_HEARTS;
    this.state = newGame(view.rules, hearts);
    this.hints = hints;
    this.earns = earns;
    this.perks = freshPerks();
    this.cleared = this.streak = this.mistakes = 0;
    this.lastBlocked = { id: -1, time: 0 };
    this.animations = new BoardAnimations(this.stage, this.particles, this.sounds, view);
    this.animations.drawRopes(drawDelay);
    this.hud.show(titleOf(view), hearts, hints, !!view.level.challenge);
    this.guide.start(view, this.state, earns);
    if (view.level.tutorial) this.later(reducedMotion() ? 0 : 900 + drawDelay * 1000, () => this.point());
    else this.waitForPlayer();
  }

  stop(): void {
    this.guide.stop();
    this.projected.clear();
    this.hinted = this.pointed = null;
    this.clearTimers();
    this.animations?.stop();
    this.animations = null;
    this.state = null;
    this.view = null;
    this.hud.hidePointer();
  }

  /** The ropes stay where they are while a menu is open. */
  pause(): void {
    this.clearTimers();
    this.animations?.hold(null);
    this.hud.hidePointer();
  }

  resume(): void {
    if (this.playing) {
      this.waitForPlayer();
      if (this.hinted !== null) this.point(this.hinted, false, true);
    }
  }

  hold(x: number, y: number): void {
    if (this.playing) this.animations?.hold(this.ropeAt(x, y));
  }

  cancel(): void {
    this.animations?.hold(null);
  }

  tap(x: number, y: number): void {
    const { view, animations, state } = this;
    if (!view || !animations || !state || state.status !== 'playing') return;
    animations.finishOpening();
    const id = this.ropeAt(x, y);
    if (id === null) {
      animations.hold(null);
      return;
    }
    const now = performance.now();
    animations.hold(null);
    if (this.lastBlocked.id === id && now - this.lastBlocked.time < DOUBLE_TAP) return;

    const move = playMove(view.rules, view.specials, state, id, this.perks);
    const { result, second, thawed } = move;
    this.perks = move.perks;
    if (move.notice) this.guide.say(!this.earns && this.perks.bonus ? 'Express delivery!' : move.notice);
    if (result.type === 'cleared' || result.type === 'cracked') {
      this.lastBlocked.id = -1;
      this.hinted = null;
      animations.stopHint();
      this.guide.refresh(view, result.state);
    }
    this.state = result.state;
    if (result.type === 'cleared') {
      if (thawed?.length) {
        thawed.forEach((frozen, i) => animations.crack(frozen, i > 0));
      }
      if (second !== undefined) this.clear(view, animations, second, x, y, result.state, true);
      this.clear(view, animations, id, x, y, result.state);
    } else if (result.type === 'cracked') {
      animations.crack(id);
      this.waitForPlayer();
    } else if (result.type === 'blocked') {
      this.lastBlocked = { id, time: now };
      animations.blocked(id, result.blockers);
      if (result.state !== state) {
        this.streak = 0;
        this.hud.combo(0);
        this.mistakes++;
        this.hud.loseHeart(result.state.hearts);
        this.guide.blocked(view, id, result.blockers);
      }
      this.waitForPlayer();
      if (result.state.status === 'lost') {
        this.clearTimers();
        this.hud.hidePointer();
        this.guide.stop();
        const share = this.cleared / view.rules.ropeIds.length;
        this.later(LOST_DELAY, () => this.onLost(share));
      }
    }
  }

  /** Lights up the free rope that opens the most other ropes. */
  showHint(): 'free' | 'used' | 'empty' {
    const { view, animations, state } = this;
    if (!view || !animations || state?.status !== 'playing') return 'empty';
    animations.finishOpening();
    const id = this.hinted ?? this.pointed ?? this.bestRope(view, state);
    const free = this.hinted !== null || this.pointed !== null || this.perks.guides > 0 || view.level.tutorial;
    if (!free && !this.hints) {
      this.guide.say('Out of hints • check Rewards at home');
      return 'empty';
    }
    if (!free) this.hints--;
    this.hinted = id;
    animations.hint(id);
    this.clearTimers();
    this.point(id, false, true);
    return free ? 'free' : 'used';
  }

  /** Keeps the finger on its rope when the screen changes. */
  followPointer(): void {
    if (this.pointed !== null) this.point(this.pointed, false);
  }

  private clear(view: BoardView, animations: BoardAnimations, id: number, x: number, y: number, state: GameState, linked = false): void {
    const total = view.rules.ropeIds.length;
    const share = ++this.cleared / total;
    const color = hex(ROPE_COLORS[view.ropes.shapes[id].color]);
    animations.clear(id, linked ? 0.5 : this.placeOn(id, x, y), this.cleared - 1, (atX, atY) => {
      const screen = this.stage.toScreen(atX, atY, 6);
      this.hud.flyToPlane(screen.x, screen.y, color, share);
      if (!linked && state.status === 'won') this.onWin(atX, atY);
    });
    this.streak++;
    this.hud.combo(this.streak);
    if (linked) return;
    const praise = PRAISE[this.streak];
    if (praise && state.status === 'playing') {
      this.hud.praise(...praise);
      this.sounds.chord(this.cleared - 1);
    }
    if (state.status === 'won') {
      this.clearTimers();
      this.hud.hidePointer();
      this.guide.stop();
    } else {
      this.waitForPlayer();
    }
  }

  private bestRope(view: BoardView, { remaining }: GameState): number {
    const { ice, locks, feature } = view.specials;
    // In the first level with something new, the finger shows the new thing.
    const isNews = (id: number) => view.level.tutorial && (ice.includes(id) || locks.some(({ key }) => key === id));
    const score = new Map<number, number>();
    const opens = (id: number) => {
      if (!score.has(id)) {
        const tagged = feature?.tags.some((tag) => tag.id === id);
        const under = new Set(view.contactsBelow(id).map((contact) => contact.lower));
        let value = isNews(id) || tagged ? 100 : 0;
        for (const lower of under) if (remaining.has(lower)) {
          value += blockersOf(view.rules, remaining, lower).length === 1 ? 5 : 1;
        }
        score.set(id, value);
      }
      return score.get(id)!;
    };
    return freeRopes(view.rules, remaining).sort((a, b) => opens(b) - opens(a))[0];
  }

  private ropeAt(x: number, y: number): number | null {
    const { view, state } = this;
    if (!view || !state) return null;
    const marker = this.guide.hit(x, y);
    if (marker !== undefined && state.remaining.has(marker)) return marker;
    for (const [i, pair] of view.specials.locks.entries()) {
      if (!state.remaining.has(pair.key)) continue;
      for (const part of ['key', 'lock'] as const) {
        const point = view.locks[i][part].position;
        const at = this.stage.toScreen(point.x, point.y, point.z);
        if (Math.hypot(x - at.x, y - at.y) < Math.max(12, this.stage.unit * 6)) return pair[part];
      }
    }
    const lines = [...state.remaining].map((id): ScreenRope => ({
      id, points: this.onScreen(view, id), free: blockersOf(view.rules, state.remaining, id).length === 0,
    }));
    const unit = this.stage.unit;
    return pickRope(lines, x, y, {
      bodyRadius: unit * view.ropes.radius, maxDistance: Math.max(TAP_DISTANCE, unit * 4), forgiveness: FORGIVENESS,
    });
  }

  private onScreen(view: BoardView, id: number): Float32Array {
    if (this.projection !== this.stage.revision) {
      this.projected.clear();
      this.projection = this.stage.revision;
    }
    const cached = this.projected.get(id);
    if (cached) return cached;
    const { points } = view.ropes.shapes[id];
    const screen = this.stage.projectPath(points);
    this.projected.set(id, screen);
    return screen;
  }

  /** The place on a rope that is closest to the finger, from 0 to 1. */
  private placeOn(id: number, x: number, y: number): number {
    const points = this.onScreen(this.view!, id);
    let best = 0;
    let nearest = Infinity;
    for (let i = 0; i < points.length; i += 3) {
      const away = Math.hypot(points[i] - x, points[i + 1] - y);
      if (away < nearest) [nearest, best] = [away, i];
    }
    return best / (points.length - 3);
  }

  /** Helps players who do nothing for a while: with the finger in the first levels, later with a nudge. */
  private waitForPlayer(): void {
    this.clearTimers();
    this.hud.hidePointer();
    this.pointed = null;
    if (this.hinted !== null) {
      this.point(this.hinted);
    } else if (this.perks.guides > 0) {
      this.later(420, () => this.point(undefined, true, true));
    } else if (this.view?.level.tutorial) {
      this.later(this.view.level.number === 1 ? 650 : POINTER_DELAY, () => this.point());
    } else if (this.hints > 0) {
      this.later(NUDGE_DELAY, () => {
        this.hud.nudgeHint();
        this.waitForPlayer();
      });
    }
  }

  /** Points the finger at the spot of a free rope that is farthest from all other ropes. */
  private point(id = this.view && this.state ? this.bestRope(this.view, this.state) : -1, glides = true, reveal = false): void {
    const { view, state } = this;
    if (!view || state?.status !== 'playing') return;
    const spot = view.quietSpot(id, state.remaining);
    let { x, y } = this.stage.toScreen(spot.x, spot.y, spot.z);
    if (reveal && this.stage.isZoomed) {
      const { width, height } = this.stage.size;
      const { top, bottom } = safeArea();
      if (x < 25 || x > width - 25 || y < top + 114 || y > height - bottom - 100) {
        const center = this.stage.toBoard(width / 2, (height + top - bottom) / 2);
        this.stage.pan(spot.x - center.x, spot.y - center.y);
        ({ x, y } = this.stage.toScreen(spot.x, spot.y, spot.z));
      }
    }
    this.pointed = id;
    this.hud.showPointer(x, y, glides);
  }

  private later(ms: number, run: () => void): void {
    this.timers.push(window.setTimeout(run, ms));
  }

  private clearTimers(): void {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers = [];
  }
}

const titleOf = ({ level }: BoardView): string => (level.number > 0 ? `Level ${level.number}` : level.country.name);
