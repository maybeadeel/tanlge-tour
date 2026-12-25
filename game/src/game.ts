import { Vector3 } from 'three';
import { BoardAnimations } from './animations/boardAnimations';
import { Heartbreak } from './animations/heartbreak';
import type { Jet } from './animations/jet';
import { PowerShow } from './animations/powerShow';
import type { Sounds } from './audio/sounds';
import { BOOST_FULL, boostReach, charged, cooled, planJet, rescue, rescueCost } from './core/boost';
import { freshPerks, playMove } from './core/features';
import { planBlow, type Power } from './core/powers';
import { MOOD_MILES } from './levels/difficulty';
import { Guide } from './ui/guide';
import { safeArea } from './ui/dom';
import { blockersOf, freedBy, freeRopes, MAX_HEARTS, newGame, wayOut, type GameState } from './core/rules';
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
/** A finger that rests this long only wants to look. Letting go then never costs a heart. */
const LOOK_DELAY = 360;
/** A little earlier the other ropes step back. Quick taps never see it. */
const FOCUS_DELAY = 150;
/** How long the rings stay after the finger is gone. */
const LOOK_REST = 1300;
const ADVICE_TIME = 3400;
const POINTER_DELAY = 3500;
const NUDGE_DELAY = 8000;
/** The heart breaks and the rings come first, so everyone sees why the game is over. */
const LOST_DELAY = 1100;
const SLUMP_DELAY = 780;
/** Levels in which every free rope glows, so new players discover the rule. */
const TEACHING = 2;
/** The jet takes off, then reaches one rope after the other. */
const JET_START = 260;
const JET_LEG = 190;
/** Seconds until the whole board is in sight again, and until the last blow of a helper has been enjoyed. */
const ZOOM_OUT = 0.28;
const LAST_BLOW = 0.35;
const POWER_COLORS: Record<Power, string> = { bomb: '#ff5a1f', bolt: '#5b67e8', magnet: '#e5303f' };

/** Said when that many ropes went without a mistake, from the longest run down. */
const PRAISE: readonly (readonly [from: number, word: string, color: string])[] = [
  [40, 'Legendary!', '#8a45e6'], [30, 'Unstoppable!', '#f0343f'], [25, 'Wow!', '#ff4d97'], [20, 'Amazing!', '#8a45e6'],
  [15, 'Awesome!', '#ff8418'], [10, 'Great!', '#2fb65a'], [5, 'Nice!', '#1fa6f0'],
];

/** One level while it is being played: connects the rules with the board, the display and the sound. */
export class Game {
  onWin: (x: number, y: number) => void = () => {};
  onLost: (doneShare: number, rescueCost: number) => void = () => {};
  /** Helpers the player has right now. The game reminds of them when someone is stuck. */
  helpers: readonly Power[] = [];

  private readonly stage: Stage;
  private readonly particles: Particles;
  private readonly sounds: Sounds;
  private readonly hud: Hud;
  private readonly jet: Jet;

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
  /** This touch is only the second half of a double tap. */
  private isEcho = false;
  /** The rope under the finger, and whether the board has already shown what it will do. */
  private held: number | null = null;
  private hasLooked = false;
  private looking: number[] = [];
  private nudges = 0;
  private timers: number[] = [];
  /** Pulls of a jet that is still in the air. Nothing the player does may cancel them. */
  private flight: number[] = [];
  private jetWay: gsap.core.Tween | null = null;
  private readonly show: PowerShow;
  private readonly heart: Heartbreak;
  /** A helper is at work. The board belongs to it until the last of its ropes is gone. */
  private isBusy = false;
  private charge = 0;
  private rescues = 0;
  private praised = 0;
  private pointed: number | null = null;
  private pointer: { x: number; y: number } | null = null;
  private pointerRevision = -1;

