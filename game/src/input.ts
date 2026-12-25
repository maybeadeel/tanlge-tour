import type { Stage } from './scene/stage';

export interface InputTarget {
  /** A finger is down, or slides, without having decided yet. */
  hold(x: number, y: number): void;
  tap(x: number, y: number): void;
  cancel(): void;
  /** True while dragging should turn the finished picture. */
  readonly looks: boolean;
  /** Dragged distance as a share of the screen width. */
  look(dx: number, dy: number): void;
  lookEnd(): void;
  readonly zooms: boolean;
}

interface Finger {
  x: number;
  y: number;
  /** Where it came down. */
  fromX: number;
  fromY: number;
}

const SLIP = 12;

/** Turns touches on the board into taps, drags and pinches. */
export class Input {
  private readonly stage: Stage;
  private readonly target: InputTarget;
  private readonly fingers = new Map<number, Finger>();
  private start = { x: 0, y: 0 };
  /** `thumbs`: two fingers are down and none has moved. They tap in turn, or a pinch is about to begin. */
  private mode: 'idle' | 'tap' | 'thumbs' | 'drag' | 'pinch' = 'idle';

  constructor(canvas: HTMLCanvasElement, stage: Stage, target: InputTarget) {
    this.stage = stage;
    this.target = target;
    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture(event.pointerId);
      this.down(event);
    });
    canvas.addEventListener('pointermove', (event) => this.move(event));
    canvas.addEventListener('pointerup', (event) => this.up(event, true));
    canvas.addEventListener('pointercancel', (event) => this.up(event, false));
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  private down({ pointerId, clientX: x, clientY: y }: PointerEvent): void {
    this.fingers.set(pointerId, { x, y, fromX: x, fromY: y });
    if (this.fingers.size === 1) this.press(x, y);
    else if (this.fingers.size === 2 && this.mode === 'tap' && this.target.zooms) this.mode = 'thumbs';
    else if (this.fingers.size === 2 && this.target.zooms) this.mode = 'pinch';
  }

  private press(x: number, y: number): void {
    this.mode = 'tap';
    this.start = { x, y };
    this.target.hold(x, y);
  }

  private move({ pointerId, clientX: x, clientY: y }: PointerEvent): void {
    const finger = this.fingers.get(pointerId);
    if (!finger) return;
    const before = { ...finger };
    if (this.mode === 'thumbs' && Math.hypot(x - finger.fromX, y - finger.fromY) > SLIP) {
      this.mode = 'pinch';
      this.target.cancel();
    }
    if (this.mode === 'pinch') {
      const other = [...this.fingers].find(([id]) => id !== pointerId)?.[1];
      if (!other) return;
      const spread = Math.hypot(x - other.x, y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y));
      this.stage.zoomBy(spread, (x + other.x) / 2, (y + other.y) / 2);
      this.dragBoard(before.x / 2, before.y / 2, x / 2, y / 2);
    } else if (this.mode === 'tap' && Math.hypot(x - this.start.x, y - this.start.y) > SLIP) {
      if (this.stage.isZoomed || this.target.looks) {
        this.mode = 'drag';
        this.target.cancel();
      } else {
        this.target.hold(x, y);
      }
    } else if (this.mode === 'drag') {
      if (this.target.looks) this.target.look((x - this.start.x) / this.stage.size.width, (y - this.start.y) / this.stage.size.width);
      else this.dragBoard(before.x, before.y, x, y);
    }
    finger.x = x;
    finger.y = y;
  }

  private up({ pointerId, clientX: x, clientY: y }: PointerEvent, ended: boolean): void {
    if (!this.fingers.delete(pointerId)) return;
    if (this.mode === 'tap' || this.mode === 'thumbs') {
      if (ended) this.target.tap(x, y);
      else this.target.cancel();
    }
    if (this.mode === 'drag' && this.target.looks) this.target.lookEnd();
    if (this.fingers.size === 0) {
      this.mode = 'idle';
    } else if (this.fingers.size === 1) {
      const [other] = this.fingers.values();
      if (this.mode === 'thumbs') this.press(other.x, other.y);
      else if (this.mode === 'pinch') this.mode = 'drag';
    }
  }

  private dragBoard(fromX: number, fromY: number, toX: number, toY: number): void {
    const from = this.stage.toBoard(fromX, fromY);
    const to = this.stage.toBoard(toX, toY);
    this.stage.pan(from.x - to.x, from.y - to.y);
  }
}
