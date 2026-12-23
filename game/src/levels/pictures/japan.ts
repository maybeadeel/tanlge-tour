import {
  arc, box, circle, closed, curve, flip, join, line, loop, part, reversed, ribbon, shape, type Path, type Point,
} from '../../core/geometry';
import { print, ropes, sheet, type Picture } from '../../core/picture';
import { below, blossom, leaf, taper } from './parts';

const roll = (x: number, y: number, r: number) => [
  ...sheet(6, '#21352f', circle(x, y, r)),
  ...sheet(6.5, '#fffdf4', circle(x, y, r * 0.8)),
  ...sheet(7, '#ff6b52', circle(x - r * 0.16, y - r * 0.12, r * 0.3)),
  ...sheet(7, '#74c25a', circle(x + r * 0.24, y + r * 0.1, r * 0.22)),
  ...sheet(7, '#ffd24a', circle(x - r * 0.1, y + r * 0.32, r * 0.16)),
];
const fish = loop([8, 88], [14, 76], [30, 71], [46, 74], [57, 85], [55, 91], [42, 86], [28, 86], [14, 93]);
export const sushi: Picture = {
  id: 'sushi',
  name: 'Sushi',
  place: 'Lunch in Tokyo',
  sky: '#ffd9cf',
  layers: [
    ...sheet(0, '#ffc7ba', circle(50, 44, 40)),
    ...sheet(0.6, '#f0493f', circle(50, 44, 26)),
    ...sheet(1, '#ffe9df', below(line(0, [-4, 96], [104, 96]))),
    ...sheet(3, '#a8652f', box(16, 114, 12, 14, 1), box(72, 114, 12, 14, 1)),
    ...sheet(4, '#dfa560', box(4, 104, 92, 12, 2)),
    ...print(4.1, '#c98a45', box(4, 108, 92, 1.2), box(4, 112, 92, 1)),
    ...sheet(5, '#fffdf4', loop([12, 92], [20, 86], [32, 85], [46, 86], [53, 92], [52, 101], [44, 105], [20, 105], [12, 101])),
    ...sheet(6, '#ff7f4f', fish),
    ...print(6.1, '#ffc9ad', ...[18, 29, 40, 50].map((x) => ribbon(curve([x + 3, 72], [x, 79], [x + 1, 87]), 1.8))),
    ...sheet(7, '#21352f', shape(1, [27, 70], [37, 70], [37, 106], [27, 106])),
    ...roll(75, 91, 14.5),
    ...sheet(8, '#c4302b', shape(0.5, [104, 2], [104, 9], [60, 37], [58, 35]), shape(0.5, [104, 22], [104, 29], [58, 49], [57, 46.5])),
    ...sheet(8.4, '#ffbe2e', shape(0, [92, 9.5], [96, 7], [96, 14], [92, 16.5]), shape(0, [92, 28], [96, 26], [96, 32.5], [92, 34.5])),
    ...roll(46, 42, 17).map((layer) => ({ ...layer, z: layer.z + 1.5 })),
    ...sheet(5.5, '#7ccf6e', loop([90, 104], [89, 98], [93, 95], [97, 98], [97, 104])),
  ],
  lines: [
    ...ropes(3, ['teal', 'green', 'blue'], circle(46, 42, 17.5)),
    ...ropes(2, ['red', 'orange', 'pink'], circle(46, 42, 9)),
    ...ropes(1, ['red', 'brown'], line(0, [95, 7], [55, 33])),
    ...ropes(1, ['purple', 'orange'], line(0, [95, 28], [55, 52])),
    ...ropes(4, ['orange', 'red', 'pink', 'yellow'], fish),
    ...ropes(1, ['teal', 'blue'], line(0, [27, 72], [27, 104]), line(0, [37, 72], [37, 104])),
    ...ropes(2, ['sky', 'yellow', 'purple'], curve([12, 93], [11, 100], [18, 104.5], [46, 104.5], [53, 100], [52, 90])),
    ...ropes(1, ['pink', 'yellow'], curve([17, 75], [16, 82], [19, 91]), curve([47, 74.5], [44, 80], [46, 87])),
    ...ropes(3, ['green', 'teal', 'blue'], circle(75, 90, 14)),
    ...ropes(1, ['red', 'orange'], circle(75, 90, 6)),
    ...ropes(3, ['brown', 'orange', 'yellow'], box(5, 108.5, 90, 9, 2)),
    ...ropes(1, ['brown', 'purple'], line(1, [17, 117.5], [17, 128.5], [28, 128.5], [28, 117.5]), line(1, [72, 117.5], [72, 128.5], [83, 128.5], [83, 117.5])),
  ],
};

