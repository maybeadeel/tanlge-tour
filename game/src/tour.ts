import gsap from 'gsap';
import { Arrival } from './animations/arrival';
import { Endings } from './animations/endings';
import { Jet } from './animations/jet';
import { Opening } from './animations/opening';
import { Pastime } from './animations/pastime';
import { LETTER_NOTES } from './audio/openingScore';
import { startCharge } from './core/boost';
import { hasPower, POWER_LIST, POWERS, type Power } from './core/powers';
import { MELODIES } from './audio/melodies';
import type { Sounds } from './audio/sounds';
import { Game } from './game';
import { buzz, setBuzz } from './haptics';
import { Input, type InputTarget } from './input';
import { LEVELS, type Level } from './levels';
import { COUNTRIES, type Country } from './levels/countries';
import { dailyLevel, freeLevel } from './levels/daily';
import { MOOD_MILES } from './levels/difficulty';
import { newsIn, topicsOf, type Topic } from './levels/news';
import { earnHelper } from './refill';
import { giftIsReady, milesFor, openGift, recordWin, rewardsReady, towardsGift } from './rewards';
import { dayOf, storeSave, volumeOf, type Save } from './save';
import { BoardView } from './scene/boardView';
import { Logo } from './scene/logo';
import { Particles } from './scene/particles';
import { homeShot, playShot } from './scene/shots';
import type { Stage } from './scene/stage';
import { STAMP_HEIGHT, STAMP_MIDDLE_Y, STAMP_WIDTH } from './scene/stampArt';
import { Desk } from './scene/desk';
import { HEAVY_HIT, LostCard, MenuCard, RefillCard } from './ui/cards';
import { calmFrames, nextFrame } from './ui/dom';
import { GiftCard } from './ui/giftCard';
import { Home } from './ui/home';
import { Hud, POWER_NAMES } from './ui/hud';
import { Lesson } from './ui/lesson';
import { Nav, type Place } from './ui/nav';
import { Passport } from './ui/passport';
import { RewardCenter } from './ui/rewardCenter';
import { Ropes } from './ui/ropes';
import { WinScreen } from './ui/win';
import { WorldMap } from './ui/worldMap';

type Screen = 'start' | 'home' | 'playing' | 'won' | 'moving';
type Kind = 'tour' | 'daily' | 'replay' | 'free';

interface Trip {
  level: Level;
  kind: Kind;
  /** The place where the player chose an old stamp, and where the way back leads. */
  from?: Place;
}

