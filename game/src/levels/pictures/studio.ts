import {
  box, circle, curve, ellipse, line, move, ribbon, shape, turn, type Path, type Point,
} from '../../core/geometry';
import { print, ropes, sheet, type PictureLayer, type PictureLine, type RopeColor } from '../../core/picture';
import type { Country } from '../countries';
import { below, cloud, leaf, star, wave } from './parts';

export const cream = '#fff4d9', gold = '#ffb533', coral = '#f75150', blue = '#2c6cae', ink = '#23274f';
export const aqua = '#1ebbb2', white = '#fffdfa', plum = '#71345a', wood = '#8d482d', green = '#47b67a';
export const path = (...vertices: Point[]) => line(2, ...vertices);
export const facet = (...vertices: Point[]) => shape(0.8, ...vertices);
export const row = <T>(count: number, make: (i: number) => T) => Array.from({ length: count }, (_, i) => make(i));

const colours: RopeColor[][] = [
  ['red', 'yellow', 'teal', 'purple', 'blue', 'pink'],
  ['orange', 'green', 'blue', 'purple', 'red', 'sky'],
  ['pink', 'sky', 'orange', 'green', 'yellow', 'purple'],
  ['teal', 'red', 'sky', 'brown', 'yellow', 'purple'],
];

// Sky, distant hills, water, accent, secondary accent. Mix daylight, evening and midnight stamps.
const palettes = [
  ['#8ae2f4', '#5589c3', '#1facb7', '#fa6340', '#ffb521'],
  ['#ffcc98', '#cd6574', '#7d68ac', '#d13754', '#f99446'],
  ['#b3d9ff', '#5e72ba', '#2858a0', '#e34875', '#1cafa4'],
  ['#323663', '#56529d', '#3172aa', '#fc7e54', '#ffbb38'],
  ['#fbad9e', '#bd5792', '#794aa2', '#243fac', '#f48145'],
  ['#a1ecda', '#6d8eab', '#228f98', '#ff734a', '#ec4365'],
  ['#272154', '#3c5489', '#177c98', '#09b198', '#fa9161'],
  ['#b0ecfa', '#8b7ecb', '#279aba', '#9647aa', '#f3556f'],
];

/** Artwork and puzzle share a coordinate system, including the small changes of perspective per stamp. */
export class Studio {
  layers: PictureLayer[] = [];
  lines: PictureLine[] = [];
  sky: string;
  hill: string;
  sea: string;
  red: string;
  accent: string;
  base: string;
  night: boolean;
  variant: number;
  private offset = 0;

  constructor(country: Country, index: number, slot: number) {
    this.variant = index;
    const tint = (index * 3 + slot * 5) % palettes.length;
    [this.sky, this.hill, this.sea, this.red, this.accent] = palettes[tint];
    this.night = tint === 3 || tint === 6;
    this.base = country.table.base;
    this.offset = index + slot;
  }

  paper(z: number, fill: string, ...paths: Path[]) { this.layers.push(...sheet(z, fill, ...paths)); }
  paint(z: number, fill: string, ...paths: Path[]) { this.layers.push(...print(z, fill, ...paths)); }
  trace(parts: number, ...paths: Path[]) {
    for (const p of paths) this.lines.push(...ropes(parts, colours[this.offset++ % colours.length], p));
  }

  skyScene(shore = false, sun = true) {
    const x = this.variant % 2 ? 23 : 76;
    const y = 22 + this.variant % 8;
    if (sun) {
      this.paint(0.2, this.night ? '#4c4984' : cream, circle(x, y, 22));
      this.paper(0.7, this.night ? cream : gold, circle(x, y, 15));
    }
    if (this.night) {
      if (sun) this.paint(0.8, '#4c4984', circle(x + 4, y - 4, 12));
      this.paint(0.3, white, ...row(13, (i) => star((7 + i * 37) % 99, 3 + (i * 17) % 50, 1 + (i % 3))));
    } else {
      this.paper(1.3, white, cloud(16, 37), cloud(83, 44, 1.8), cloud(46, 18, 0.7));
      this.paint(1.4, ink, ...[0, 1].map((i) => ribbon(curve([38 + i * 9, 28 - i * 5], [41 + i * 9, 30 - i * 5], [44 + i * 9, 28 - i * 5]), 0.9)));
    }
    this.paper(1.6, this.hill, below(curve([-5, 98], [9, 87], [30, 92], [65, 80], [96, 88], [106, 80])));
    if (shore) this.water();
    else {
      this.paper(2, this.base, below(curve([-5, 106], [30, 95], [57, 100], [105, 93])));
      this.paper(2.6, this.night ? '#162c54' : green, below(curve([-5, 113], [38, 103], [65, 107], [106, 98])));
      this.paint(2.7, cream, ...row(15, (i) => ellipse((i * 29 + 5) % 101, 114 + i * 13 % 26, 1.5, 0.7, 25)));
    }
  }

  water(start = 100, z = 2.6) {
    this.paper(z, this.sea, below(wave(-6, 106, start, 1.8, 36)));
    this.paint(z + 0.1, '#99edf6', ...row(10, (i) => {
      const y = start + 5 + i * 7 % 29, x = (29 * i + this.variant) % 89;
      return ribbon(wave(x, x + 8 + i % 3 * 4, y, 0.8, 16), 1.2);
    }));
  }

  // Art paper behind the objects in the souvenir series.
  frame() {
    const v = this.variant;
    const centre = 44 + (v % 5) * 3;
    this.paint(0.3, this.hill, circle(centre, 69, 61));
    this.paper(0.7, this.sea, circle(centre, 69, 51));
    this.paint(0.8, this.night ? '#24255d' : cream, circle(centre, 69, 45));
    this.paint(1, this.accent, ...row(12, (i) => turn(box(centre - 0.7, 21, 1.4, 4, 0.5), 30 * i + v, centre, 69)));
    this.paper(1.3, gold, star(9, 16, 7), star(91, 118, 9), star(73, 128, 4));
    this.paper(1.5, white, star(85, 14, 5), star(23, 130, 4), star(15, 121, 7));
    this.paint(1.6, this.base, leaf([89, 35], [105, 12], 5), leaf([15, 117], [-5, 106], 5));
  }

  // Shift the entire motif as a unit so the ropes still follow the paper.
  finish() {
    const v = this.variant;
    const dx = ((v % 5) - 2) * 0.83, dy = (Math.floor(v / 5) - 2) * 0.96;
    const place = (p: Path) => move(p, dx, dy);
    return {
      layers: this.layers.map((layer) => ({ ...layer, path: place(layer.path) })),
      lines: this.lines.map((stroke) => ({ ...stroke, path: place(stroke.path) })),
    };
  }
}
