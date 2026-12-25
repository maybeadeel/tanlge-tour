import { arc, box, circle, closed, curve, ellipse, join, line, move, ribbon, shape, turn, type Path, type Point } from '../core/geometry';
import { print, sheet, type PictureLayer } from '../core/picture';
import { COUNTRIES, type Country } from '../levels/countries';
import { blossom, leaf, star } from '../levels/pictures/parts';

/** The things are pressed flat, so even the highest leaf stays below the stamp. */
const FLATNESS = 0.45;

/**
 * Travel things that peek out from behind the stamp. They use the same coordinates as the
 * pictures: the stamp covers x -7 to 107 and y -7 to 153, everything else is table. Nothing lies
 * below the stamp, because the buttons need a calm place.
 */
export function tableProps(country: Country['id']): PictureLayer[] {
  const { ink, theme } = COUNTRIES[country];
  const souvenir = OWN[country] ?? theme;
  return [
    ...place(envelope(), 128, 12, 14),
    ...place(passport(), -30, 118, -13),
    ...place(boardingPass(ink), 134, 108, 82),
    ...SOUVENIRS[souvenir](),
  ].map((layer) => ({ ...layer, z: layer.z * FLATNESS }));
}

/** Turns a group of layers around a point and moves them. */
function place(layers: PictureLayer[], x: number, y: number, degrees: number): PictureLayer[] {
  return layers.map((layer) => ({ ...layer, path: move(turn(layer.path, degrees, 0, 0), x, y) }));
}

/** All props are drawn around 0, 0. */
function envelope(): PictureLayer[] {
  const [w, h] = [44, 29];
  const stripes: PictureLayer[] = [];
  const slant = 3;
  const add = (path: Path, i: number) => stripes.push(...print(0, i % 2 === 0 ? '#e4453a' : '#2d62d3', path));
  for (let i = 0; i < 11; i++) {
    const x = -w + i * 8.1;
    add(shape(0, [x + slant, -h], [x + slant + 4, -h], [x + 4, -h + 3.4], [x, -h + 3.4]), i);
    add(shape(0, [x + slant, h - 3.4], [x + slant + 4, h - 3.4], [x + 4, h], [x, h]), i + 1);
  }
  for (let i = 0; i < 6; i++) {
    const y = -h + 5 + i * 8.6;
    add(shape(0, [-w, y + slant], [-w + 3.4, y], [-w + 3.4, y + 4], [-w, y + slant + 4]), i);
    add(shape(0, [w - 3.4, y + slant], [w, y], [w, y + 4], [w - 3.4, y + slant + 4]), i + 1);
  }
  return [
    ...sheet(0, '#fff8ea', box(-w, -h, w * 2, h * 2, 1.5)),
    ...stripes,
    ...print(0.01, '#cfc7ba', box(-30, 6, 34, 1.4), box(-30, 11, 27, 1.4), box(-30, 16, 31, 1.4)),
    ...sheet(0.3, '#ffbe2e', box(21, -21, 15, 18, 0.5)),
    ...print(0.31, '#e4453a', circle(28.5, -12, 4.6)),
  ];
}

function compass(): PictureLayer[] {
  const ticks = Array.from({ length: 12 }, (_, i) => turn(box(-0.5, -14.6, 1, i % 3 === 0 ? 3.4 : 1.8), i * 30, 0, 0));
  return [
    ...sheet(0.6, '#b97a20', circle(0, 0, 20)),
    ...sheet(1, '#ffc542', circle(0, 0, 18.4)),
    ...sheet(0.9, '#ffc542', box(-3, -26, 6, 8, 2)),
    ...print(1.02, '#fff8ea', circle(0, 0, 15.6)),
    ...print(1.03, '#26315f', ...ticks),
    ...print(1.03, '#bfe6ea', star(0, 0, 11, 4, 0.3)),
    ...sheet(1.5, '#e4453a', turn(shape(0, [0, -12], [3, 0], [-3, 0]), 34, 0, 0)),
    ...sheet(1.5, '#26315f', turn(shape(0, [0, 12], [3, 0], [-3, 0]), 34, 0, 0)),
    ...sheet(1.8, '#ffc542', circle(0, 0, 2)),
  ];
}

function boardingPass(color: string): PictureLayer[] {
  const bars = [0, 1.6, 2.6, 5, 6.2, 8.2, 9, 11, 13.2, 14.2, 16, 17.4].map((y, i) => box(20.5, -10 + y, 8, i % 3 === 0 ? 1.1 : 0.6));
  return [
    ...sheet(0.2, '#fffaf0', box(-34, -15, 68, 30, 3)),
    ...print(0.21, color, box(-34, -15, 68, 7, 0)),
    ...print(0.22, '#d9d0c0', ...Array.from({ length: 8 }, (_, i) => box(15.4, -6.4 + i * 2.7, 0.8, 1.5))),
    ...print(0.22, '#26315f', ...bars, box(-28, -3, 11, 3.4, 0.6), box(-28, 5, 20, 1.6), box(-28, 9, 14, 1.6), box(-2, -3, 11, 3.4, 0.6)),
    ...print(0.22, color, shape(0.5, [-13, -1.4], [-6, -1.4], [-8, -3.6], [-4, -1.4], [-4, -0.8], [-8, 1], [-6, -0.8], [-13, -0.8])),
    ...print(0.23, '#ffffff', box(-28, -13, 26, 2.6, 0.8)),
  ];
}