  constructor(stage: Stage, particles: Particles, sounds: Sounds, hud: Hud, jet: Jet) {
    this.stage = stage;
    this.particles = particles;
    this.sounds = sounds;
    this.hud = hud;
    this.jet = jet;
    this.guide = new Guide(stage);
    this.show = new PowerShow(stage, sounds);
    this.heart = new Heartbreak(stage);
    stage.onDraw.add(() => {
      if (this.pointed !== null && this.pointerRevision !== stage.revision) this.followPointer();
    });
  }

  get playing(): boolean {
    return this.state?.status === 'playing' && !this.isBusy;
  }

  /** Nothing can be explained while a helper is at work. */
  get busy(): boolean {
    return this.isBusy;
  }

  /** One star for finishing, one for keeping hearts, one for no mistake at all. */
  get stars(): number {
    return Math.max(1, 3 - this.mistakes);
  }

  get extraMiles(): number {
    return this.perks.bonus + MOOD_MILES[this.view?.level.mood ?? 'steady'];
  }

  /** Starts a level on a board whose ropes are all still there. */
  start(view: BoardView, hints: number, drawDelay = 0, earns = true, charge = 0): void {
    this.stop();
    this.view = view;
    // Nobody can lose the very first level.
    const hearts = view.level.number === 1 ? Infinity : MAX_HEARTS;
    this.state = newGame(view.rules, hearts);
    this.hints = hints;
    this.earns = earns;
    this.perks = freshPerks();
    this.cleared = this.streak = this.mistakes = this.rescues = this.praised = this.nudges = 0;
    this.charge = charge;
    this.lastBlocked = { id: -1, time: 0 };
    this.animations = new BoardAnimations(this.stage, this.particles, this.sounds, view);
    this.animations.drawRopes(drawDelay);
    this.hud.show(titleOf(view), view.rules.ropeIds.length, hearts, hints, view.level.mood, drawDelay);
    // Four ropes are too few to explain a jet.
    this.hud.setBoost(charge, view.level.number !== 1);
    this.guide.start(view, this.state, earns, drawDelay);
    this.showFree(view, this.state);
    if (view.level.tutorial) this.later(900 + drawDelay * 1000, () => this.point());
    else this.waitForPlayer();
  }

  stop(): void {
    this.guide.stop();
    this.projected.clear();
    this.hinted = this.pointed = this.held = null;
    this.pointer = null;
    this.clearTimers();
    this.stopLooking();
    this.flight.forEach((timer) => clearTimeout(timer));
    this.flight = [];
    this.show.stop();
    // A jet that flies for somebody else may go on.
    if (this.jetWay?.isActive()) this.jet.hide();
    this.heart.hide();
    this.isBusy = false;
    this.animations?.stop();
    this.animations = null;
    this.state = null;
    this.view = null;
    this.hud.hidePointer();
  }

  /** The ropes stay where they are while a menu is open. */
  pause(): void {
    this.clearTimers();
    this.settle();
    this.pointed = null;
    this.hud.hidePointer();
  }

  resume(): void {
    if (this.playing) {
      this.guide.remind();
      this.waitForPlayer();
      if (this.hinted !== null) this.point(this.hinted, false, true);
    }
  }

  /** A finger is down. The rope under it swells, and if the finger stays, the board tells what will happen. */
  hold(x: number, y: number): void {
    const { animations } = this;
    if (!animations || !this.playing) return;
    const id = this.ropeAt(x, y);
    if (id === this.held && this.looking.length) return;
    this.isEcho = this.echoes(id);
    if (this.isEcho) return;
    this.clearTimers();
    this.settle();
    this.held = id;
    animations.hold(id);
    if (id === null) return;
    this.looking = [
      window.setTimeout(() => animations.focus(id), FOCUS_DELAY),
      window.setTimeout(() => this.look(id), LOOK_DELAY),
    ];
  }

  cancel(): void {
    if (this.isBusy) return;
    this.settle();
    if (this.playing) this.waitForPlayer();
  }