const pivot: Point = [27, 122];
const onFan = (degrees: number, r: number): Point => [
  pivot[0] + Math.cos((degrees * Math.PI) / 180) * r, pivot[1] + Math.sin((degrees * Math.PI) / 180) * r,
];
const fanSlice = (from: number, to: number, inner: number, outer: number): Path =>
  closed(join(arc(pivot[0], pivot[1], outer, from, to), arc(pivot[0], pivot[1], inner, to, from)));
const folds = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => 252 + i * 10.4);
const twig = curve([98, 12], [82, 20], [66, 18], [48, 27]);
const blossoms: [number, number, number][] = [[80, 14, 8], [62, 25, 9], [88, 32, 7], [44, 20, 6.5]];
export const fan: Picture = {
  id: 'fan',
  name: 'Paper Fan',
  place: 'Kyoto',
  sky: '#ffe0dc',
  layers: [
    ...sheet(0, '#ffcfcb', circle(30, 40, 30)),
    ...sheet(0.6, '#f0493f', circle(30, 40, 18)),
    ...print(0.2, '#ffd2cd', ...[0, 1, 2, 3].flatMap((i) => [arc(78 + (i % 2) * 12, 128 + i * 4, 10, 180, 360), arc(58 + (i % 2) * 12, 136, 8, 180, 360)].map((path) => ribbon(path, 1.4)))),
    ...sheet(2, '#7a3f22', ribbon(twig, 3), ribbon(curve([82, 20], [88, 26], [90, 34]), 2)),
    ...sheet(4, '#8a4b2e', ...folds.map((a) => fanSlice(a + 3, a + 7.5, 2, 32))),
    ...sheet(5, '#2e3f98', ...folds.filter((_, i) => i % 2 === 0).map((a) => fanSlice(a, a + 10.7, 27, 66))),
    ...sheet(5.6, '#3c52b8', ...folds.filter((_, i) => i % 2 === 1).map((a) => fanSlice(a, a + 10.7, 27, 66))),
    ...sheet(6.2, '#ffbe2e', fanSlice(252, 356.5, 61.5, 66), fanSlice(252, 356.5, 27, 30)),
    ...sheet(7, '#ffffff', blossom(...onFan(276, 47), 9, 10), blossom(...onFan(331, 48), 9.5, 30)),
    ...sheet(7.4, '#ffb3c7', blossom(...onFan(304, 45), 11, 0)),
    ...print(7.5, '#ffbe2e', circle(...onFan(276, 47), 1.8), circle(...onFan(331, 48), 1.8), circle(...onFan(304, 45), 2.2)),
    ...sheet(8, '#ffbe2e', circle(pivot[0], pivot[1], 3.6)),
    ...sheet(7.8, '#e4403a', ribbon(curve(pivot, [38, 130], [50, 126], [58, 132]), 1.8), leaf([58, 130], [70, 137], 2.8, 0)),
    ...sheet(8.5, '#ff8fb0', ...blossoms.map(([x, y, r], i) => blossom(x, y, r, i * 25))),
    ...sheet(8.9, '#fff3f6', ...blossoms.map(([x, y, r]) => circle(x, y, r * 0.25))),
  ],
  lines: [
    ...ropes(5, ['blue', 'purple', 'sky', 'teal'], arc(pivot[0], pivot[1], 66, 252, 356)),
    ...ropes(3, ['yellow', 'orange', 'red'], arc(pivot[0], pivot[1], 28, 252, 356)),
    ...ropes(1, ['brown', 'red'], line(0, pivot, onFan(252, 66)), line(0, pivot, onFan(356, 66))),
    ...ropes(1, ['sky', 'teal', 'green', 'yellow'], ...[269, 287, 321, 339].map((a) => line(0, onFan(a, 28), onFan(a, 66)))),
    ...ropes(1, ['pink'], circle(...onFan(304, 47), 9)),
    ...ropes(3, ['red', 'orange', 'pink'], circle(30, 36, 15)),
    ...ropes(2, ['brown', 'purple'], twig),
    ...ropes(1, ['pink', 'red'], circle(80, 22, 8), circle(60, 24, 7)),
    ...ropes(1, ['green', 'teal'], curve([84, 20], [90, 30], [86, 42])),
    ...ropes(1, ['red', 'orange', 'green'], curve(pivot, [40, 131], [54, 125], [68, 133])),
  ],
};