function passport(): PictureLayer[] {
  return [
    ...sheet(0.2, '#fff8ea', box(-21, -29, 43, 59, 2.5)),
    ...sheet(0.6, '#8f2443', box(-22, -30, 42, 60, 3)),
    ...print(0.61, '#7a1c38', box(-22, -30, 4, 60, 1)),
    ...print(0.62, '#ffc542', ribbon(circle(1, -4, 10), 1.3), ribbon(ellipse(1, -4, 4.4, 10), 1), box(-9, -4.6, 20, 1.1), box(-9, 12, 20, 2.4, 0.6), box(-6, 17, 14, 1.6, 0.6), box(-8, -21, 18, 2.2, 0.6)),
  ];
}

function coffee(): PictureLayer[] {
  return [
    ...sheet(0.4, '#ffffff', circle(0, 0, 25)),
    ...print(0.41, '#dbe6f6', circle(0, 0, 18)),
    ...sheet(1.4, '#ffffff', ribbon(arc(15, -9, 6.5, -120, 70), 4)),
    ...sheet(1.6, '#ffffff', circle(0, 0, 14.5)),
    ...print(1.62, '#7a3f22', circle(0, 0, 12)),
    ...print(1.63, '#c98a55', ribbon(arc(0, 0, 9, 130, 330), 2)),
    ...print(1.64, '#ffe9cf', closed(curve([0, 6], [-6.5, -1], [-3.4, -5], [0, -2], [3.4, -5], [6.5, -1], [0, 6]))),
    ...sheet(0.9, '#c9d2e2', turn(ribbon(line(0, [-3, 21], [17, 21]), 1.8), -24, 0, 0), turn(ellipse(20, 21, 4.6, 3), -24, 0, 0)),
  ];
}

function palm(): PictureLayer[] {
  const root: Point = [0, 0];
  const leaves: [number, number, string][] = [
    [-150, 46, '#1f8c6b'], [-118, 54, '#2fa67f'], [-88, 50, '#1f8c6b'], [-60, 54, '#3cb98a'], [-32, 48, '#2fa67f'],
  ];
  return leaves.flatMap(([angle, size, color], i) => {
    const tip: Point = [Math.cos((angle * Math.PI) / 180) * size, Math.sin((angle * Math.PI) / 180) * size];
    return [
      ...sheet(1 + i * 0.5, color, leaf(root, tip, 7.5, i % 2 === 0 ? 5 : -5)),
      ...print(1.02 + i * 0.5, 'rgba(255,255,255,0.28)', leaf(root, [tip[0] * 0.94, tip[1] * 0.94], 0.8, i % 2 === 0 ? 5 : -5)),
    ];
  });
}

function coins(): PictureLayer[] {
  return [[0, 0, 9], [13, 6, 7.5], [5, 15, 6.5]].flatMap(([x, y, r], i) => [
    ...sheet(0.5 + i * 0.5, i === 1 ? '#e8d9b8' : '#ffd05a', circle(x, y, r)),
    ...print(0.52 + i * 0.5, i === 1 ? '#c8b68e' : '#d99a20', ribbon(circle(x, y, r * 0.72), 0.9), star(x, y, r * 0.42, 5, 0.45)),
  ]);
}

function branch(): PictureLayer[] {
  const twig = curve([-60, -14], [-30, -4], [0, -9], [26, 4]);
  const side = curve([-30, -4], [-18, 10], [-14, 22]);
  const flowers: [number, number, number][] = [[-34, -8, 10], [-12, 0, 11], [8, -10, 9.5], [27, 5, 9], [-15, 21, 9], [-50, -16, 8]];
  return [
    ...sheet(0.6, '#7a3f22', ribbon(twig, 3.6), ribbon(side, 2.6)),
    ...flowers.flatMap(([x, y, r], i) => [
      ...sheet(1 + i * 0.25, i % 2 === 0 ? '#ffc2d3' : '#ff9dbb', blossom(x, y, r, i * 31)),
      ...print(1.02 + i * 0.25, '#ffe27a', circle(x, y, r * 0.2)),
    ]),
  ];
}

function luggageTag(): PictureLayer[] {
  return [
    ...sheet(0.3, '#7a3527', ribbon(join(curve([-20, 0], [-34, -8], [-44, 4], [-34, 12], [-20, 1])), 1.8)),
    ...sheet(0.6, '#ff8b5a', shape(3, [-24, 0], [-14, -13], [30, -13], [30, 13], [-14, 13])),
    ...print(0.62, '#fff8ea', box(-8, -8, 32, 16, 1.5), circle(-16, 0, 2.4)),
    ...print(0.63, '#26315f', box(-4, -4, 17, 2), box(-4, 1, 24, 2)),
  ];
}

/** What lies in the upper left corner. Every kind of country has its own. */
const SOUVENIRS = {
  tag: () => place(luggageTag(), -12, -8, -24),
  coast: () => place(palm(), -8, 14, 36),
  desert: () => place(coins(), 0, -15, -8),
  garden: () => place(branch(), 22, -12, -14),
  city: () => place(coffee(), 4, -13, 0),
  alpine: () => place(compass(), 6, -10, -24),
};

const OWN: Partial<Record<Country['id'], keyof typeof SOUVENIRS>> = { welcome: 'tag', france: 'city', egypt: 'desert', japan: 'garden' };
