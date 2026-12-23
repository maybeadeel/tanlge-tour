import gsap from 'gsap';
import { Endings } from './animations/endings';
import { reducedMotion, setReducedMotion } from './animations/motion';
import { MELODIES } from './audio/melodies';
import type { Sounds } from './audio/sounds';
import { Game } from './game';
import { setBuzz } from './haptics';
import { Input, type InputTarget } from './input';
import { LEVELS, type Level } from './levels';
import { COUNTRIES, type Country } from './levels/countries';
import { dailyLevel, freeLevel } from './levels/daily';
import { giftIsReady, milesFor, openGift, recordWin, towardsGift } from './rewards';
import { dayOf, storeSave, type Save } from './save';
import { BoardView } from './scene/boardView';
import { Logo } from './scene/logo';
import { Particles } from './scene/particles';
import { homeShot, playShot } from './scene/shots';
import type { Stage } from './scene/stage';
import { STAMP_WIDTH } from './scene/stampArt';
import { Desk } from './scene/desk';
import { LostCard, MenuCard, RopesCard, showGift, sweepTo } from './ui/cards';
import { nextFrame } from './ui/dom';
import { Home } from './ui/home';
import { Hud } from './ui/hud';
import { Passport } from './ui/passport';
import { WorldMap } from './ui/worldMap';
import { RewardCenter } from './ui/rewardCenter';
import { WinScreen } from './ui/win';

type Screen = 'start' | 'home' | 'playing' | 'won' | 'moving';
type Kind = 'tour' | 'daily' | 'replay' | 'free';

interface Trip {
  level: Level;
  kind: Kind;
}

/** Greets the player after the last level. */
const FAREWELL: Country = { ...COUNTRIES.welcome, greeting: 'Bravo!', name: 'Tour complete' };

/** Leads the player through the game: home, levels, rewards and back. */
export class Tour implements InputTarget {
  private readonly stage: Stage;
  private readonly sounds: Sounds;
  private readonly save: Save;
  private readonly desk: Desk;
  private readonly logo = new Logo();
  private readonly particles = new Particles();
  private readonly endings: Endings;
  private readonly hud = new Hud();
  private readonly home = new Home();
  private readonly win: WinScreen;
  private readonly menu: MenuCard;
  private readonly lost = new LostCard();
  private readonly passport: Passport;
  private readonly map: WorldMap;
  private readonly rewards: RewardCenter;
  private readonly ropes: RopesCard;
  private readonly game: Game;

  private screen: Screen = 'start';
  private trip: Trip;
  private view: BoardView | null = null;
  /** The next board, built while the player still enjoys the last one. */
  private coming: { trip: Trip; view: Promise<BoardView> } | null = null;

  constructor(canvas: HTMLCanvasElement, stage: Stage, sounds: Sounds, save: Save) {
    this.stage = stage;
    this.sounds = sounds;
    this.save = save;
    this.trip = this.nextTrip();
    this.desk = new Desk(stage.scene);
    this.endings = new Endings(stage, this.particles, sounds);
    this.win = new WinScreen(sounds);
    this.menu = new MenuCard(save);
    this.passport = new Passport(save);
    this.map = new WorldMap(save);
    this.rewards = new RewardCenter(save, sounds);
    this.ropes = new RopesCard(save);
    this.game = new Game(stage, this.particles, sounds, this.hud);
    stage.scene.add(this.logo.group, this.particles.mesh);
    stage.updaters.add((seconds) => {
      const moved = this.view?.update(seconds) ?? false;
      const sunny = this.desk.update(seconds);
      return this.particles.update(seconds) || moved || sunny;
    });
    stage.onResize = () => this.game.followPointer();
    stage.onZoom = (zoom) => {
      this.hud.setZoomed(zoom > 1.1);
      this.game.followPointer();
    };
    new Input(canvas, stage, this);
    this.applySettings();
    this.connect();
  }