const slope = curve([5, 101], [18, 90], [31, 71], [42, 49]);
const snowEdge = line(1, [31.5, 70], [37, 78], [42, 68], [47, 80], [53, 68], [58, 80], [63, 69], [68.5, 70]);
const bar = (x: number, y: number, width: number): Path => box(x, y, width, 7, 3.5);
export const fuji: Picture = {
  id: 'fuji',
  name: 'Mount Fuji',
  place: 'Spring morning',
  sky: '#ffe6dc',
  layers: [
    ...sheet(0, '#ffd5c9', circle(64, 46, 38)),
    ...sheet(0.6, '#f0493f', circle(64, 46, 25)),
    ...sheet(1.5, '#ffffff', bar(4, 34, 30), bar(12, 41, 30)),
    ...sheet(3, '#3a50ae', closed(join(curve([-8, 108], [14, 93], [30, 72], [42, 49]), line(0, [58, 49]), reversed(flip(curve([-8, 108], [14, 93], [30, 72], [42, 49])))))),
    ...print(3.1, '#2d3f92', closed(line(0, [52, 49], [58, 49], [70, 72], [86, 93], [108, 108], [76, 108], [62, 80]))),
    ...sheet(4, '#ffffff', closed(join(line(0, [42, 49], [58, 49]), reversed(join(curve([42, 49], [36, 61], [31.5, 70]), snowEdge, curve([68.5, 70], [64, 61], [58, 49])))))),
    ...sheet(4.5, '#ffd5dc', bar(58, 84, 46), bar(66, 91, 40)),
    ...sheet(5, '#ffffff', bar(-6, 90, 44), bar(-10, 97, 40)),
    ...sheet(6, '#2f9a74', below(curve([-4, 106], [18, 102], [40, 107], [66, 102], [104, 106]))),
    ...sheet(7, '#3aa6d8', below(line(0, [-4, 112], [104, 112]))),
    ...sheet(7.5, '#2b7fc4', ...[0, 1, 2, 3, 4, 5].map((i) => closed(arc(i * 20 - 2, 126, 11, 180, 360)))),
    ...sheet(8, '#ffffff', ...[0, 1, 2, 3, 4, 5].map((i) => closed(arc(i * 20 - 2, 127, 7.5, 180, 360)))),
    ...sheet(8.3, '#1f63ad', ...[0, 1, 2, 3, 4].map((i) => closed(arc(i * 20 + 8, 138, 12, 180, 360)))),
    ...sheet(8.6, '#7fd0ee', ...[0, 1, 2, 3, 4].map((i) => closed(arc(i * 20 + 8, 139, 8, 180, 360)))),
    ...sheet(9, '#6e3a20', ribbon(curve([-4, 10], [14, 18], [32, 13], [48, 20]), 3), ribbon(curve([14, 18], [20, 27], [18, 34]), 2)),
    ...sheet(9.5, '#ff8fb0', blossom(12, 14, 7), blossom(30, 17, 7.5, 20), blossom(47, 18, 6.5, 50), blossom(19, 31, 6, 10)),
    ...sheet(9.8, '#fff3f6', circle(12, 14, 1.8), circle(30, 17, 1.9), circle(47, 18, 1.7), circle(19, 31, 1.6)),
  ],
  lines: [
    ...ropes(3, ['blue', 'purple', 'sky'], slope, flip(slope)),
    ...ropes(1, ['sky', 'teal'], line(0, [42, 49], [58, 49])),
    ...ropes(3, ['sky', 'teal', 'yellow'], snowEdge),
    ...ropes(3, ['red', 'orange', 'pink'], curve([44, 45], [39, 40], [44, 26], [62, 21], [82, 28], [89, 46], [82, 64], [73, 74])),
    ...ropes(2, ['pink', 'orange', 'yellow'], box(10, 82, 34, 8, 4)),
    ...ropes(2, ['yellow', 'pink', 'orange'], box(58, 89, 36, 8, 4)),
    ...ropes(2, ['green', 'teal', 'brown'], line(0, [5, 107], [95, 107])),
    ...ropes(1, ['sky', 'blue', 'teal', 'purple'], ...[0, 1, 2, 3, 4].map((i) => arc(i * 19 + 12, 125, 9.5, 180, 360))),
    ...ropes(1, ['teal', 'blue', 'sky'], ...[0, 1, 2, 3].map((i) => arc(i * 19 + 21.5, 134, 9.5, 200, 340))),
    ...ropes(2, ['brown', 'purple', 'green'], curve([5, 14], [14, 18], [30, 13], [46, 19])),
    ...ropes(1, ['pink', 'red'], circle(12, 26, 6), circle(29, 23, 6.5)),
  ],
};