  /** Shows whether a rope can go and, if not, what lies on it. */
  private look(id: number): void {
    const { view, animations, state } = this;
    if (!view || !animations || state?.status !== 'playing') return;
    this.hasLooked = true;
    if (id !== this.pointed) {
      // The finger of a hint or a lesson would only distract. It comes back afterwards.
      this.pointed = null;
      this.hud.hidePointer();
    }
    const blockers = blockersOf(view.rules, state.remaining, id);
    if (blockers.length > 0 && !this.passes(view, state, id)) {
      animations.strain(id, blockers);
      this.guide.explain(view, id, blockers, true);
      return;
    }
    animations.rise(id);
    this.guide.say(blockers.length > 0 ? 'Pass ready • let go to pull it out'
      : state.frozen.has(id) ? 'Free • two taps break the ice' : 'Free • let go to pull it', 4000, 0, true);
  }

  /** A pass pulls a rope out from under others. It opens no locks. */
  private passes({ specials }: BoardView, { remaining }: GameState, id: number): boolean {
    return this.perks.pass && !specials.locks.some((pair) => pair.lock === id && remaining.has(pair.key));
  }

  /** The rope has just been refused, and here comes the second half of a double tap. */
  private echoes(id: number | null): boolean {
    return id !== null && id === this.lastBlocked.id && performance.now() - this.lastBlocked.time < DOUBLE_TAP;
  }

  private stopLooking(): void {
    this.looking.forEach((timer) => clearTimeout(timer));
    this.looking = [];
  }

  /** The board looks as usual again. */
  private settle(): void {
    this.stopLooking();
    this.held = null;
    this.hasLooked = false;
    this.animations?.settle();
    this.guide.clearMarks();
  }

  tap(x: number, y: number): void {
    const { view, animations, state } = this;
    if (!view || !animations || !state || !this.playing) return;
    animations.finishOpening();
    const id = this.ropeAt(x, y);
    // The explanation of the mistake goes on.
    if ((this.isEcho && id === this.lastBlocked.id) || this.echoes(id)) return;
    if (id !== null && id === this.held && this.hasLooked && !this.passes(view, state, id) && blockersOf(view.rules, state.remaining, id).length > 0) {
      // Looking is free. The rings stay for a moment, because the finger was in the way.
      this.stopLooking();
      this.waitForPlayer();
      this.later(LOOK_REST, () => this.settle());
      return;
    }
    this.settle();
    if (id === null) {
      this.waitForPlayer();
      return;
    }

    const move = playMove(view.rules, view.specials, state, id, this.perks);
    const { result, second, thawed } = move;
    this.perks = move.perks;
    if (move.notice) this.guide.say(!this.earns && this.perks.bonus ? 'Express delivery!' : move.notice);
    if (result.type === 'cleared' || result.type === 'cracked') {
      this.lastBlocked.id = -1;
      this.hinted = null;
      animations.stopHint();
      this.guide.refresh(view, result.state);
      this.showFree(view, result.state);
    }
    this.state = result.state;
    if (result.type === 'cleared') {
      if (thawed?.length) {
        thawed.forEach((frozen, i) => animations.crack(frozen, i > 0));
      }
      this.fill(charged(this.charge));
      if (second !== undefined) this.clear(view, animations, second, x, y, result.state, true);
      this.clear(view, animations, id, x, y, result.state);
      if (!move.notice) this.applaud(result.state);
    } else if (result.type === 'cracked') {
      animations.crack(id);
      this.waitForPlayer();
    } else if (result.type === 'blocked') {
      this.lastBlocked = { id, time: performance.now() };
      this.advise(view, animations, id, result.blockers);
      if (result.state !== state) {
        this.streak = this.praised = 0;
        this.fill(cooled(this.charge));
        this.mistakes++;
        this.hud.loseHeart(result.state.hearts);
        if (Number.isFinite(result.state.hearts)) this.heart.play(x, y);
      }
      this.waitForPlayer();
      this.later(ADVICE_TIME, () => this.settle());
      if (result.state.status === 'lost') {
        this.clearTimers();
        this.hud.hidePointer();
        const share = this.cleared / view.rules.ropeIds.length;
        this.later(SLUMP_DELAY, () => animations.slump());
        this.later(LOST_DELAY, () => this.onLost(share, rescueCost(this.rescues)));
      }
    }
  }