  /** The first thing the player sees. New players dive straight into the first level. */
  /** `onShown` is called when the first picture is on the screen. */
  async begin(onShown: () => void): Promise<void> {
    const { level } = this.trip;
    this.dress(level.country);
    this.stage.show(homeShot);
    this.view = await this.build(this.trip);
    this.stage.scene.add(this.view.group);
    this.stage.prepare();
    // The second frame begins when the first one has been drawn.
    requestAnimationFrame(() => requestAnimationFrame(onShown));
    const isNew = this.save.next === 1 && this.save.miles === 0;
    this.logo.appear(this.stage);
    if (!isNew) {
      this.showHome();
      return;
    }
    this.screen = 'home';
    await wait(reducedMotion() ? 900 : 1900);
    if (this.screen === 'home') this.play();
  }

  // ---------- Fingers ----------

  get looks(): boolean {
    return this.screen === 'won';
  }

  get zooms(): boolean {
    return this.screen === 'playing' && this.game.playing;
  }

  hold(x: number, y: number): void {
    if (this.screen === 'playing') this.game.hold(x, y);
  }

  tap(x: number, y: number): void {
    if (this.menu.isOpen || this.map.isOpen || this.rewards.isOpen || this.passport.isOpen || this.ropes.isOpen || this.lost.isOpen) return;
    if (this.screen === 'playing') this.game.tap(x, y);
    else if (this.screen === 'home') this.play();
    else if (this.screen === 'won' && !this.endings.skip()) this.win.skip();
  }

  cancel(): void {
    this.game.cancel();
  }

  look(dx: number, dy: number): void {
    if (!this.endings.skip()) this.endings.look(dx, dy);
  }

  lookEnd(): void {
    this.endings.lookEnd();
  }

  /** The back button of Android. Returns false when the app may close. */
  back(): boolean {
    if (this.rewards.isOpen) this.rewards.close();
    else if (this.map.isOpen) this.map.close();
    else if (this.lost.isOpen) this.lost.back();
    else if (this.passport.isOpen) this.passport.close();
    else if (this.ropes.isOpen) this.ropes.leave();
    else if (this.menu.isOpen) this.menu.leave();
    else if (this.screen === 'playing') this.pause();
    else if (this.screen === 'won') void this.goHome();
    else return this.screen !== 'home';
    return true;
  }

  // ---------- Screens ----------

  private showHome(): void {
    this.screen = 'home';
    this.home.show(this.save, today());
  }

  private play(): void {
    if (!this.view || this.screen === 'moving') return;
    this.sounds.play('button');
    this.home.leave(this.screen === 'home');
    this.logo.leave(this.stage);
    this.enterLevel(this.view, reducedMotion() ? 0 : 0.75);
  }

  /** Flies to the board and lets the player begin. The ropes are ready before the camera stops. */
  private enterLevel(view: BoardView, flight: number, drawDelay = 0): void {
    this.screen = 'playing';
    this.desk.arrive();
    this.sounds.useMelody(MELODIES[view.level.country.id]);
    this.stage.show(playShot, flight, 'power3.inOut');
    this.game.start(view, this.save.hints, drawDelay + flight * 0.45, this.paysMiles());
  }

  private pause(): void {
    if (this.screen !== 'playing' || !this.game.playing) return;
    this.game.pause();
    this.menu.show(true);
  }

  private retry(): void {
    if (!this.view) return;
    this.game.stop();
    this.particles.clear();
    this.view.reset();
    this.enterLevel(this.view, 0);
  }

  private paysMiles(): boolean {
    const { kind, level } = this.trip;
    if (kind === 'tour') return level.number === this.save.next;
    if (kind === 'daily') return this.save.dailyDone !== today();
    return kind === 'free';
  }

  private won(x: number, y: number): void {
    const { view, save, trip } = this;
    if (!view) return;
    this.screen = 'won';
    this.stage.resetZoom();
    this.hud.hide();
    const { picture, number } = trip.level;
    const { stars } = this.game;
    const milesBefore = towardsGift(save);
    const isNews = this.paysMiles();
    if (isNews) save.miles += milesFor(stars) + this.game.extraMiles;
    if (trip.kind === 'daily' && isNews) {
      save.dailyDone = today();
      save.dailyCount++;
    }
    if (number > 0) {
      save.stars[picture.id] = Math.max(stars, save.stars[picture.id] ?? 0);
      save.dates[picture.id] ??= today();
      if (number === save.next) save.next++;
    }
    recordWin(save, today(), stars, isNews, trip.kind === 'daily');
    storeSave(save);
    this.endings.celebrate(view, x, y, () => this.win.show({
      stars, challenge: !!trip.level.challenge, name: picture.name, place: picture.place,
      milesBefore, milesAfter: towardsGift(save),
      button: trip.kind === 'tour' || trip.kind === 'free' ? 'Next' : 'Done',
    }));
    // Everything heavy happens after the fireworks, in small steps.
    void wait(2600).then(() => {
      if (this.screen === 'won' && this.view === view) this.prepareNext();
    });
  }

