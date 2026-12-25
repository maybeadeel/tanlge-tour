import gsap from 'gsap';
import { Group, Vector3 } from 'three';
import { arc, curve, join, line, move, ribbon, turn, type Path, type Point } from '../core/geometry';
import { PICTURE_HEIGHT, PICTURE_WIDTH, sheet, type RopeColor } from '../core/picture';
import { tangle } from '../core/tangle';
import { Cutouts } from './cutouts';
import { Ripples } from './ripples';
import { RopeBoard, type RopeState } from './ropeBoard';
import { girthOf, stackRopes } from './ropeStack';
import type { Stage } from './stage';
import { STAMP_HEIGHT, STAMP_MIDDLE_Y } from './stampArt';

/** Every letter is 26 high and starts at 0, 0 in its upper left corner. */
const LETTERS: Record<string, { width: number; strokes: Path[] }> = {
  T: { width: 21, strokes: [line(0, [0, 1], [21, 1]), line(0, [10.5, 1], [10.5, 26])] },
  A: { width: 22, strokes: [line(3, [0, 26], [11, 0], [22, 26]), line(0, [4.2, 17], [17.8, 17])] },
  N: { width: 19, strokes: [line(2, [0, 26], [0, 0], [19, 26], [19, 0])] },
  G: { width: 21, strokes: [join(arc(12, 13, 12, -40, -330, 13), line(0, [21.5, 13.5], [12.5, 13.5]))] },
  L: { width: 16, strokes: [line(4, [0, 0], [0, 26], [16, 26])] },
  E: { width: 17, strokes: [line(3, [17, 0], [0, 0], [0, 26], [17, 26]), line(0, [0, 13], [13, 13])] },
  O: { width: 24, strokes: [arc(12, 13, 12, -70, 275, 13)] },
  U: { width: 20, strokes: [join(line(0, [0, 0], [0, 14]), arc(10, 15.5, 10, 180, 0, 10.5), line(0, [20, 14], [20, 0]))] },
  R: {
    width: 19,
    strokes: [
      join(line(0, [0, 26], [0, 0.5]), curve([1, 0], [11, 0], [17.5, 4], [17.5, 10], [11, 14.5], [1, 15])),
      line(0, [9, 15], [19, 26]),
    ],
  },
};

const ROWS: readonly { text: string; scale: number; y: number; colors: readonly RopeColor[] }[] = [
  { text: 'TANGLE', scale: 1, y: 0, colors: ['red', 'orange', 'yellow', 'green', 'sky', 'purple'] },
  { text: 'TOUR', scale: 1.12, y: 37, colors: ['pink', 'sky', 'orange', 'green'] },
];
const GAP = 7.5;
const GIRTH = girthOf(2.1);
/** The stamp is the star of the home screen. The name stays small above it. */
const SIZE = 0.5;
/** Height of the sticker before it is made smaller. */
const HEIGHT = 84;
/** The place of the sticker on the table. */
export const LOGO_MIDDLE_Y = STAMP_MIDDLE_Y + STAMP_HEIGHT / 2 + 8 + (HEIGHT * SIZE) / 2;
export const LOGO_TOP = LOGO_MIDDLE_Y + (HEIGHT * SIZE) / 2;
export const LOGO_WIDTH = 168 * SIZE;
export const LOGO_HEIGHT = HEIGHT * SIZE;
/** A finger may land this far from the middle of a letter. */
const TOUCH = 10;
/** How high a letter jumps. The ends of a rope rise only this share of its lift, and must stay above the paper. */
const JUMP = 27;
const ROPE_ENDS = 0.75;

export interface Letter {
  /** Its part of the white sticker. It grows and turns around the middle of the letter. */
  readonly sticker: Group;
  readonly ropes: readonly RopeState[];
  readonly color: RopeColor;
  readonly word: string;
}

/** The name of the game, laid out of ropes on a white sticker. */
export class Logo {
  readonly group = new Group();
  readonly ropes: RopeBoard;
  private readonly ripples = new Ripples();
  /** In the order in which people read them. */
  readonly letters: readonly Letter[];
  /** The last jump of every letter. */
  private readonly jumps = new Map<Letter, gsap.core.Timeline>();

  constructor() {
    const letters: { word: string; strokes: Path[]; color: RopeColor }[] = [];
    for (const { text, scale, y, colors } of ROWS) {
      const width = [...text].reduce((sum, letter) => sum + LETTERS[letter].width * scale + GAP, -GAP);
      let x = -width / 2;
      [...text].forEach((letter, i) => {
        const { width: size, strokes } = LETTERS[letter];
        const middle = x + (size * scale) / 2;
        // Letters stand on a gentle arch and lean a little, as if laid by hand.
        const lean = (middle / 80) * 7 + (i % 2 === 0 ? -2.5 : 2.5);
        const drop = (middle / 80) ** 2 * 9;
        letters.push({
          word: text,
          color: colors[i],
          strokes: strokes.map((stroke) => {
            const scaled: Path = { ...stroke, points: stroke.points.map(([px, py]): Point => [px * scale, py * scale]) };
            return turn(move(scaled, x + 50, y + drop + 70 - 34), lean, middle + 50, y + drop + 50);
          }),
        });
        x += size * scale + GAP;
      });
    }
    const picture = {
      id: 'logo', name: '', place: '', sky: '', layers: [],
      lines: letters.flatMap(({ strokes, color }) => strokes.map((path) => ({ path, parts: 1, colors: [color] }))),
    };
    const result = tangle(picture, 4);
    this.ropes = new RopeBoard(stackRopes(result, GIRTH), GIRTH, 0, this.ripples);
    this.ropes.group.position.z = 1.2;
    let rope = 0;
    this.letters = letters.map(({ word, strokes, color }): Letter => {
      const paper = new Cutouts(strokes.flatMap((path) => sheet(1, '#fffdf7', ribbon(path, 15))), 1);
      paper.renderOrder = -4;
      const sticker = new Group();
      sticker.position.copy(middleOf(strokes));
      paper.group.position.copy(sticker.position).negate();
      sticker.add(paper.group);
      this.group.add(sticker);
      return { sticker, color, word, ropes: this.ropes.states.slice(rope, (rope += strokes.length)) };
    });
    this.group.add(this.ropes.group);
    this.group.position.set(0, LOGO_MIDDLE_Y, -1.6);
    this.group.scale.setScalar(SIZE);
    this.group.visible = false;
  }