/** Seconds of the flight to the board and back to the home screen. */
const OUTWARD = 0.8;
const HOMEWARD = 0.7;
/** The sky of a new country has nearly left after this time, and its ropes may fall. */
const CLEAR_SKY = 0.42;
/** Players look at the new board for a moment before something on it is explained. */
const LESSON_DELAY = 900;
/** The ribbon of a boss needs its time first. */
const BOSS_DELAY = 1800;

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
  private readonly jet: Jet;
  private readonly opening: Opening;
  private readonly endings: Endings;
  private readonly arrival: Arrival;
  private readonly pastime: Pastime;
  private readonly hud = new Hud();
  private readonly home = new Home();
  private readonly win: WinScreen;
  private readonly menu: MenuCard;
  private readonly lost = new LostCard();
  private readonly refill = new RefillCard();
  private readonly lesson = new Lesson();
  private readonly passport: Passport;
  private readonly map: WorldMap;
  private readonly rewards: RewardCenter;
  private readonly gifts: GiftCard;
  private readonly ropes: Ropes;
  private readonly nav: Nav;
  private readonly game: Game;

  private screen: Screen = 'start';
  private trip: Trip;
  /** Hints that the offered second chance costs. */
  private price = 0;
  /** Helpers that were filled up in this level. Once each is enough. */
  private readonly refilled = new Set<Power>();
  private view: BoardView | null = null;
  /** The next board, built while the player still enjoys the last one. */
  private coming: { trip: Trip; view: Promise<BoardView> } | null = null;

  constructor(canvas: HTMLCanvasElement, stage: Stage, sounds: Sounds, save: Save) {
    this.stage = stage;
    this.sounds = sounds;
    this.save = save;
    this.trip = this.nextTrip();
    this.desk = new Desk(stage.scene);
    this.jet = new Jet(stage.air);
    this.opening = new Opening(stage, this.logo, this.desk, this.particles, sounds, this.jet);
    this.endings = new Endings(stage, this.particles, sounds);
    this.arrival = new Arrival(stage, sounds, this.jet);
    this.pastime = new Pastime(stage, this.logo, this.jet);
    this.win = new WinScreen(sounds, stage);
    this.menu = new MenuCard(save);
    this.passport = new Passport(save);
    this.map = new WorldMap(save);
    this.gifts = new GiftCard(stage, sounds);
    this.rewards = new RewardCenter(save, sounds, this.gifts);
    this.ropes = new Ropes(save);
    this.nav = new Nav({ map: this.map, passport: this.passport, ropes: this.ropes, rewards: this.rewards });
    this.game = new Game(stage, this.particles, sounds, this.hud, this.jet);
    stage.scene.add(this.logo.group, this.particles.mesh);
    stage.updaters.add((seconds) => {
      const moved = this.view?.update(seconds) ?? false;
      const sunny = this.desk.update(seconds);
      const isAiry = stage.air.update(seconds);
      const isWaving = this.logo.update(seconds);
      return this.particles.update(seconds) || moved || sunny || isAiry || isWaving;
    });
    stage.onResize = () => this.game.followPointer();
    stage.onRestored = () => {
      this.passport.forget();
      this.nav.refill();
    };
    stage.onZoom = (zoom) => {
      this.hud.setZoomed(zoom > 1.1);
      this.game.followPointer();
    };
    new Input(canvas, stage, this);
    this.applySettings();
    this.connect();
  }

  /**
   * The name of the game, and then home. New players dive straight into the first level.
   * `onShown` is called when the first picture is on the screen.
   */
  async begin(onShown: () => void): Promise<void> {
    const { level } = this.trip;
    this.dress(level.country);
    this.opening.prepare();
    this.view = await this.build(this.trip);
    this.stage.scene.add(this.view.group);
    this.stage.prepare();
    // The graphics chip gets to know everything now, so the opening never has to wait for it.
    this.particles.sparkle(0, 0, 0, 0, [1, 1, 1]);
    this.particles.update(0.2);
    this.stage.rehearse(homeShot);
    this.particles.clear();
    this.endings.hide(this.view);
    await calmFrames();
    onShown();
    await this.opening.play();
    this.opening.leave();
    this.endings.rise(this.view);
    if (this.save.next === 1 && this.save.miles === 0) {
      this.screen = 'home';
      this.play();
      return;
    }
    this.stage.show(homeShot, HOMEWARD, 'power3.inOut');
    this.showHome(HOMEWARD);
  }

  // ---------- Fingers ----------

  get looks(): boolean {
    return this.screen === 'won' || (this.screen === 'home' && this.nav.isShown);
  }

  get zooms(): boolean {
    return this.screen === 'playing' && this.game.playing;
  }

  hold(x: number, y: number): void {
    if (this.screen === 'playing') this.game.hold(x, y);
  }

  tap(x: number, y: number): void {
    this.opening.skip();
    if (this.hasCard || this.nav.place !== 'home') return;
    if (this.screen === 'playing') this.game.tap(x, y);
    else if (this.screen === 'home') {
      if (this.isOnStamp(x, y)) this.play();
      else this.pokeName(x, y);
    } else if (this.screen === 'won' && !this.endings.skip()) this.win.skip();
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

  /** A card lies on top of everything and waits for an answer. */
  private get hasCard(): boolean {
    return this.menu.isOpen || this.lost.isOpen || this.lesson.isOpen || this.refill.isOpen;
  }

  private isOnStamp(x: number, y: number): boolean {
    const spot = this.stage.toBoard(x, y);
    return Math.abs(spot.x) < STAMP_WIDTH / 2 && Math.abs(spot.y - STAMP_MIDDLE_Y) < STAMP_HEIGHT / 2;
  }

  /** The letters of the name are toys: each one jumps and plays its note of the opening. */
  private pokeName(x: number, y: number): void {
    const spot = this.stage.toBoard(x, y);
    const letter = this.logo.letterAt(spot.x, spot.y);
    if (!letter) return;
    this.sounds.chime(LETTER_NOTES[this.logo.letters.indexOf(letter)][1]);
    buzz('light');
    this.logo.hop(letter, this.stage);
    this.logo.ripple(letter, 2.4, 80);
  }

  /** The back button of Android. Returns false when the app may close. */
  back(): boolean {
    this.opening.skip();
    if (this.rewards.back() || this.passport.back()) return true;
    if (this.lesson.isOpen) this.lesson.close();
    else if (this.refill.isOpen) this.refill.leave();
    else if (this.menu.isOpen) this.menu.leave();
    else if (this.lost.isOpen) this.lost.back();
    else if (this.nav.place !== 'home') this.nav.go('home');
    else if (this.screen === 'playing') this.pause();
    else if (this.screen === 'won') void this.goHome();
    else return this.screen !== 'home';
    return true;
  }

  // ---------- Screens ----------

  private showHome(flight: number): void {
    this.screen = 'home';
    this.home.show(this.save, today(), flight * 0.55);
    this.refresh();
    this.nav.show();
    this.beAtHome();
  }

  /** The stamp floats, and now and then something happens. */
  private beAtHome(): void {
    this.endings.float(this.view!);
    this.pastime.begin(() => this.endings.hop(this.view!));
  }

  /** Brings everything up to date that tells about the save on the home screen and in the bar. */
  private refresh(): void {
    this.home.fill(this.save, today());
    this.nav.badge('ropes', this.save.newSkin);
    this.nav.badge('rewards', rewardsReady(this.save, today()));
  }

  private play(): void {
    if (!this.view || this.screen !== 'home') return;
    this.sounds.play('button');
    this.pastime.end();
    this.nav.leave();
    this.home.leave(true);
    this.logo.leave(this.stage);
    this.stage.swoop(OUTWARD, 21, -13);
    this.enterLevel(this.view, OUTWARD);
  }

  /** Flies to the board and lets the player begin. The ropes are ready before the camera stops. */
  private enterLevel(view: BoardView, flight: number, drawDelay = 0): void {
    this.screen = 'playing';
    this.desk.arrive();
    this.desk.tidy(false);
    this.endings.land(view, flight);
    this.sounds.useMelody(MELODIES[view.level.country.id]);
    this.stage.show(playShot, flight, 'power3.inOut');
    const delay = drawDelay + flight * 0.45;
    const { mood } = view.level;
    // Whoever tries again knows already.
    if (flight > 0 && (mood === 'hard' || mood === 'boss')) {
      this.hud.announce(mood, this.paysMiles() ? MOOD_MILES[mood] : 0, delay);
      gsap.delayedCall(delay + 0.12, () => this.view === view && this.sounds.play('slam', mood === 'boss' ? 0.8 : 1.05));
    }
    this.refilled.clear();
    this.showPowers();
    this.game.start(view, this.save.hints, delay, this.paysMiles(), startCharge(this.save.winStreak));
    void this.teach(view, delay * 1000 + (mood === 'boss' ? BOSS_DELAY : LESSON_DELAY));
  }

  /** Explains what this board brings for the first time. */
  private async teach(view: BoardView, delay: number): Promise<void> {
    const news = () => newsIn(view.specials, view.level.number, this.save);
    if (news().length === 0) return;
    await wait(delay);
    while (this.view === view && (this.game.busy || this.hasCard)) await wait(200);
    // The player may have been quicker and may know it by now.
    if (this.view === view && this.screen === 'playing' && this.game.playing) await this.explain(news());
  }

  private async explain(topics: readonly Topic[]): Promise<void> {
    if (topics.length === 0) return;
    this.game.pause();
    for (const topic of topics) {
      this.sounds.play('gift');
      await this.lesson.open(topic);
      this.sounds.play('button');
      this.save.seen.push(topic);
    }
    storeSave(this.save);
    this.showPowers();
    this.game.resume();
    // The finger shows where the new helper waits.
    const helper = POWER_LIST.find((power) => topics.includes(power));
    if (helper) this.hud.pointAt(helper);
  }

  /** A helper was tapped. It is explained the first time, then it goes to work. When none is left, there is one more. */
  private usePower(power: Power): void {
    const { save, game, hud } = this;
    if (this.screen !== 'playing' || !game.playing || this.hasCard) return;
    const name = POWER_NAMES[power];
    if (!hasPower(power, save.next)) {
      hud.nudge(power);
      game.say(`${name} • comes with level ${POWERS[power]}`);
    } else if (!save.seen.includes(power)) {
      void this.explain([power]);
    } else if (save.powers[power] > 0) {
      if (!game.use(power)) return;
      save.powers[power]--;
      storeSave(save);
      this.showPowers();
    } else if (this.refilled.has(power)) {
      hud.nudge(power);
      game.say(`More ${name.toLowerCase()}s in the next level`);
    } else {
      this.sounds.play('button');
      game.pause();
      this.refill.show(power, name.toLowerCase());
    }
  }

  /** One more of a helper, once in every level. */
  private async refillPower(power: Power): Promise<void> {
    if (await earnHelper()) {
      this.refilled.add(power);
      this.save.powers[power]++;
      storeSave(this.save);
      this.showPowers();
      this.sounds.play('gift');
      this.hud.nudge(power);
    }
    this.game.resume();
  }

  private showPowers(): void {
    const { powers, next, seen } = this.save;
    this.hud.setPowers(powers, next, (power) => !this.refilled.has(power));
    this.game.helpers = POWER_LIST.filter((power) => hasPower(power, next) && seen.includes(power) && powers[power] > 0);
  }

  /** Shows again how to look at ropes, everything special on this board, and the helpers. */
  private async help(): Promise<void> {
    if (!this.view) return;
    const helpers = POWER_LIST.filter((power) => hasPower(power, this.save.next));
    const topics = ['look' as const, ...topicsOf(this.view.specials), ...helpers];
    for (const [i, topic] of topics.entries()) {
      const goesOn = await this.lesson.open(topic, [i + 1, topics.length]);
      this.sounds.play('button');
      if (!goesOn) break;
    }
    this.game.resume();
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
    this.stage.air.particles.clear();
    this.stage.air.puffs.clear();
    this.view.reset();
    this.enterLevel(this.view, 0);
  }

  /** Out of hearts and not going on: the run of wins is over. Replays never put it at risk. */
  private endRun(): void {
    if (!this.paysMiles() || this.save.winStreak === 0) return;
    this.save.winStreak = 0;
    storeSave(this.save);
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
    if (isNews) {
      save.miles += milesFor(stars) + this.game.extraMiles;
      save.winStreak++;
      save.bestWinStreak = Math.max(save.bestWinStreak, save.winStreak);
    }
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
    const goesOn = trip.kind === 'tour' || trip.kind === 'free';
    this.endings.celebrate(view, x, y, () => this.win.show({
      stars, mood: trip.level.mood, winStreak: isNews ? save.winStreak : 0, name: picture.name, place: picture.place,
      milesBefore, milesAfter: towardsGift(save),
      button: goesOn ? 'Next' : 'Done',
      // A finished country ends with a ceremony. Nobody should walk out of it by mistake.
      mayLeave: goesOn && !this.endsCountry(),
    }));
    // Everything heavy happens after the fireworks, in small steps.
    void wait(2600).then(() => {
      if (this.screen === 'won' && this.view === view) this.prepareNext();
    });
  }

  /** True for the last level of a country, the first time around. */
  private endsCountry(): boolean {
    const { kind, level } = this.trip;
    return kind === 'tour' && LEVELS[level.number]?.country !== level.country;
  }

  /** After Next: postmark, gifts, and the next stamp slides onto the table. */
  private async goOn(): Promise<void> {
    if (this.screen !== 'won' || !this.view) return;
    this.screen = 'moving';
    this.sounds.play('button');
    this.endings.skip();
    this.win.hide();
    const old = this.view;
    const { kind, level, from } = this.trip;
    const isCountryDone = this.endsCountry();
    const isTourDone = kind === 'tour' && this.save.next > LEVELS.length;
    this.prepareNext();
    const { trip, view: building } = this.coming!;
    this.coming = null;

    await this.endings.leave(old, today());
    const sameTable = trip.level.country === old.level.country;
    // Additional unclaimed chests stay in Rewards instead of blocking the entire trip.
    if (giftIsReady(this.save)) {
      const gift = openGift(this.save);
      storeSave(this.save);
      await this.gifts.open(gift);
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
      this.passport.putAway();
      old.dispose();
    };
    if (isTourDone) {
      await this.arrival.sweep(FAREWELL, change);
      this.returnHome(true);
      return;
    }
    if (kind === 'daily' || kind === 'replay') {
      await change();
      this.returnHome(!from);
      if (from) this.nav.go(from);
      return;
    }
    if (sameTable) {
      await change();
      this.endings.arrive(this.view!);
      this.enterLevel(this.view!, 0.01, 0.3);
      return;
    }
    await this.arrival.sweep(trip.level.country, async () => {
      await change();
      this.stage.show(playShot);
    });
    this.enterLevel(this.view!, 0.01, CLEAR_SKY);
  }

  private async goHome(): Promise<void> {
    if (this.screen === 'moving') return;
    const wasWon = this.screen === 'won';
    this.screen = 'moving';
    this.game.stop();
    this.hud.hide();
    // The end of the show brings in the words and stars, so they can only leave after it.
    if (wasWon) this.endings.skip();
    this.win.hide();
    // Android Back from a win may race the background preparation of the next stamp.
    // Consume that board here, so Next can never replay a stale level or pay twice.
    const prepared = this.coming;
    this.coming = null;
    const next = prepared?.trip ?? this.nextTrip();
    const old = this.view!;
    if (wasWon) await this.endings.leave(old, today());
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
    this.returnHome(wasWon);
  }

  private returnHome(slides: boolean): void {
    this.stage.show(homeShot, HOMEWARD, 'power3.inOut');
    this.stage.swoop(HOMEWARD, 16, 10);
    this.desk.tidy(true);
    this.logo.appear(this.stage);
    if (slides) this.endings.arrive(this.view!);
    this.showHome(HOMEWARD);
  }

  /** Opens any level: the daily puzzle, or one from the map or the passport. */
  private async open(trip: Trip): Promise<void> {
    if (this.screen !== 'home') return;
    if (trip.level === this.trip.level) {
      this.play();
      return;
    }
    this.screen = 'moving';
    this.sounds.play('button');
    this.pastime.end();
    this.nav.leave();
    this.home.leave(false);
    this.logo.leave(this.stage);
    this.endings.stop();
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
    await this.arrival.sweep(trip.level.country, change);
    this.enterLevel(this.view!, 0.01, CLEAR_SKY);
  }

  // ---------- Boards ----------

  private nextTrip(): Trip {
    const level = LEVELS[this.save.next - 1];
    return level ? { level, kind: 'tour' } : { level: freeLevel(), kind: 'free' };
  }

  /** The next level of the tour goes on like any other. An old one is a side trip. */
  private tripTo(level: Level, from: Place): Trip {
    return level.number === this.save.next ? { level, kind: 'tour' } : { level, kind: 'replay', from };
  }

  private prepareNext(): void {
    if (this.coming) return;
    const trip = this.nextTrip();
    this.coming = { trip, view: this.build(trip) };
  }

  private async build({ level }: Trip): Promise<BoardView> {
    const { width } = this.stage.size;
    const sharpness = (width * this.stage.textureScale) / (STAMP_WIDTH + 4);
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
    this.sounds.music.setVolume(volumeOf(this.save));
    setBuzz(this.save.buzz);
  }

  private connect(): void {
    // A new day may have begun while the phone was asleep.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.screen === 'home') this.refresh();
    });
    this.game.onWin = (x, y) => this.won(x, y);
    this.game.onLost = (share, price) => {
      this.sounds.play('lose');
      this.price = price;
      this.lost.show(share, this.save.hints >= price ? price : null, this.paysMiles() ? this.save.winStreak : 0);
      gsap.delayedCall(HEAVY_HIT, () => {
        this.sounds.play('slam', 0.85);
        buzz('heavy');
        this.stage.shake = 2.2;
        this.stage.kick(0.045, 5);
      });
    };
    this.lost.onKeep = () => {
      this.save.hints -= this.price;
      storeSave(this.save);
      this.sounds.play('gift');
      this.game.revive();
    };
    this.hud.onBoost = () => {
      if (this.game.playing && !this.menu.isOpen) this.game.boost();
    };
    this.hud.onPower = (power) => this.usePower(power);
    this.refill.onTake = (power) => void this.refillPower(power);
    this.refill.onLeave = () => {
      this.sounds.play('button');
      this.game.resume();
    };
    this.hud.onPause = () => {
      this.sounds.play('button');
      this.pause();
    };
    this.hud.onHint = () => {
      if (!this.game.playing || this.menu.isOpen) return;
      const hint = this.game.showHint();
      if (hint === 'empty') {
        this.hud.nudge('hint');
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
    this.home.onSettings = () => {
      this.sounds.play('button');
      this.menu.show(false);
    };
    this.nav.onGo = (place, side) => {
      this.sounds.play('button');
      this.sounds.play('whoosh', 1.4);
      if (place === 'ropes') this.save.newSkin = false;
      if (place === 'home') this.beAtHome();
      else {
        this.endings.stop();
        this.pastime.end();
        this.stage.show(homeShot, 0.4);
      }
      // The table turns along with the pages.
      this.stage.swoop(0.6, 0, side * -15);
      this.refresh();
      storeSave(this.save);
    };
    this.map.onPlay = (level) => void this.open(this.tripTo(level, 'map'));
    this.passport.onPlay = (level) => void this.open(this.tripTo(level, 'passport'));
    this.rewards.onChange = this.ropes.onChange = () => {
      this.refresh();
      storeSave(this.save);
      if (this.view) void this.wear(this.view);
      this.stage.invalidate();
    };
    this.menu.onChange = () => {
      this.applySettings();
      storeSave(this.save);
      this.sounds.play('button');
    };
    this.menu.onVolume = () => {
      this.sounds.music.setVolume(volumeOf(this.save));
      storeSave(this.save);
    };
    this.menu.onResume = () => {
      if (this.screen === 'playing') this.game.resume();
    };
    this.menu.onRestart = () => this.retry();
    this.menu.onHelp = () => void this.help();
    this.menu.onHome = () => void this.goHome();
    this.lost.onRetry = () => {
      this.endRun();
      this.sounds.play('button');
      this.retry();
    };
    this.lost.onHome = () => {
      this.endRun();
      void this.goHome();
    };
    this.win.onNext = () => void this.goOn();
    this.win.onHome = () => {
      this.sounds.play('button');
      void this.goHome();
    };
  }
}

const today = (): string => dayOf(new Date());
const wait = (ms: number): Promise<void> => new Promise((resolve) => {
  gsap.delayedCall(ms / 1000, resolve);
});