  /** After a mistake: why the rope stays, and the way to one that can go. A mistake should never lead to the next. */
  private advise(view: BoardView, animations: BoardAnimations, id: number, blockers: readonly number[]): void {
    const { remaining } = this.state!;
    const way = wayOut(view.rules, remaining, id);
    const first = way[way.length - 1];
    animations.blocked(id, blockers, way);
    this.guide.explain(view, id, blockers, false);
    // A finger or a hint already points at a rope.
    const hasPointer = this.hinted !== null || view.level.tutorial;
    this.guide.leadOut(view, way, hasPointer ? null : way.length > 1 ? 'Start here' : 'This one first', view.quietSpot(first, remaining));
  }

  /** The player pays hints to go on with everything cleared so far. */
  revive(): void {
    const { view, state } = this;
    if (!view || state?.status !== 'lost') return;
    this.settle();
    this.hints -= rescueCost(this.rescues++);
    this.state = rescue(state);
    this.hud.setHints(this.hints);
    this.hud.regainHearts(this.state.hearts);
    this.guide.start(view, this.state, this.earns);
    this.guide.say('Back on track!');
    this.animations?.wake(freeRopes(view.rules, this.state.remaining));
    this.waitForPlayer();
  }

  /** Sends the jet over the board. It pulls free ropes one after the other, without any risk. */
  boost(): void {
    const { view, animations, state } = this;
    if (!view || !animations || !state || !this.playing) return;
    if (this.charge < BOOST_FULL) {
      this.guide.say(`${BOOST_FULL - this.charge} more clean taps fill the jet`);
      return;
    }
    animations.finishOpening();
    const { feature } = view.specials;
    // Shields, passes and parcels are a reward for the player's own finger.
    const marked = feature && feature.kind !== 'route' && feature.kind !== 'gate' ? feature.tags.map((tag) => tag.id) : [];
    const { ids, state: after } = planJet(view.rules, state, boostReach(view.rules.ropeIds.length), new Set(marked), this.worth(view, state));
    if (ids.length === 0) {
      this.guide.say('Tap the marked rope first');
      return;
    }
    const stops = ids.map((id) => {
      const spot = view.quietSpot(id, state.remaining);
      return this.stage.toScreen(spot.x, spot.y, spot.z);
    });
    this.settle();
    animations.stopHint();
    this.hinted = null;
    this.lastBlocked.id = -1;
    this.clearTimers();
    this.pointed = null;
    this.hud.hidePointer();
    this.fill(0);
    this.state = after;
    this.guide.refresh(view, after);
    this.showFree(view, after);
    this.sounds.play('whoosh', 1.25);
    this.flyJet(stops);
    this.hud.praise('Jet boost!', '#1fa6f0');
    ids.forEach((id, i) => this.flight.push(window.setTimeout(() => {
      this.stage.shake = Math.max(this.stage.shake, 0.7);
      const pending = new Set([...after.remaining, ...ids.slice(i + 1)]);
      this.clear(view, animations, id, stops[i].x, stops[i].y, after, i < ids.length - 1, pending);
    }, JET_START + i * JET_LEG)));
  }

  /** The jet leaves its button, passes every stop and flies off the screen. */
  private flyJet(stops: readonly { x: number; y: number }[]): void {
    const { stage } = this;
    const from = this.hud.jetPlace();
    const last = stops[stops.length - 1];
    const start = JET_START / 1000;
    const end = start + ((stops.length - 1) * JET_LEG) / 1000;
    this.jetWay = this.jet.fly([
      { at: 0, ...from }, ...stops.map((stop, i) => ({ at: start + (i * JET_LEG) / 1000, ...stop })),
      { at: end + 0.42, x: stage.size.width + 120 * stage.air.scale, y: last.y - 190 * stage.air.scale },
    ], (time) => {
      // It grows as it climbs up from its button.
      const climb = Math.min(1, time / start);
      return { size: 0.5 + 0.75 * climb, height: 12 + 150 * climb, puffs: climb > 0.4 };
    }, stage.invalidate);
  }

