import type { Scene } from 'three';
import { COUNTRIES, type Country } from '../levels/countries';
import { Cutouts } from './cutouts';
import { LOGO_MIDDLE_Y } from './logo';
import { tableProps } from './props';
import { STAMP_MIDDLE_Y } from './stampArt';
import { Table, type PosterColors } from './table';

/** The phone app shows this colour while the game loads (see phone/App.tsx), so the opening begins with it. */
const LOADING: PosterColors = { base: '#0b6f70', print: '#0b6f70', deep: '#0b6f70' };
const DAYLIGHT = 4;
/** The travel things hang on a spring: how strong it pulls, and how soon it comes to rest. */
const PULL = 92;
const REST = 11;
/** The longest step for the sums of the spring, in seconds. */
const STEP = 1 / 120;
/** They come in on a curve, in radians. */
const CURVE = 0.42;

/** The table and the travel things on it. Both change with the country. */
export class Desk {
  private readonly scene: Scene;
  private readonly table = new Table();
  private props: Cutouts | null = null;
  private country: Country['id'] | null = null;
  private elapsed = 0;
  /** 1 while only the stamp lies on the table, 0 while the travel things lie around it. */
  private empty = 1;
  private wish = 1;
  /** How fast `empty` changes in a second. */
  private pace = 0;

  constructor(scene: Scene) {
    this.scene = scene;
    scene.add(this.table.mesh);
  }

  arrive(): void {
    this.elapsed = 0;
    this.table.glow = 0;
  }

  /** Home is quiet. As soon as the player starts, the travel things swing in from the sides. */
  tidy(isHome: boolean): void {
    this.wish = isHome ? 1 : 0;
    this.arrange();
  }

  /**
   * The table during the opening. `light` switches on the sun behind the name,
   * `home` moves it behind the stamp and dyes the table in the colours of the country.
   */
  open(light: number, home: number): void {
    // One light at a time: the daylight of the table has already passed.
    this.elapsed = DAYLIGHT;
    this.table.glow = 1;
    if (home > 0) this.table.dye(COUNTRIES.welcome.table, COUNTRIES[this.country!].table, home);
    else this.table.dye(LOADING, COUNTRIES.welcome.table, light);
    this.table.light = light;
    this.table.source = LOGO_MIDDLE_Y + (STAMP_MIDDLE_Y - LOGO_MIDDLE_Y) * home;
  }

  /** Returns true while something on the table moves. */
  update(seconds: number): boolean {
    const isTidying = this.swing(seconds);
    if (this.elapsed >= DAYLIGHT) return isTidying;
    this.elapsed = Math.min(DAYLIGHT, this.elapsed + seconds);
    this.table.glow = this.elapsed / DAYLIGHT;
    return true;
  }

  show(country: Country): void {
    if (this.country === country.id) return;
    this.country = country.id;
    this.table.show(country.table);
    this.arrive();
    this.props?.dispose();
    this.props = new Cutouts(tableProps(country.id), 1);
    this.props.renderOrder = -5;
    this.scene.add(this.props.group);
    this.arrange();
  }

  /** Returns true while the travel things are on their way. They go a little too far and spring back. */
  private swing(seconds: number): boolean {
    if (this.empty === this.wish && this.pace === 0) return false;
    for (let left = seconds; left > 0; left -= STEP) {
      const step = Math.min(left, STEP);
      this.pace += ((this.wish - this.empty) * PULL - this.pace * REST) * step;
      this.empty += this.pace * step;
    }
    // Whatever has left the screen is gone.
    const isGone = this.wish === 1 && this.empty >= 1;
    if (isGone || (Math.abs(this.wish - this.empty) < 0.001 && Math.abs(this.pace) < 0.02)) {
      this.empty = this.wish;
      this.pace = 0;
    }
    this.arrange();
    return true;
  }

  private arrange(): void {
    const { empty } = this;
    const calm = Math.min(1, Math.max(0, empty));
    this.table.calm = calm * calm * (3 - 2 * calm);
    if (!this.props) return;
    const { group } = this.props;
    // Around the middle of the stamp.
    const size = 1 + empty * 0.8;
    const turn = empty * CURVE;
    group.visible = empty < 1;
    group.scale.set(size, size, 1);
    group.rotation.z = turn;
    group.position.set(Math.sin(turn) * STAMP_MIDDLE_Y * size, STAMP_MIDDLE_Y * (1 - Math.cos(turn) * size), -1.7);
  }
}