const spine = curve([70, 16], [66, 32], [52, 48], [43, 66], [45, 86], [56, 101], [66, 110]);
const girth = (t: number): number => {
  if (t < 0.13) return 5 + 8.5 * Math.sin((t / 0.13) * (Math.PI / 2));
  return 3.2 + 10.3 * Math.cos(((t - 0.13) / 0.87) * (Math.PI / 2)) ** 0.9;
};
const koiBody = taper(spine, girth);
const side = (from: number, to: number): Path => part(koiBody, from, to);
export const koi: Picture = {
  id: 'koi',
  name: 'Koi',
  place: 'A garden pond',
  sky: '#168ea3',
  layers: [
    ...print(0, '#27a3b6', ...[[22, 22, 8], [22, 22, 17], [22, 22, 27], [97, 78, 13], [97, 78, 23]].map(([x, y, r]) => ribbon(circle(x, y, r), 1.8))),
    ...sheet(1, '#0f7488', circle(24, 118, 22), circle(92, 58, 16)),
    ...sheet(2.5, '#2fa36f', closed(join(arc(22, 116, 19, -30, 290), line(0, [22, 116]))), closed(join(arc(92, 58, 14, 200, 520), line(0, [92, 58])))),
    ...print(2.6, '#54c48d', ...[20, 70, 120, 170, 220, 260].map((a) => ribbon(line(0, [22, 116], [22 + Math.cos((a * Math.PI) / 180) * 16, 116 + Math.sin((a * Math.PI) / 180) * 16]), 1)), ...[230, 280, 330, 20, 70, 120].map((a) => ribbon(line(0, [92, 58], [92 + Math.cos((a * Math.PI) / 180) * 11, 58 + Math.sin((a * Math.PI) / 180) * 11]), 0.9))),
    ...sheet(4, '#ffd9c7', leaf([66, 42], [92, 55], 7, 4), leaf([52, 38], [26, 35], 7, -4), leaf([50, 78], [72, 87], 4.6, 2), leaf([36, 76], [20, 90], 4.6, -2)),
    ...sheet(4.5, '#ff9a70', leaf([62, 105], [96, 113], 8, 5), leaf([62, 105], [69, 137], 8, -5)),
    ...sheet(6, '#fff8ee', koiBody),
    ...sheet(7, '#ff5a2f', loop([60, 20], [68, 13], [76, 18], [78, 28], [69, 34], [60, 30]), loop([46, 42], [58, 44], [59, 55], [48, 62], [39, 57]), loop([32, 68], [44, 66], [53, 74], [50, 86], [39, 87]), loop([48, 94], [56, 95], [63, 104], [57, 105])),
    ...sheet(7.5, '#e8431f', ribbon(curve([55, 47], [46, 60], [44, 74], [47, 88]), 2.4)),
    ...print(7.6, '#1c2340', circle(61.5, 22, 1.7), circle(77, 24, 1.7)),
    ...sheet(8, '#ffb3c9', leaf([22, 116], [8, 104], 4.5, 0), leaf([22, 116], [36, 104], 4.5, 0), leaf([22, 116], [22, 98], 4.5, 0)),
    ...sheet(8.5, '#ff7fa6', leaf([22, 117], [13, 100], 4, 0), leaf([22, 117], [31, 100], 4, 0)),
    ...sheet(9, '#ffd24a', circle(22, 115, 3)),
  ],
  lines: [
    // Body and head
    ...ropes(4, ['orange', 'red', 'yellow', 'pink'], side(0.03, 0.49)),
    ...ropes(4, ['red', 'orange', 'pink', 'yellow'], side(0.51, 0.93)),
    ...ropes(1, ['blue', 'purple'], side(0.925, 1.035)),
    // Bands across the body
    ...ropes(1, ['purple', 'blue', 'teal'], curve([54, 28], [66, 34], [79, 32]), curve([40, 45], [52, 50], [62, 57]), curve([30, 68], [42, 72], [55, 69]), curve([36.8, 89.3], [46, 87], [53.2, 82.8])),
    // Side fins
    ...ropes(1, ['green', 'teal'], line(2, [74, 44], [93, 54], [64, 55])),
    ...ropes(1, ['green', 'teal'], line(2, [51, 32], [27, 34], [38, 49])),
    ...ropes(1, ['teal', 'green'], line(2, [55, 76], [73, 86], [58, 89])),
    // Tail
    ...ropes(2, ['red', 'purple', 'orange'], curve([68, 107.6], [82, 103], [95, 112])),
    ...ropes(2, ['orange', 'red', 'pink'], curve([63.1, 112], [61, 123], [69, 136])),
    ...ropes(2, ['yellow', 'pink', 'purple'], curve([95, 112], [82, 116], [76, 123], [69, 136])),
    // Whiskers
    ...ropes(1, ['brown'], curve([65.5, 15], [59, 9.5], [51, 13]), curve([75, 17], [81, 9], [90, 10])),
    // Lily pad and ripples
    ...ropes(3, ['green', 'teal', 'sky'], line(3, [21, 117], [32, 102], [40, 116], [33, 131], [18, 136], [6, 126], [6, 111], [13, 101], [21, 117])),
    ...ropes(2, ['blue', 'sky', 'teal'], arc(22, 22, 14, 60, 330)),
    ...ropes(1, ['sky', 'blue'], arc(22, 22, 6, 60, 330)),
    ...ropes(2, ['sky', 'blue', 'teal'], arc(97, 78, 15, 95, 265)),
  ],
};