  /** Sends off a helper. Returns false when there is nothing for it to do. */
  use(power: Power): boolean {
    const { view, animations, state } = this;
    if (!view || !animations || !state || !this.playing) return false;
    animations.finishOpening();
    // Everything with a mark is for the player's own finger.
    const marked = new Set(view.specials.feature?.tags.map((tag) => tag.id));
    const blow = planBlow(power, view.rules, view.tangle, state, marked, this.worth(view, state));
    if (blow.ids.length === 0) {
      this.guide.say('Tap the marked rope first');
      return false;
    }
    const freeBefore = new Set(freeRopes(view.rules, state.remaining));
    const total = view.rules.ropeIds.length;
    this.settle();
    this.guide.hush();
    animations.stopHint();
    this.hinted = this.pointed = null;
    this.lastBlocked.id = -1;
    this.clearTimers();
    this.hud.hidePointer();
    this.isBusy = true;
    this.state = blow.state;
    const wait = this.stage.isZoomed ? ZOOM_OUT : 0;
    this.stage.resetZoom(wait);
    this.flight.push(window.setTimeout(() => this.show.play({
      power, blow, view, animations, from: this.hud.launch(power),
      onGone: () => {
        this.cleared++;
        this.hud.hurry(this.cleared / total, total - this.cleared);
      },
      onDone: () => this.calmDown(view, animations, blow.ids, freeBefore, power),
    }), wait * 1000));
    return true;
  }

  /** The helper is done, and the board belongs to the player again. */
  private calmDown(view: BoardView, animations: BoardAnimations, ids: readonly number[], freeBefore: ReadonlySet<number>, power: Power): void {
    const state = this.state!;
    this.isBusy = false;
    this.settle();
    this.guide.refresh(view, state);
    this.hud.praise(`${ids.length} ropes gone!`, POWER_COLORS[power]);
    if (state.status === 'won') {
      this.guide.stop();
      const { x, y } = view.ropes.pointAt(ids[ids.length - 1], 0.5, new Vector3());
      this.flight.push(window.setTimeout(() => this.onWin(x, y), LAST_BLOW * 1000));
      return;
    }
    this.showFree(view, state);
    animations.wake(freeRopes(view.rules, state.remaining).filter((id) => !freeBefore.has(id)));
    this.waitForPlayer();
  }

  say(text: string): void {
    this.guide.say(text);
  }

  private fill(charge: number): void {
    const isNews = charge === BOOST_FULL && this.charge < BOOST_FULL;
    this.charge = charge;
    this.hud.setBoost(charge);
    if (!isNews || this.view?.level.number === 1) return;
    this.sounds.play('unlock', 1.35);
    if (this.view?.level.tutorial || (this.view?.level.number ?? 0) <= 4) this.guide.say('Jet ready • tap it to pull ropes', 3200);
  }

