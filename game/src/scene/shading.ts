import { DataTexture, LinearFilter, RepeatWrapping, type Texture, UnsignedByteType, RGBAFormat } from 'three';
import { createRandom } from '../core/random';

export type Rgb = readonly [number, number, number];

/** Colours are used exactly as written. Nothing in the scene is lit by real lights. */
export function rgb(color: number | string): Rgb {
  const value = typeof color === 'string' ? parseInt(color.slice(1), 16) : color;
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

export const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

let candyTexture: Texture | null = null;
let grainTexture: Texture | null = null;

/**
 * A picture of light on a glossy ball, looked up by the direction a surface faces.
 * It costs one texture read per pixel, so ropes shine even on cheap phones.
 * Red is the light, green is the reflection of a soft lamp and blue is the bright rim.
 */
export function candyLight(): Texture {
  if (candyTexture) return candyTexture;
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const sun = normalize(-0.42, 0.62, 0.66);
  const smooth = (from: number, to: number, x: number) => {
    const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
    return t * t * (3 - 2 * t);
  };
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let x = ((i + 0.5) / size) * 2 - 1;
      let y = ((j + 0.5) / size) * 2 - 1;
      const away = Math.hypot(x, y);
      if (away > 0.995) {
        x *= 0.995 / away;
        y *= 0.995 / away;
      }
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      const facing = x * sun[0] + y * sun[1] + z * sun[2];
      const light = 0.16 + 0.84 * smooth(-0.55, 0.95, facing);
      // Mirror direction of the view, compared with a square lamp and a long window.
      const mirror = [2 * z * x, 2 * z * y, 2 * z * z - 1];
      const lampX = Math.abs(mirror[0] + 0.5);
      const lampY = Math.abs(mirror[1] - 0.68);
      const lamp = (1 - smooth(0.12, 0.36, lampX)) * (1 - smooth(0.08, 0.32, lampY)) * (mirror[2] > -0.2 ? 1 : 0);
      const glow = Math.max(0, facing) ** 10 * 0.22;
      const floor = smooth(0.45, 0.95, x * 0.45 - y * 0.75) * (1 - z) * 0.55;
      const at = (j * size + i) * 4;
      data[at] = Math.min(255, light * 255);
      data[at + 1] = Math.min(255, (lamp * 0.86 + glow) * 255);
      data[at + 2] = Math.min(255, floor * 255);
      data[at + 3] = 255;
    }
  }
  candyTexture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  candyTexture.minFilter = candyTexture.magFilter = LinearFilter;
  candyTexture.needsUpdate = true;
  return candyTexture;
}

/** Cloudy noise in red and fine paper grain in green. It repeats without a seam. */
export function paperGrain(): Texture {
  if (grainTexture) return grainTexture;
  const size = 256;
  const random = createRandom(7);
  const layer = (cells: number): number[] => {
    const grid = Array.from({ length: cells * cells }, () => random());
    const result = new Array<number>(size * size);
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        const u = (i / size) * cells;
        const v = (j / size) * cells;
        const [a, b] = [Math.floor(u), Math.floor(v)];
        const fu = (u - a) ** 2 * (3 - 2 * (u - a));
        const fv = (v - b) ** 2 * (3 - 2 * (v - b));
        const at = (x: number, y: number) => grid[(y % cells) * cells + (x % cells)];
        result[j * size + i] =
          (at(a, b) * (1 - fu) + at(a + 1, b) * fu) * (1 - fv) + (at(a, b + 1) * (1 - fu) + at(a + 1, b + 1) * fu) * fv;
      }
    }
    return result;
  };
  const [big, middle, small, fine] = [layer(6), layer(16), layer(40), layer(128)];
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = (big[i] * 0.5 + middle[i] * 0.32 + small[i] * 0.18) * 255;
    data[i * 4 + 1] = (fine[i] * 0.6 + small[i] * 0.4) * 255;
    data[i * 4 + 3] = 255;
  }
  grainTexture = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  grainTexture.wrapS = grainTexture.wrapT = RepeatWrapping;
  grainTexture.minFilter = grainTexture.magFilter = LinearFilter;
  grainTexture.needsUpdate = true;
  return grainTexture;
}

/** Shader function that turns a flat colour into glossy candy. */
export const CANDY_GLSL = /* glsl */ `
  uniform sampler2D candy;
  vec3 candyColor(vec3 base, vec3 normal, float shine) {
    vec3 light = texture2D(candy, normalize(normal).xy * 0.49 + 0.5).rgb;
    vec3 lit = base * mix(vec3(0.46, 0.36, 0.60), vec3(1.10, 1.07, 1.03), light.r);
    return lit + vec3(1.0, 0.98, 0.94) * light.g * shine + base * light.b * 0.5;
  }
`;

function normalize(x: number, y: number, z: number): Rgb {
  const size = Math.hypot(x, y, z);
  return [x / size, y / size, z / size];
}