  /** After Next: postmark, gifts, and the next stamp slides onto the table. */
  private async goOn(): Promise<void> {
    if (this.screen !== 'won' || !this.view) return;
    this.screen = 'moving';
    this.sounds.play('button');
    this.endings.skip();
    this.win.hide();
    const old = this.view;
    const { kind, level } = this.trip;
    const isCountryDone = kind === 'tour' && LEVELS[level.number]?.country !== level.country;
    const isTourDone = kind === 'tour' && this.save.next > LEVELS.length;
    this.prepareNext();
    const { trip, view: building } = this.coming!;
    this.coming = null;

    await this.endings.leave(old, today());
    const sameTable = trip.level.country === old.level.country;
    while (giftIsReady(this.save)) {
      const gift = openGift(this.save);
      storeSave(this.save);
      await showGift(gift, this.sounds);
      this.sounds.play('button');
    }
    if (isCountryDone && level.country.id !== 'welcome') {
      await this.passport.award(level.country, this.sounds);
      this.sounds.play('button');
    }
    const change = async () => {
      this.trip = trip;
      this.view = await building;
      await this.wear(this.view);
      this.stage.scene.add(this.view.group);
      this.dress(trip.level.country);
      this.stage.prepare();
      this.passport.hide();
      old.dispose();
    };
    if (isTourDone) {
      await sweepTo(FAREWELL, this.sounds, change);
      this.returnHome(true);
      return;
    }
    if (kind === 'daily' || kind === 'replay') {
      await change();
      this.returnHome(true);
      return;
    }
    if (sameTable) {
      await change();
      this.endings.arrive(this.view!);
      this.enterLevel(this.view!, 0.01, 0.3);
      return;
    }
    await sweepTo(trip.level.country, this.sounds, async () => {
      await change();
      this.stage.show(playShot);
    });
    this.enterLevel(this.view!, 0.01);
  }

  private async goHome(): Promise<void> {
    if (this.screen === 'moving') return;
    const wasWon = this.screen === 'won';
    this.screen = 'moving';
    this.game.stop();
    this.particles.clear();
    this.hud.hide();
    this.win.hide();
    this.endings.stop();
    // Android Back from a win may race the background preparation of the next stamp.
    // Consume that board here, so Next can never replay a stale level or pay twice.
    const prepared = this.coming;
    this.coming = null;
    const next = prepared?.trip ?? this.nextTrip();
    const old = this.view!;
    if (!wasWon && next.level === old.level) {
      old.reset();
    } else {
      this.trip = next;
      this.view = await (prepared?.view ?? this.build(next));
      await this.wear(this.view);
      this.stage.scene.add(this.view.group);
      this.dress(next.level.country);
      this.stage.prepare();
      old.dispose();
    }
    this.returnHome(false);
  }

  private returnHome(slides: boolean): void {
    this.stage.show(homeShot, reducedMotion() ? 0 : 0.7, 'power3.inOut');
    this.logo.appear(this.stage);
    if (slides) this.endings.arrive(this.view!);
    this.showHome();
  }

  /** Opens any level from the home screen: the daily puzzle or a stamp from the passport. */
  private async open(trip: Trip): Promise<void> {
    if (this.screen !== 'home') return;
    if (trip.level === this.trip.level) {
      this.play();
      return;
    }
    this.screen = 'moving';
    this.sounds.play('button');
    this.home.leave(false);
    this.logo.leave(this.stage);
    const old = this.view!;
    const change = async () => {
      this.trip = trip;
      this.view = await this.build(trip);
      this.stage.scene.add(this.view.group);
      this.dress(trip.level.country);
      this.stage.prepare();
      old.dispose();
      this.stage.show(playShot);
    };
    await sweepTo(trip.level.country, this.sounds, change);
    this.enterLevel(this.view!, 0.01);
  }