  /** Lights up the free rope that opens the most other ropes. */
  showHint(): 'free' | 'used' | 'empty' {
    const { view, animations, state } = this;
    if (!view || !animations || !state || !this.playing) return 'empty';
    animations.finishOpening();
    const id = this.hinted ?? this.pointed ?? this.bestRope(view, state);
    const free = this.hinted !== null || this.pointed !== null || this.perks.guides > 0 || view.level.tutorial;
    if (!free && !this.hints) {
      this.guide.say('Out of hints • check Rewards at home');
      return 'empty';
    }
    if (!free) this.hints--;
    this.settle();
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

  /** `linked` ropes leave together with another one. `remaining` holds the ropes that are still there then. */
  private clear(
    view: BoardView, animations: BoardAnimations, id: number, x: number, y: number, state: GameState, linked = false, remaining = state.remaining,
  ): void {
    const total = view.rules.ropeIds.length;
    const cleared = ++this.cleared;
    const streak = ++this.streak;
    const color = hex(ROPE_COLORS[view.ropes.shapes[id].color]);
    const onPop = (atX: number, atY: number) => {
      const screen = this.stage.toScreen(atX, atY, 6);
      this.hud.flyToPlane(screen.x, screen.y, color, cleared / total, total - cleared);
      if (!linked && state.status === 'won') this.onWin(atX, atY);
      else this.hud.countRun(streak, screen.x, screen.y, color);
    };
    const freed = freedBy(view.rules, remaining, id);
    if (view.ropes.states[id].ice > 0) animations.pull(id, cleared - 1, freed, onPop);
    else animations.clear(id, linked ? 0.5 : this.placeOn(id, x, y), cleared - 1, freed, onPop);
    if (linked) return;
    if (state.status === 'won') {
      this.clearTimers();
      this.hud.hidePointer();
      this.guide.stop();
    } else {
      this.waitForPlayer();
    }
  }

  /** A word for every fifth rope without a mistake. */
  private applaud(state: GameState): void {
    const praise = PRAISE.find(([from]) => this.streak >= from);
    if (!praise || praise[0] <= this.praised || state.status !== 'playing') return;
    this.praised = praise[0];
    this.hud.praise(praise[1], praise[2]);
    this.sounds.play('star');
  }

  private showFree(view: BoardView, state: GameState): void {
    const { number } = view.level;
    if (number > 0 && number <= TEACHING) this.animations?.showFree(freeRopes(view.rules, state.remaining));
  }

  private bestRope(view: BoardView, state: GameState): number {
    const worth = this.worth(view, state);
    return freeRopes(view.rules, state.remaining).sort((a, b) => worth(b) - worth(a))[0];
  }

  /** Tells how much a rope opens up. New things and marked ropes come first. */
  private worth(view: BoardView, { remaining }: GameState): (id: number) => number {
    const { ice, locks, feature } = view.specials;
    // In the first level with something new, the finger shows the new thing.
    const isNews = (id: number) => view.level.tutorial && (ice.includes(id) || locks.some(({ key }) => key === id));
    const score = new Map<number, number>();
    return (id: number) => {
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
  }

  private ropeAt(x: number, y: number): number | null {
    const { view, state } = this;
    if (!view || !state) return null;
    // A visible hint is also a tap target. It must win against a neighbouring badge or crossing.
    if (this.pointed !== null && this.pointer && state.remaining.has(this.pointed)
      && Math.hypot(x - this.pointer.x, y - this.pointer.y) <= 10) return this.pointed;
    const marker = this.guide.hit(x, y);
    if (marker !== undefined && state.remaining.has(marker)) return marker;
    for (const [i, pair] of view.specials.locks.entries()) {
      if (!state.remaining.has(pair.key) || !state.remaining.has(pair.lock)) continue;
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
    if (this.isBusy) return;
    const number = this.view?.level.number ?? 0;
    if (this.hinted !== null) {
      this.point(this.hinted);
    } else if (this.charge >= BOOST_FULL && number > 1 && number < 4) {
      this.later(700, () => this.hud.pointAt('jet'));
    } else if (this.perks.guides > 0) {
      this.later(420, () => this.point(undefined, true, true));
    } else if (this.view?.level.tutorial) {
      this.later(this.view.level.number === 1 ? 650 : POINTER_DELAY, () => this.point());
    } else {
      this.later(NUDGE_DELAY, () => this.nudge());
    }
  }

  /** Nobody should stare at the board without an idea: a free rope hops. Hard levels only point to what helps. */
  private nudge(): void {
    const { view, animations, state } = this;
    if (!view || !animations || !state || !this.playing) return;
    const isTough = view.level.mood === 'hard' || view.level.mood === 'boss';
    const turn = this.nudges++;
    const help = [...(this.hints > 0 ? ['hint' as const] : []), ...this.helpers];
    if (!isTough && turn % 2 === 0) animations.hop(this.bestRope(view, state), 0, true);
    else if (help.length > 0) this.hud.nudge(help[(isTough ? turn : turn >> 1) % help.length]);
    this.waitForPlayer();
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
    this.pointer = { x, y };
    this.pointerRevision = this.stage.revision;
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
