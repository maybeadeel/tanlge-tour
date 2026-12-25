import type { Topic } from '../levels/news';
import { closeCard, openCard } from './cards';
import { Demo } from './demo';
import { byId, onTap } from './dom';
import './lesson.css';

interface Explanation {
  title: string;
  text: string;
  /** Tells the story step by step. */
  show(demo: Demo): void;
}

/** Two ropes on each other: the upper one runs down, the lower one across. */
const ACROSS = 'M34 104C90 92 160 116 226 102';
const DOWN = 'M96 34C112 66 88 104 100 138';
const DOWN_RIGHT = 'M176 30C160 64 184 98 170 138';

const LESSONS: Record<Topic, Explanation> = {
  bomb: {
    title: 'Bomb',
    text: 'Tap it, and it falls where the ropes are thickest. Boom! A big pile of them is gone, even covered ones.',
    show(demo) {
      demo.rope('M26 38C52 24 72 46 98 32', 'teal');
      demo.rope('M172 144C194 132 212 152 236 138', 'orange');
      const pile = [demo.rope('M62 98C104 76 156 116 200 88', 'sky'), demo.rope('M108 46C124 74 102 104 118 140', 'red'), demo.rope('M162 38C142 70 168 100 146 134', 'purple')];
      const bomb = demo.helper('bomb', 134, -36);
      demo.move(bomb, 136, 82, 0.5).swell(bomb, 0.7).boom(bomb, pile, 132, 90);
    },
  },
  bolt: {
    title: 'Zap',
    text: 'A storm cloud looks for the most common colour. Then lightning strikes every rope that has it.',
    show(demo) {
      const reds = [demo.rope('M30 74C54 60 76 88 104 70', 'red'), demo.rope('M70 136C104 116 146 148 182 126', 'red'), demo.rope('M162 80C186 64 206 94 234 76', 'red')];
      demo.rope('M42 112C54 100 62 122 76 104', 'teal');
      demo.rope('M206 112C218 122 210 136 226 146', 'yellow');
      const cloud = demo.helper('storm', 130, -40, 118, 52);
      demo.move(cloud, 130, 30, 0.55).wait(0.25);
      reds.forEach((rope, i) => demo.strike(rope, 100 + i * 28, 48));
      demo.wait(0.5).move(cloud, 130, -40, 0.4);
    },
  },
  magnet: {
    title: 'Magnet',
    text: 'It hangs above the board and pulls the uppermost ropes off, one after the other.',
    show(demo) {
      demo.rope('M34 132C90 116 160 146 226 128', 'sky');
      const top = [demo.rope('M48 78C54 102 40 122 56 148', 'orange'), demo.rope('M204 74C194 98 212 122 198 148', 'green'), demo.rope('M128 92C118 112 140 130 126 152', 'pink')];
      const magnet = demo.helper('magnet', 130, -44, 68);
      demo.move(magnet, 130, 38, 0.5).wait(0.15);
      top.forEach((rope, i) => demo.attract(rope, [113, 147, 118][i], [72, 72, 80][i]));
      demo.wait(0.8);
    },
  },
  look: {
    title: 'Hold to look',
    text: 'Not sure about a rope? Hold it down. Red rings show what lies on it. Looking never costs a heart.',
    show(demo) {
      const low = demo.rope(ACROSS, 'sky');
      const left = demo.rope(DOWN, 'red');
      const right = demo.rope(DOWN_RIGHT, 'yellow');
      demo.press(38, 104, 1.5);
      const rings = [demo.ring(98, 100), demo.ring(174, 106)];
      rings.forEach((ring) => demo.show(ring, 1.6).wait(0.12));
      demo.show(demo.label('Not yet', 58, 64, '#e2384c'), 1.5).wait(1.5);
      demo.press(176, 38, 0.8).set([low, left], { pale: 1 }).set([right], { lift: 6 });
      demo.show(demo.label('Free!', 222, 40, '#1f9e55'), 0.8).wait(0.85);
      demo.set([low, left], { pale: 0 }).pull(right, 0.1);
    },
  },
  zoom: {
    title: 'Look closer',
    text: 'So many ropes? Pull two fingers apart to look closer. Then drag to move around.',
    show(demo) {
      demo.rope('M52 60C100 40 160 80 208 56', 'orange');
      demo.rope('M56 118C100 100 160 136 206 112', 'teal');
      demo.rope('M92 32C108 66 80 104 96 138', 'purple');
      demo.rope('M168 28C150 62 178 102 162 136', 'red');
      demo.rope('M44 90C90 74 170 108 216 86', 'yellow');
      demo.pinch();
    },
  },
  lock: {
    title: 'Lock and key',
    text: 'Pull the rope with the key first. It opens the lock of the same colour.',
    show(demo) {
      const locked = demo.rope('M34 116C90 104 160 128 226 114', 'red');
      const free = demo.rope('M44 50C90 26 160 66 216 42', 'blue');
      const lock = demo.metal('lock', 130, 112);
      const key = demo.metal('key', 134, 48);
      demo.press(70, 42).pull(free, 0.15).move(key, 130, 104, 0.45).hide(key).hide(lock).wait(0.3);
      demo.press(66, 112).pull(locked, 0.18);
    },
  },
  ice: {
    title: 'Ice',
    text: 'The first tap breaks the ice. The second tap pulls the rope.',
    show(demo) {
      const frozen = demo.rope('M40 104C80 40 180 40 220 104', 'purple', 1);
      demo.press(130, 58).crack(frozen).wait(0.45);
      demo.press(130, 58).pull(frozen);
    },
  },
  shield: {
    title: 'Shield',
    text: 'Pull this rope to get the shield. It takes the next mistake for you.',
    show(demo) {
      const free = demo.rope('M34 54C70 34 110 72 150 50', 'teal');
      const low = demo.rope('M40 122C90 108 160 134 226 118', 'orange');
      demo.rope('M186 62C172 90 194 120 182 146', 'blue');
      demo.hearts();
      const shield = demo.pin('shield', 92, 53);
      demo.press(56, 46).pull(free, 0.18).move(shield, 176, 22, 0.5);
      demo.press(80, 114).shake(low);
      demo.show(demo.label('Heart saved!', 92, 80, '#1f9e55'), 1.1).hide(shield).wait(1);
    },
  },
  route: {
    title: 'Numbered stops',
    text: 'Pull the ropes with a number in order: 1, then 2, then 3.',
    show(demo) {
      const third = demo.rope('M36 128C90 112 160 142 224 124', 'pink');
      const first = demo.rope('M40 40C70 24 100 58 134 38', 'green');
      const second = demo.rope('M150 84C176 66 200 102 230 78', 'orange');
      const pins = [demo.pin(1, 88, 41), demo.pin(2, 190, 84), demo.pin(3, 130, 128)];
      demo.press(56, 34).pull(first, 0.16, pins[0]).press(212, 88).pull(second, 0.78, pins[1]).press(76, 122).pull(third, 0.2, pins[2]);
    },
  },
  twins: {
    title: 'Linked ropes',
    text: 'Two ropes with a link leave together, as soon as nothing lies on them.',
    show(demo) {
      const one = demo.rope('M36 50C80 28 130 72 172 46', 'purple');
      const two = demo.rope('M92 122C136 102 180 142 226 116', 'sky');
      const pins = [demo.pin('twins', 104, 51), demo.pin('twins', 160, 122)];
      demo.press(56, 42).pull(one, 0.14, pins[0]).wait(-0.5).pull(two, 0.5, pins[1]);
    },
  },
  compass: {
    title: 'Compass',
    text: 'Pull this rope and the compass shows you the next 3 moves.',
    show(demo) {
      const first = demo.rope('M34 38C70 20 110 56 146 34', 'teal');
      const pin = demo.pin('compass', 90, 38);
      const others = [demo.rope('M168 34C196 50 190 84 228 92', 'orange'), demo.rope('M36 88C70 74 96 104 130 84', 'red'), demo.rope('M70 138C110 122 160 152 214 134', 'blue')];
      const spots: [number, number, number][] = [[190, 60, 0.42], [60, 84, 0.2], [186, 140, 0.78]];
      demo.press(54, 32).pull(first, 0.15).move(pin, 226, 26, 0.45);
      others.forEach((rope, i) => {
        const [x, y, meet] = spots[i];
        demo.set([rope], { gold: 1 }).wait(0.1).press(x, y).pull(rope, meet);
      });
      demo.hide(pin);
    },
  },
  express: {
    title: 'Express parcel',
    text: 'Pull the rope with the parcel within 4 moves and earn 10 extra miles.',
    show(demo) {
      const parcel = demo.rope('M34 92C90 78 160 106 226 90', 'orange');
      const left = demo.rope('M84 34C98 64 76 100 88 138', 'blue');
      const right = demo.rope('M184 34C170 64 192 100 178 138', 'green');
      const pin = demo.pin('express', 134, 92);
      demo.press(86, 44).pull(left, 0.12).press(182, 44).pull(right, 0.12).press(58, 88).pull(parcel, 0.14, pin);
      demo.show(demo.label('+10 miles', 130, 80, '#ee7a14')).wait(0.9);
    },
  },
  gate: {
    title: 'Gate',
    text: 'Pull both ropes with a flag. Then the gate opens for the third one.',
    show(demo) {
      const last = demo.rope('M36 126C90 110 160 140 224 122', 'red');
      const flags = [demo.rope('M34 42C64 26 86 60 118 40', 'green'), demo.rope('M146 66C176 48 198 84 228 62', 'sky')];
      const gate = demo.pin('gate', 130, 126);
      const pins = [demo.pin('flag', 78, 43), demo.pin('flag', 188, 66)];
      demo.press(48, 38).pull(flags[0], 0.15, pins[0]).press(210, 70).pull(flags[1], 0.78, pins[1]);
      demo.hide(gate).wait(0.25).press(78, 120).pull(last, 0.2);
    },
  },
  sun: {
    title: 'Sun',
    text: 'Pull the rope with the sun and all the ice melts at once.',
    show(demo) {
      const sun = demo.rope('M44 40C90 20 150 62 206 36', 'yellow');
      const frozen = [demo.rope('M34 96C60 80 90 112 118 92', 'purple', 1), demo.rope('M142 128C170 110 196 144 226 122', 'red', 1)];
      const pin = demo.pin('sun', 126, 41);
      demo.press(70, 34).pull(sun, 0.16, pin).crack(frozen[0]).crack(frozen[1]).wait(0.5);
      demo.press(76, 96).pull(frozen[0]).press(184, 126).pull(frozen[1]);
    },
  },
  pass: {
    title: 'Free pass',
    text: 'This rope gives you a pass. With it you may pull one rope out from under the others.',
    show(demo) {
      const low = demo.rope('M34 112C90 98 160 126 226 110', 'pink');
      const free = demo.rope('M34 44C60 28 90 58 122 40', 'purple');
      demo.rope('M176 44C160 74 184 108 170 146', 'green');
      const pin = demo.pin('pass', 78, 43);
      demo.press(48, 40).pull(free, 0.14).move(pin, 226, 28, 0.45);
      demo.press(72, 106).hide(pin).pull(low, 0.2);
    },
  },
};

