import gsap from 'gsap';
import { Group } from 'three';
import { reducedMotion } from '../animations/motion';
import { arc, curve, join, line, move, ribbon, turn, type Path, type Point } from '../core/geometry';
import { sheet, type RopeColor } from '../core/picture';
import { tangle } from '../core/tangle';
import { Cutouts } from './cutouts';
import { RopeBoard } from './ropeBoard';
import { stackRopes } from './ropeStack';
import type { Stage } from './stage';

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
const THICKNESS = 2.1;
/** Middle of the logo on the table, above the stamp. */
const HOME_Y = 127;

/** The name of the game, laid out of ropes on a white sticker. */
export class Logo {
  readonly group = new Group();
  readonly ropes: RopeBoard;
  readonly backing: Cutouts;

  constructor() {
    const letters: { path: Path; color: RopeColor }[] = [];
    for (const { text, scale, y, colors } of ROWS) {
      const width = [...text].reduce((sum, letter) => sum + LETTERS[letter].width * scale + GAP, -GAP);
      let x = -width / 2;
      [...text].forEach((letter, i) => {
        const { width: size, strokes } = LETTERS[letter];
        const middle = x + (size * scale) / 2;
        // Letters stand on a gentle arch and lean a little, as if laid by hand.
        const lean = (middle / 80) * 7 + (i % 2 === 0 ? -2.5 : 2.5);
        const drop = (middle / 80) ** 2 * 9;
        for (const stroke of strokes) {
          const scaled: Path = { ...stroke, points: stroke.points.map(([px, py]): Point => [px * scale, py * scale]) };
          letters.push({ path: turn(move(scaled, x + 50, y + drop + 70 - 34), lean, middle + 50, y + drop + 50), color: colors[i] });
        }
        x += size * scale + GAP;
      });
    }
    const picture = {
      id: 'logo', name: '', place: '', sky: '', layers: [],
      lines: letters.map(({ path, color }) => ({ path, parts: 1, colors: [color] })),
    };
    const result = tangle(picture, 4);
    this.backing = new Cutouts(letters.flatMap(({ path }) => sheet(1, '#fffdf7', ribbon(path, 15))), 1);
    this.backing.renderOrder = -4;
    this.ropes = new RopeBoard(stackRopes(result, THICKNESS), THICKNESS);
    this.ropes.group.position.z = 1.2;
    this.group.add(this.backing.group, this.ropes.group);
    this.group.position.set(0, HOME_Y, -1.6);
    this.group.visible = false;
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
    if (reducedMotion()) {
      this.group.scale.setScalar(1);
      for (const state of states) state.to = 1;
      update();
      return;
    }
    gsap.fromTo(this.group.scale, { x: 0.6, y: 0.6 }, { x: 1, y: 1, duration: 0.5, ease: 'back.out(2)' });
    gsap.fromTo(states, { to: 0 }, { to: 1, duration: 0.5, delay: 0.15, stagger: 0.035, ease: 'power2.out', onUpdate: update });
  }

  leave(stage: Stage): void {
    gsap.killTweensOf([this.group.scale, ...this.ropes.states]);
    gsap.to(this.group.scale, {
      x: 0.01, y: 0.01, duration: reducedMotion() ? 0 : 0.3, ease: 'back.in(1.6)', onUpdate: stage.invalidate,
      onComplete: () => (this.group.visible = false),
    });
  }
}
