import { DataTexture, LinearFilter, RedFormat, type Texture } from 'three';
import { STAMP_HEIGHT, STAMP_WIDTH } from './stampArt';

/** Places of the map for one picture unit. */
const SCALE = 1.25;
const WIDTH = Math.round(STAMP_WIDTH * SCALE);
const HEIGHT = Math.round(STAMP_HEIGHT * SCALE);
const GROW_SECONDS = 0.63;
/** Paint creeps slowly. Thirty steps a second look the same as sixty and cost half. */
const STEP = 1 / 32;

/** How wet a drop is, from its middle to its edge. The stamp starts to show colour a little inside of the edge. */
const WETNESS: readonly (readonly [away: number, wet: number])[] = [[0, 255], [0.45, 216], [0.8, 112], [1, 0]];
const SHADES = 256;
/** The same for the squares of the distances, so nobody has to find roots for every place of the map. */
const BRUSH = Uint8Array.from({ length: SHADES + 1 }, (_, i) => {
  const away = Math.sqrt(i / SHADES);
  const next = Math.max(1, WETNESS.findIndex(([end]) => end >= away));
  const [[from, inner], [to, outer]] = [WETNESS[next - 1], WETNESS[next]];
  return Math.round(inner + ((outer - inner) * (away - from)) / (to - from));
});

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
  /** 0 is dry paper and 255 is as wet as can be. The first row lies at the bottom. */
  private readonly wet = new Uint8Array(WIDTH * HEIGHT);
  private drops: Drop[] = [];
  private waiting = 0;

  constructor() {
    this.texture = new DataTexture(this.wet, WIDTH, HEIGHT, RedFormat);
    this.texture.minFilter = this.texture.magFilter = LinearFilter;
    this.clear();
  }

  /** `x` and `y` are scene coordinates: 0, 0 is the middle of the picture. `size` is the final radius. */
  drop(x: number, y: number, size: number): void {
    this.drops.push({ x, y, size, age: 0 });
  }

  /** Lets the wet paint spread. The offsets lead from the lower left corner to the middle of the picture. Returns false when everything is dry. */
  update(seconds: number, xOffset: number, yOffset: number): boolean {
    if (this.drops.length === 0) return false;
    this.waiting += seconds;
    if (this.waiting < STEP) return true;
    for (const drop of this.drops) {
      drop.age = Math.min(1, drop.age + this.waiting / GROW_SECONDS);
      this.stain((drop.x + xOffset) * SCALE, (drop.y + yOffset) * SCALE, drop.size * (1 - (1 - drop.age) ** 3) * SCALE);
    }
    this.waiting = 0;
    this.drops = this.drops.filter((drop) => drop.age < 1);
    this.texture.needsUpdate = true;
    return true;
  }

  /** One round spot. Paper that is wetter already stays as it is. */
  private stain(x: number, y: number, radius: number): void {
    const { wet } = this;
    const share = SHADES / (radius * radius);
    const top = Math.min(HEIGHT, Math.ceil(y + radius));
    for (let row = Math.max(0, Math.floor(y - radius)); row < top; row++) {
      const up = row + 0.5 - y;
      const half = Math.sqrt(Math.max(0, radius * radius - up * up));
      const end = Math.min(WIDTH, Math.ceil(x + half));
      for (let column = Math.max(0, Math.floor(x - half)); column < end; column++) {
        const across = column + 0.5 - x;
        const shade = BRUSH[Math.min(SHADES, ((across * across + up * up) * share) | 0)];
        const place = row * WIDTH + column;
        if (shade > wet[place]) wet[place] = shade;
      }
    }
  }

  clear(): void {
    this.drops = [];
    this.waiting = 0;
    this.wet.fill(0);
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