/** Explains something new with a scene that plays by itself. */
export class Lesson {
  private demo: Demo | null = null;
  private done: ((goesOn: boolean) => void) | null = null;

  constructor() {
    onTap('lesson-done', () => this.close(true));
    onTap('lesson-close', () => this.close());
  }

  get isOpen(): boolean {
    return this.done !== null;
  }

  /**
   * Resolves when the player has seen enough, with false when nothing more shall follow.
   * `page` is for players who asked for help: which card of how many this is.
   */
  open(topic: Topic, page?: readonly [number: number, count: number]): Promise<boolean> {
    const { title, text, show } = LESSONS[topic];
    const isLast = !page || page[0] === page[1];
    byId('lesson-badge').textContent = !page ? 'New!' : page[1] === 1 ? 'How to play' : `How to play ${page.join('/')}`;
    byId('lesson-done').textContent = isLast ? 'Got it' : 'Next';
    byId('lesson-close').hidden = isLast;
    byId('lesson-title').textContent = title;
    byId('lesson-text').textContent = text;
    openCard('lesson');
    byId('lesson-done').focus({ preventScroll: true });
    this.demo = new Demo(byId<SVGSVGElement>('lesson-scene'));
    show(this.demo);
    this.demo.play();
    return new Promise((resolve) => (this.done = resolve));
  }

  close(goesOn = false): void {
    if (!this.done) return;
    closeCard('lesson');
    this.demo?.stop();
    this.demo = null;
    const { done } = this;
    this.done = null;
    done(goesOn);
  }
}