  /** The middle of a letter on the table. */
  placeOf({ sticker }: Letter): Vector3 {
    return sticker.position.clone().multiplyScalar(SIZE).add(this.group.position);
  }

  /** The letter at a place on the table, or null when none is close. */
  letterAt(x: number, y: number): Letter | null {
    const away = (letter: Letter) => {
      const place = this.placeOf(letter);
      return Math.hypot(place.x - x, place.y - y);
    };
    const [nearest] = [...this.letters].sort((a, b) => away(a) - away(b));
    return this.group.visible && away(nearest) < TOUCH ? nearest : null;
  }

  /** A letter ducks, jumps up from the table and lands with a wobble. */
  hop(letter: Letter, stage: Stage, delay = 0): void {
    const { sticker, ropes } = letter;
    const pose = { height: sticker.position.z, wide: 1, tall: 1 };
    const side = this.letters.indexOf(letter) % 2 === 0 ? 1 : -1;
    this.jumps.get(letter)?.kill();
    this.jumps.set(letter, gsap.timeline({
      delay,
      onUpdate: () => {
        sticker.position.z = pose.height;
        sticker.scale.set(pose.wide, pose.tall, 1);
        for (const rope of ropes) rope.lift = pose.height / ROPE_ENDS;
        this.ropes.update();
        stage.invalidate();
      },
    })
      .to(pose, { wide: 1.1, tall: 0.86, duration: 0.08, ease: 'power2.out' }, 0)
      .to(pose, { wide: 0.94, tall: 1.12, duration: 0.1, ease: 'power2.out' }, 0.08)
      .to(pose, { height: JUMP, duration: 0.19, ease: 'power2.out' }, 0.08)
      .to(pose, { height: 0, duration: 0.17, ease: 'power2.in' }, 0.27)
      .to(pose, { wide: 1.12, tall: 0.88, duration: 0.06, ease: 'power2.out' }, 0.44)
      .to(pose, { wide: 1, tall: 1, duration: 0.45, ease: 'elastic.out(1.1, 0.4)' }, 0.5)
      .fromTo(ropes, { swing: side * 2.2 }, { swing: 0, duration: 0.6, ease: 'elastic.out(1.2, 0.3)', immediateRender: false }, 0.44));
  }

  /** One letter after the other jumps, and a wave runs along with them. */
  wave(stage: Stage): void {
    this.letters.forEach((letter, i) => this.hop(letter, stage, i * 0.065));
    this.ripples.add(this.letters[0].sticker.position.x - 20, 0, 2.2, 230, 1.1);
  }

  /** A wave runs through the ropes from this letter on. */
  ripple({ sticker }: Letter, power: number, reach: number): void {
    this.ripples.add(sticker.position.x, sticker.position.y, power, reach, 0.5);
  }

  /** Runs before every frame. Returns true while a wave is on its way. */
  update(seconds: number): boolean {
    return this.group.visible && this.ripples.update(seconds);
  }

  /** 1 is the size it has on the table. */
  set size(value: number) {
    this.group.scale.setScalar(SIZE * value);
  }

  /** The sticker lands and the ropes write the name. */
  appear(stage: Stage): void {
    const { states } = this.ropes;
    gsap.killTweensOf([this.group.scale, ...states]);
    this.group.visible = true;
    const update = () => {
      this.ropes.update();
      stage.invalidate();
    };
    this.group.scale.z = SIZE;
    gsap.fromTo(this.group.scale, { x: SIZE * 0.6, y: SIZE * 0.6 }, { x: SIZE, y: SIZE, duration: 0.5, ease: 'back.out(2)' });
    gsap.fromTo(states, { to: 0 }, { to: 1, duration: 0.5, delay: 0.15, stagger: 0.035, ease: 'power2.out', onUpdate: update });
  }

  leave(stage: Stage): void {
    gsap.killTweensOf([this.group.scale, ...this.ropes.states]);
    gsap.to(this.group.scale, {
      x: 0.01, y: 0.01, duration: 0.3, ease: 'back.in(1.6)', onUpdate: stage.invalidate,
      onComplete: () => (this.group.visible = false),
    });
  }
}

function middleOf(strokes: readonly Path[]): Vector3 {
  const points = strokes.flatMap((stroke) => stroke.points);
  const middle = (axis: 0 | 1) => (Math.min(...points.map((point) => point[axis])) + Math.max(...points.map((point) => point[axis]))) / 2;
  return new Vector3(middle(0) - PICTURE_WIDTH / 2, PICTURE_HEIGHT / 2 - middle(1), 0);
}
