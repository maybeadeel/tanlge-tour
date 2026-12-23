import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';
import { box, distance } from '../core/geometry';
import { boardOf } from '../core/level';
import { PICTURE_HEIGHT, PICTURE_WIDTH } from '../core/picture';
import type { Board } from '../core/rules';
import { chooseSpecials, type Specials } from '../core/specials';
import { nearestTo, tangle, type Contact, type Tangle } from '../core/tangle';
import type { Level } from '../levels';
import { Cutouts, PICTURE_FRAME } from './cutouts';
import { LockAndKey } from './padlock';
import { RopeBoard, RopeState } from './ropeBoard';
import { stackRopes } from './ropeStack';
import { Stamp } from './stamp';
import { drawPostmark, postmarkInk } from './stampArt';

/** How far the sheets of a finished picture rise apart. */
const POPUP_SPREAD = 2.1;

export interface BoardOptions {
  /** Look of the ropes, see RopeBoard. */
  skin: number;
  /** Sharpness of the painted stamp. */
  pixelsPerUnit: number;
  /** Awaited between the heavy steps, so other animations keep moving. */
  rest: () => Promise<void>;
}

/** Everything of one level that lies on the table: the stamp, the ropes and the hidden pop-up picture. */
export class BoardView {
  readonly group = new Group();
  readonly level: Level;
  readonly rules: Board;
  readonly tangle: Tangle;
  readonly specials: Specials;
  /** One for every pair in `specials.locks`. */
  readonly locks: readonly LockAndKey[];
  readonly stamp: Stamp;
  readonly ropes: RopeBoard;
  readonly popup: Cutouts;
  private postmark: Mesh<PlaneGeometry, MeshBasicMaterial> | null = null;
  private changed = true;

  static async create(level: Level, { skin, pixelsPerUnit, rest }: BoardOptions): Promise<BoardView> {
    const result = tangle(level.picture, level.seed);
    const shapes = stackRopes(result, level.thickness);
    await rest();
    const stamp = new Stamp(pixelsPerUnit);
    stamp.paintBlank(level.picture, labelOf(level));
    await rest();
    stamp.paintColor(level.picture, labelOf(level));
    await rest();
    const { sky, layers } = level.picture;
    const ground = { path: box(0, 0, PICTURE_WIDTH, PICTURE_HEIGHT), fill: sky, z: 0.08, flat: true };
    const popup = new Cutouts([ground, ...layers], POPUP_SPREAD, PICTURE_FRAME);
    await rest();
    return new BoardView(level, result, stamp, new RopeBoard(shapes, level.thickness, skin), popup);
  }

  private constructor(level: Level, result: Tangle, stamp: Stamp, ropes: RopeBoard, popup: Cutouts) {
    this.level = level;
    this.tangle = result;
    this.specials = chooseSpecials(result, level, level.seed);
    this.rules = boardOf(result, this.specials);
    this.locks = this.specials.locks.map((_, i) => new LockAndKey(i));
    this.stamp = stamp;
    this.ropes = ropes;
    this.popup = popup;
    this.popup.storyId = level.picture.id;
    this.group.add(stamp.group, ropes.group, popup.group);
    for (const { lock, key } of this.locks) this.group.add(lock, key);
    this.reset();
  }

  /** Puts every rope back and takes all colour off the stamp. */
  reset(): void {
    for (const state of this.ropes.states) Object.assign(state, new RopeState());
    this.hideCoveredBalls();
    for (const id of this.specials.ice) this.ropes.states[id].ice = 1;
    this.locks.forEach((pair, i) => {
      const { lock, key, lockAt, keyAt } = this.specials.locks[i];
      pair.place(this.toScene(lockAt, this.heightAt(lock, lockAt)), this.toScene(keyAt, this.heightAt(key, keyAt)));
    });
    this.ropes.group.visible = true;
    this.popup.group.visible = false;
    this.popup.rise = 0;
    this.popup.story = this.popup.takeoff = 0;
    this.stamp.reset();
    this.changed = true;
  }