  // ---------- Boards ----------

  private nextTrip(): Trip {
    const level = LEVELS[this.save.next - 1];
    return level ? { level, kind: 'tour' } : { level: freeLevel(), kind: 'free' };
  }

  private prepareNext(): void {
    if (this.coming) return;
    const trip = this.nextTrip();
    this.coming = { trip, view: this.build(trip) };
  }

  private async build({ level }: Trip): Promise<BoardView> {
    const { width } = this.stage.size;
    const sharpness = (width * Math.min(2, window.devicePixelRatio || 1)) / (STAMP_WIDTH + 4);
    const view = await BoardView.create(level, {
      skin: this.save.skin, pixelsPerUnit: Math.min(6.2, Math.max(3.4, sharpness)), rest: nextFrame,
    });
    this.stage.upload(...view.stamp.pictures);
    return view;
  }

  /** The player may have won new ropes after this board was built. */
  private async wear(view: BoardView): Promise<void> {
    if (view.ropes.skin !== this.save.skin) view.ropes.skin = this.save.skin;
  }

  private dress(country: Country): void {
    this.desk.show(country);
  }

  // ---------- Buttons ----------

  private applySettings(): void {
    this.sounds.muted = !this.save.sound;
    setBuzz(this.save.buzz);
    setReducedMotion(this.save.calm);
  }

  private connect(): void {
    this.game.onWin = (x, y) => this.won(x, y);
    this.game.onLost = (share) => {
      this.sounds.play('lose');
      this.lost.show(share);
    };
    this.hud.onPause = () => {
      this.sounds.play('button');
      this.pause();
    };
    this.hud.onHint = () => {
      if (!this.game.playing || this.menu.isOpen) return;
      const hint = this.game.showHint();
      if (hint === 'empty') {
        this.hud.nudgeHint();
        return;
      }
      this.sounds.play('button');
      if (hint === 'free') return;
      this.save.hints--;
      this.hud.setHints(this.save.hints);
      storeSave(this.save);
    };
    this.home.onPlay = () => this.play();
    this.home.onDaily = () => void this.open({ level: dailyLevel(today()), kind: 'daily' });
    this.home.onMap = () => {
      this.sounds.play('button');
      this.map.show();
    };
    this.home.onRewards = () => {
      this.sounds.play('button');
      this.rewards.show();
    };
    this.rewards.onChange = () => {
      this.home.fill(this.save, today());
      storeSave(this.save);
      if (this.view) void this.wear(this.view);
      this.stage.invalidate();
    };
    this.home.onPassport = () => {
      this.sounds.play('button');
      this.passport.show();
    };
    this.home.onRopes = () => {
      this.sounds.play('button');
      this.ropes.show();
      this.home.fill(this.save, today());
      storeSave(this.save);
    };
    this.home.onSettings = () => {
      this.sounds.play('button');
      this.menu.show(false);
    };
    this.map.onPlay = this.passport.onPlay = (level) => void this.open({ level, kind: level.number === this.save.next ? 'tour' : 'replay' });
    this.ropes.onChange = () => {
      storeSave(this.save);
      if (this.view) void this.wear(this.view);
      this.stage.invalidate();
    };
    this.menu.onChange = () => {
      this.applySettings();
      storeSave(this.save);
      this.sounds.play('button');
    };
    this.menu.onResume = () => {
      if (this.screen === 'playing') this.game.resume();
    };
    this.menu.onRestart = () => this.retry();
    this.menu.onHome = () => void this.goHome();
    this.lost.onRetry = () => {
      this.sounds.play('button');
      this.retry();
    };
    this.lost.onHome = () => void this.goHome();
    this.win.onNext = () => void this.goOn();
  }
}

const today = (): string => dayOf(new Date());
const wait = (ms: number): Promise<void> => new Promise((resolve) => {
  gsap.delayedCall(ms / 1000, resolve);
});
