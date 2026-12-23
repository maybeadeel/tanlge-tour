import { CanvasTexture, LinearFilter, type Texture } from 'three';
import { STAMP_HEIGHT, STAMP_WIDTH } from './stampArt';

const SCALE = 1.25;
const GROW_SECONDS = 0.63;
/** Paint creeps slowly. Thirty steps a second look the same as sixty and cost half. */
const STEP = 1 / 32;

interface Drop {
  x: number;
  y: number;
  size: number;
  age: number;
}

/**
 * Remembers where wet paint has reached the paper. The stamp mixes this map with noise,
 * so the paint gets the ragged edge of real watercolour.
 */
export class PaintMask {
  readonly texture: Texture;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly brush: HTMLCanvasElement;
  private drops: Drop[] = [];
  private waiting = 0;

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(STAMP_WIDTH * SCALE);
    canvas.height = Math.round(STAMP_HEIGHT * SCALE);
    this.ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    this.texture = new CanvasTexture(canvas);
    this.texture.generateMipmaps = false;
    this.texture.minFilter = LinearFilter;
    this.brush = makeBrush();
    this.clear();
  }

  /** `x` and `y` are scene coordinates: 0, 0 is the middle of the picture. `size` is the final radius. */
  drop(x: number, y: number, size: number): void {
    this.drops.push({ x, y, size, age: 0 });
  }

  /** Lets the wet paint spread. Returns false when everything is dry. */
  update(seconds: number, xOffset: number, yOffset: number): boolean {
    if (this.drops.length === 0) return false;
    this.waiting += seconds;
    if (this.waiting < STEP) return true;
    this.ctx.globalCompositeOperation = 'lighten';
    for (const drop of this.drops) {
      drop.age = Math.min(1, drop.age + this.waiting / GROW_SECONDS);
      const radius = drop.size * (1 - (1 - drop.age) ** 3) * SCALE;
      const u = drop.x + xOffset, v = yOffset - drop.y;
      this.ctx.drawImage(this.brush, u * SCALE - radius, v * SCALE - radius, radius * 2, radius * 2);
    }
    this.waiting = 0;
    this.drops = this.drops.filter((drop) => drop.age < 1);
    this.texture.needsUpdate = true;
    return true;
  }

  clear(): void {
    this.drops = [];
    this.waiting = 0;
    this.ctx.globalCompositeOperation = 'source-over';
    this.ctx.fillStyle = '#000';
    this.ctx.fillRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}

/** A white spot that fades to black. Its edge lies where the stamp starts to show colour. */
function makeBrush(): HTMLCanvasElement {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const spot = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  spot.addColorStop(0, '#fff');
  spot.addColorStop(0.45, '#d8d8d8');
  spot.addColorStop(0.8, '#707070');
  spot.addColorStop(1, '#000');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}