  /** A postmark in the lower corner of the stamp. It starts invisible. */
  addPostmark(day: string): Mesh {
    if (!this.postmark) {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 280;
      const ctx = canvas.getContext('2d')!;
      ctx.scale(8, 8);
      ctx.translate(18, 17.5);
      drawPostmark(ctx, this.level.country.name.toUpperCase(), day, postmarkInk(this.level.picture.sky));
      const material = new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, opacity: 0.88, depthTest: false });
      this.postmark = new Mesh(new PlaneGeometry(72, 42), material);
      this.postmark.position.set(17, -53, 2);
      this.postmark.rotation.z = 0.2;
      this.postmark.renderOrder = 10;
      this.group.add(this.postmark);
    }
    this.postmark.visible = false;
    return this.postmark;
  }

  /** Call after changing the state of a rope. */
  touch = (): void => {
    this.changed = true;
  };

  /** Runs before every frame. Returns true while something still moves by itself. */
  update(seconds: number): boolean {
    const moved = this.changed;
    if (this.changed) this.ropes.update();
    this.changed = false;
    return this.stamp.update(seconds) || moved;
  }

  /** Places where one rope lies on the other. */
  contactsBetween(upper: number, lower: number): Contact[] {
    return this.tangle.contacts.filter((contact) => contact.upper === upper && contact.lower === lower);
  }

  /** Contacts in which the given rope lies on top. */
  contactsBelow(upper: number): Contact[] {
    return this.tangle.contacts.filter((contact) => contact.upper === upper);
  }

  /**
   * Where two ropes end at the same place only the upper ball shows. A rope with both
   * balls in sight and nothing across it is free, so players can see what to tap.
   */
  coveredBall(contact: Contact): 'ballA' | 'ballB' | null {
    if (contact.kind !== 'joint') return null;
    const { points } = this.tangle.ropes[contact.lower];
    return distance(points[0], contact.at) < distance(points[points.length - 1], contact.at) ? 'ballA' : 'ballB';
  }

  /** Middle of the picture is 0, 0. */
  toScene([x, y]: readonly [number, number], z = 0): Vector3 {
    return new Vector3(x - PICTURE_WIDTH / 2, PICTURE_HEIGHT / 2 - y, z);
  }

  private heightAt(id: number, at: readonly [number, number]): number {
    const i = nearestTo(this.tangle.ropes[id].points, at).i;
    return this.ropes.shapes[id].points[i * 3 + 2];
  }

  markerAt(id: number, at: readonly [number, number]): Vector3 {
    return this.toScene(at, this.heightAt(id, at) + this.ropes.radius);
  }

  /** The place on a rope that is farthest from all other ropes. */
  quietSpot(id: number, remaining?: ReadonlySet<number>): Vector3 {
    const { points, count } = this.ropes.shapes[id];
    let best = 0;
    let bestRoom = -1;
    for (let i = 0; i < count; i++) {
      let room = Math.min(i, count - 1 - i) * 0.4;
      for (const other of this.ropes.shapes) {
        if (other.id === id || (remaining && !remaining.has(other.id))) continue;
        for (let j = 0; j < other.points.length && room > bestRoom; j += 6) {
          room = Math.min(room, Math.hypot(points[i * 3] - other.points[j], points[i * 3 + 1] - other.points[j + 1]));
        }
      }
      if (room > bestRoom) [bestRoom, best] = [room, i];
    }
    return this.ropes.pointAt(id, best / (count - 1), new Vector3());
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const pair of this.locks) pair.dispose();
    this.stamp.dispose();
    this.ropes.dispose();
    this.popup.dispose();
    this.postmark?.geometry.dispose();
    this.postmark?.material.map?.dispose();
    this.postmark?.material.dispose();
  }

  private hideCoveredBalls(): void {
    for (const contact of this.tangle.contacts) {
      const ball = this.coveredBall(contact);
      if (ball) this.ropes.states[contact.lower][ball] = 0;
    }
  }
}

export const labelOf = ({ country, number }: Level) =>
  ({ left: country.name.toUpperCase(), right: number > 0 ? String(number) : '', ink: country.ink });
